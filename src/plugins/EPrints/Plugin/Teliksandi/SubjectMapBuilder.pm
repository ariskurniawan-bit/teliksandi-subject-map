package EPrints::Plugin::Teliksandi::SubjectMapBuilder;

use strict;
use warnings;
use utf8;

use EPrints::Plugin;
our @ISA = qw( EPrints::Plugin );

sub new
{
	my( $class, %params ) = @_;
	my $self = $class->SUPER::new( %params );

	$self->{name} = "Teliksandi Subject Map Builder";
	$self->{visible} = "all";

	return $self;
}

sub cache_file
{
	my( $self ) = @_;
	my $repo = $self->{session};
	return $repo->config( "variables_path" ) . "/teliksandi_subject_map_cache.json";
}

sub read_or_build_cache
{
	my( $self, %opts ) = @_;
	my $file = $self->cache_file();
	my $cfg  = $self->{session}->config( "teliksandi_subject_map" ) || {};
	my $max_age = defined $cfg->{cache_max_age} ? $cfg->{cache_max_age} : 86400;

	if( !$opts{force} && -s $file )
	{
		my $age = time() - (stat($file))[9];
		if( $max_age <= 0 || $age < $max_age )
		{
			if( open( my $fh, "<:raw", $file ) )
			{
				local $/;
				my $json = <$fh>;
				close($fh);
				return $json if defined $json && length($json) > 2;
			}
		}
	}

	my $json = $self->build_json(%opts);
	return $json;
}

sub build_and_save
{
	my( $self, %opts ) = @_;
	return $self->build_json( %opts, force => 1 );
}

sub build_json
{
	my( $self, %opts ) = @_;
	my $repo = $self->{session};
	my $dbh  = $repo->get_database->{dbh};
	my $cfg  = $repo->config( "teliksandi_subject_map" ) || {};

	my $ep_ds = $repo->dataset( "eprint" );
	my $field_name = $cfg->{field} || "subjects";
	if( !$ep_ds->has_field( $field_name ) )
	{
		$field_name = "subjects";
	}

	my $top_subject = $cfg->{top_subject};
	if( !defined $top_subject || $top_subject eq "" )
	{
		my $fobj = $ep_ds->has_field( $field_name ) ? $ep_ds->field( $field_name ) : undef;
		$top_subject = ($fobj && $fobj->property("top")) ? $fobj->property("top") : "subjects";
	}

	my $div_field = $cfg->{division_field} || "divisions";
	my $has_divisions = $ep_ds->has_field( $div_field ) ? 1 : 0;

	my $max_nodes = int( $cfg->{max_nodes} || 250 );
	$max_nodes = 250 if $max_nodes < 20;
	my $max_edges = int( $cfg->{max_edges} || 1200 );
	$max_edges = 1200 if $max_edges < 50;
	my $min_count = int( $cfg->{min_count} || 1 );

	# 1. Load subject metadata (names, parents, ancestors under top_subject)
	my %sub_name;
	my %sub_parent;
	my %sub_ancestors;
	my %is_in_tree;

	my $q_field_table = "eprint_" . $field_name;
	my $sth_sub = $dbh->prepare(q{
		SELECT s.subjectid, sp.parents, sn.name_name
		FROM subject s
		LEFT JOIN subject_parents sp ON s.subjectid = sp.subjectid AND sp.pos = 0
		LEFT JOIN subject_name_name sn ON s.subjectid = sn.subjectid AND sn.pos = 0
	});
	$sth_sub->execute();
	while( my ($sid, $parent, $name) = $sth_sub->fetchrow_array )
	{
		$sub_parent{$sid} = $parent if defined $parent;
		$sub_name{$sid}   = (defined $name && $name ne "") ? $name : $sid;
	}
	$sth_sub->finish();

	my $sth_anc = $dbh->prepare(q{
		SELECT subjectid, ancestors
		FROM subject_ancestors
		ORDER BY subjectid, pos ASC
	});
	$sth_anc->execute();
	while( my ($sid, $anc) = $sth_anc->fetchrow_array )
	{
		push @{ $sub_ancestors{$sid} }, $anc;
		$is_in_tree{$sid} = 1 if defined $anc && $anc eq $top_subject;
	}
	$sth_anc->finish();

	# Fallback if custom tree doesn't populate top_subject ancestor cleanly
	if( !%is_in_tree )
	{
		$is_in_tree{$_} = 1 for keys %sub_name;
	}

	# Helper to resolve immediate branch directly under $top_subject
	my %branch_cache;
	my $get_branch = sub {
		my ($sid) = @_;
		return $branch_cache{$sid} if exists $branch_cache{$sid};
		my $ancs = $sub_ancestors{$sid} || [];
		my $branch = $sid;
		for( my $i = 0; $i < @$ancs - 1; $i++ )
		{
			if( $ancs->[$i+1] eq $top_subject )
			{
				$branch = $ancs->[$i];
				last;
			}
		}
		if( $branch eq $sid && defined $sub_parent{$sid} && $sub_parent{$sid} ne $top_subject && $sub_parent{$sid} ne 'ROOT' )
		{
			# Walk up safely (max 10 hops)
			my $cur = $sid;
			for( 1..10 )
			{
				my $p = $sub_parent{$cur};
				last if !defined $p || $p eq 'ROOT';
				if( $p eq $top_subject ) { $branch = $cur; last; }
				$cur = $p;
			}
		}
		my $bname = $sub_name{$branch} || $branch;
		$branch_cache{$sid} = [ $branch, $bname ];
		return $branch_cache{$sid};
	};

	# Load division names if supported
	my %div_counts_global;
	my %ep_divs;
	if( $has_divisions )
	{
		my $q_div_table = "eprint_" . $div_field;
		my $sth_ediv = eval {
			my $s = $dbh->prepare("SELECT ed.eprintid, ed.$div_field FROM $q_div_table ed JOIN eprint e ON ed.eprintid = e.eprintid WHERE e.eprint_status = 'archive'");
			$s->execute();
			$s;
		};
		if( $sth_ediv )
		{
			while( my ($epid, $did) = $sth_ediv->fetchrow_array )
			{
				next unless defined $did && $did ne "";
				push @{ $ep_divs{$epid} }, $did;
			}
			$sth_ediv->finish();
		}
		else
		{
			$has_divisions = 0;
		}
	}

	# 2. Scan archive eprints + subjects + years
	my %sub_count;
	my %sub_year_sum;
	my %sub_year_cnt;
	my %sub_min_year;
	my %sub_max_year;
	my %sub_div_count;
	my %ep_subs;
	my $total_items = 0;
	my %seen_ep;

	my $sth_es = $dbh->prepare(qq{
		SELECT es.eprintid, es.$field_name, e.date_year
		FROM $q_field_table es
		JOIN eprint e ON es.eprintid = e.eprintid
		WHERE e.eprint_status = 'archive'
	});
	$sth_es->execute();
	while( my ($epid, $sid, $yr) = $sth_es->fetchrow_array )
	{
		next unless defined $sid && $sid ne "";
		next if $sid eq $top_subject || $sid eq 'ROOT';
		next unless $is_in_tree{$sid};
		next unless exists $sub_name{$sid};

		if( !$seen_ep{$epid}++ )
		{
			$total_items++;
		}

		$ep_subs{$epid}{$sid} = 1;
	}
	$sth_es->finish();

	# Re-query years cleanly per unique eprint
	my %ep_year;
	my $sth_yr = $dbh->prepare(q{
		SELECT eprintid, date_year
		FROM eprint
		WHERE eprint_status = 'archive' AND date_year IS NOT NULL AND date_year >= 1900 AND date_year <= 2100
	});
	$sth_yr->execute();
	while( my ($epid, $yr) = $sth_yr->fetchrow_array )
	{
		$ep_year{$epid} = int($yr) if exists $ep_subs{$epid};
	}
	$sth_yr->finish();

	for my $epid ( keys %ep_subs )
	{
		my @sids = keys %{ $ep_subs{$epid} };
		my $yr   = $ep_year{$epid};
		my $divs = $has_divisions ? ($ep_divs{$epid} || []) : [];

		my %seen_div_ep;
		for my $sid ( @sids )
		{
			$sub_count{$sid}++;
			if( defined $yr )
			{
				$sub_year_sum{$sid} += $yr;
				$sub_year_cnt{$sid}++;
				$sub_min_year{$sid} = $yr if !defined $sub_min_year{$sid} || $yr < $sub_min_year{$sid};
				$sub_max_year{$sid} = $yr if !defined $sub_max_year{$sid} || $yr > $sub_max_year{$sid};
			}
			for my $did ( @$divs )
			{
				$sub_div_count{$sid}{$did}++;
				if( !$seen_div_ep{"$sid\t$did"}++ )
				{
					$div_counts_global{$did}++;
				}
			}
		}
	}

	# 3. Select top N subjects
	my @ranked = sort {
		($sub_count{$b} || 0) <=> ($sub_count{$a} || 0)
		|| $a cmp $b
	} grep { ($sub_count{$_} || 0) >= $min_count } keys %sub_count;

	my $total_active_subjects = scalar(@ranked);
	if( scalar(@ranked) > $max_nodes )
	{
		@ranked = @ranked[0 .. $max_nodes - 1];
	}

	my %top_idx;
	for( my $i = 0; $i < @ranked; $i++ )
	{
		$top_idx{ $ranked[$i] } = $i;
	}

	# 4. Compute co-occurrence matrix among selected top nodes
	my %pair_weight;
	for my $epid ( keys %ep_subs )
	{
		my @sel = sort grep { exists $top_idx{$_} } keys %{ $ep_subs{$epid} };
		next if scalar(@sel) < 2;
		for( my $i = 0; $i < $#sel; $i++ )
		{
			for( my $j = $i + 1; $j < @sel; $j++ )
			{
				$pair_weight{"$sel[$i]\t$sel[$j]"}++;
			}
		}
	}

	# Sort edges by VOSviewer association strength + raw weight
	my @all_edges;
	for my $pk ( keys %pair_weight )
	{
		my ($u, $v) = split(/\t/, $pk, 2);
		my $w = $pair_weight{$pk};
		my $cu = $sub_count{$u} || 1;
		my $cv = $sub_count{$v} || 1;
		my $assoc = $w / sqrt($cu * $cv);
		push @all_edges, {
			source => $u,
			target => $v,
			weight => $w,
			strength => sprintf("%.4f", $assoc) + 0,
		};
	}
	@all_edges = sort {
		$b->{weight} <=> $a->{weight}
		|| $b->{strength} <=> $a->{strength}
		|| $a->{source} cmp $b->{source}
	} @all_edges;

	if( scalar(@all_edges) > $max_edges )
	{
		@all_edges = @all_edges[0 .. $max_edges - 1];
	}

	# Build adjacency list for co-occurrence clustering (weighted label propagation)
	my %adj;
	my %deg;
	for my $e ( @all_edges )
	{
		my ($u, $v, $w) = ($e->{source}, $e->{target}, $e->{weight});
		$adj{$u}{$v} = $w;
		$adj{$v}{$u} = $w;
		$deg{$u} += $w;
		$deg{$v} += $w;
	}

	my %label;
	for( my $i = 0; $i < @ranked; $i++ )
	{
		$label{ $ranked[$i] } = $i;
	}

	# Deterministic weighted label propagation (12 iterations)
	for my $iter ( 1 .. 12 )
	{
		my $changed = 0;
		for my $u ( @ranked )
		{
			my $nbrs = $adj{$u} or next;
			my %score;
			for my $v ( keys %$nbrs )
			{
				$score{ $label{$v} } += $nbrs->{$v};
			}
			my $best_lbl = $label{$u};
			my $best_sc  = -1;
			for my $lbl ( sort { $score{$b} <=> $score{$a} || $a <=> $b } keys %score )
			{
				$best_lbl = $lbl;
				$best_sc  = $score{$lbl};
				last;
			}
			if( $best_lbl != $label{$u} )
			{
				$label{$u} = $best_lbl;
				$changed++;
			}
		}
		last unless $changed;
	}

	# Re-number clusters 0..N by cluster total item count (collapse tiny clusters > 9 into cluster 9)
	my %cl_mass;
	for my $sid ( @ranked )
	{
		$cl_mass{ $label{$sid} } += ($sub_count{$sid} || 0);
	}
	my @ordered_cl = sort { $cl_mass{$b} <=> $cl_mass{$a} || $a <=> $b } keys %cl_mass;
	my %cl_remap;
	for( my $i = 0; $i < @ordered_cl; $i++ )
	{
		$cl_remap{ $ordered_cl[$i] } = ($i < 9) ? $i : 9;
	}

	# Assemble nodes, branches, divisions
	my $browse_base = $repo->config("base_url") . "/view/" . $field_name . "/";
	my %branch_totals;
	my @nodes;

	my ($yr_global_sum, $yr_global_cnt) = (0, 0);
	my ($yr_min_all, $yr_max_all);

	for my $sid ( @ranked )
	{
		my ($bid, $bname) = @{ $get_branch->($sid) };
		$branch_totals{$bid} ||= { id => $bid, name => $bname, count => 0 };
		$branch_totals{$bid}{count} += $sub_count{$sid};

		my $avg_year = undef;
		if( $sub_year_cnt{$sid} )
		{
			$avg_year = sprintf("%.2f", $sub_year_sum{$sid} / $sub_year_cnt{$sid}) + 0;
			$yr_global_sum += $sub_year_sum{$sid};
			$yr_global_cnt += $sub_year_cnt{$sid};
			$yr_min_all = $avg_year if !defined $yr_min_all || $avg_year < $yr_min_all;
			$yr_max_all = $avg_year if !defined $yr_max_all || $avg_year > $yr_max_all;
		}

		my $top_div_id = "";
		my $top_div_name = "";
		my %node_divs;
		if( $has_divisions && $sub_div_count{$sid} )
		{
			my @d_sorted = sort {
				$sub_div_count{$sid}{$b} <=> $sub_div_count{$sid}{$a} || $a cmp $b
			} keys %{ $sub_div_count{$sid} };
			if( @d_sorted )
			{
				$top_div_id = $d_sorted[0];
				$top_div_name = $sub_name{$top_div_id} || $top_div_id;
			}
			%node_divs = %{ $sub_div_count{$sid} };
		}

		push @nodes, {
			id           => $sid,
			label        => $sub_name{$sid} || $sid,
			count        => int($sub_count{$sid}),
			cluster      => int($cl_remap{ $label{$sid} } || 0),
			branch_id    => $bid,
			branch_name  => $bname,
			avg_year     => $avg_year,
			min_year     => $sub_min_year{$sid} ? int($sub_min_year{$sid}) : undef,
			max_year     => $sub_max_year{$sid} ? int($sub_max_year{$sid}) : undef,
			link_strength => int($deg{$sid} || 0),
			top_division => $top_div_id,
			top_division_name => $top_div_name,
			divisions    => \%node_divs,
			url          => $browse_base . _eprint_escape_id($sid) . ".html",
		};
	}

	my @branches = sort {
		$b->{count} <=> $a->{count} || $a->{name} cmp $b->{name}
	} values %branch_totals;

	my @divisions;
	if( $has_divisions )
	{
		for my $did ( sort { ($div_counts_global{$b} || 0) <=> ($div_counts_global{$a} || 0) || $a cmp $b } keys %div_counts_global )
		{
			next if $did eq $div_field || $did eq 'ROOT';
			next unless ($div_counts_global{$did} || 0) >= 3;
			push @divisions, {
				id    => $did,
				name  => $sub_name{$did} || $did,
				count => int($div_counts_global{$did}),
			};
		}
	}

	my $top_scheme_name = $sub_name{$top_subject} || "Subject Classification";
	my $payload = {
		meta => {
			plugin        => "Teliksandi Subject Map",
			version       => "1.0.0",
			repository    => $repo->phrase("archive_name"),
			base_url      => $repo->config("base_url"),
			field         => $field_name,
			top_subject   => $top_subject,
			scheme_name   => $top_scheme_name,
			generated_at  => EPrints::Time::iso_datetime(),
			total_items   => int($total_items),
			total_active_subjects => int($total_active_subjects),
			node_count    => scalar(@nodes),
			edge_count    => scalar(@all_edges),
			has_divisions => $has_divisions ? 1 : 0,
			year_min      => defined $yr_min_all ? ($yr_min_all + 0) : 2000,
			year_max      => defined $yr_max_all ? ($yr_max_all + 0) : 2026,
			year_avg      => $yr_global_cnt ? (sprintf("%.2f", $yr_global_sum / $yr_global_cnt) + 0) : 2020,
		},
		branches  => \@branches,
		divisions => \@divisions,
		nodes     => \@nodes,
		links     => \@all_edges,
	};

	my $json_str = _encode_json($payload);
	my $out_file = $self->cache_file();
	my $tmp_file = "$out_file.tmp.$$";
	if( open( my $out, ">:raw", $tmp_file ) )
	{
		print $out $json_str;
		close($out);
		rename($tmp_file, $out_file);
	}

	return $json_str;
}

# Match EPrints::Utils::escape_filename for static view URLs
sub _eprint_escape_id
{
	my ($val) = @_;
	return "" unless defined $val;
	$val = EPrints::Utils::escape_filename($val) if defined &EPrints::Utils::escape_filename;
	return $val;
}

sub _encode_json
{
	my ($data) = @_;
	if( eval { require JSON::PP; 1 } )
	{
		return JSON::PP->new->utf8->canonical->encode($data);
	}
	return _fallback_json($data);
}

sub _fallback_json
{
	my ($v) = @_;
	return "null" unless defined $v;
	my $ref = ref($v);
	if( !$ref )
	{
		return $v if $v =~ /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
		my $s = $v;
		$s =~ s/\\/\\\\/g;
		$s =~ s/"/\\"/g;
		$s =~ s/\n/\\n/g;
		$s =~ s/\r/\\r/g;
		$s =~ s/\t/\\t/g;
		return qq{"$s"};
	}
	if( $ref eq "ARRAY" )
	{
		return "[" . join(",", map { _fallback_json($_) } @$v) . "]";
	}
	if( $ref eq "HASH" )
	{
		return "{" . join(",", map { _fallback_json($_) . ":" . _fallback_json($v->{$_}) } sort keys %$v) . "}";
	}
	return qq{"$v"};
}

1;
