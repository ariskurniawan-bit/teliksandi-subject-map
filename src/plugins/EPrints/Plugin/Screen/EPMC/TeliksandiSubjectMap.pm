package EPrints::Plugin::Screen::EPMC::TeliksandiSubjectMap;

@ISA = ( 'EPrints::Plugin::Screen::EPMC' );

use strict;

sub new
{
	my( $class, %params ) = @_;

	my $self = $class->SUPER::new( %params );

	$self->{package_name} = 'teliksandi_subject_map';

	return $self;
}

sub action_enable
{
	my( $self, $skip_reload ) = @_;

	$self->SUPER::action_enable( $skip_reload );
	my $repo = $self->{repository};

	my $arch_path = $repo->config( "archiveroot" );
	chmod( 0755, "$arch_path/bin/generate_teliksandi_subject_map" )
		if -e "$arch_path/bin/generate_teliksandi_subject_map";
	chmod( 0755, "$arch_path/cgi/teliksandi_subject_map" )
		if -e "$arch_path/cgi/teliksandi_subject_map";
	chmod( 0755, "$arch_path/cgi/teliksandi_subject_map_data" )
		if -e "$arch_path/cgi/teliksandi_subject_map_data";

	$self->reload_config if !$skip_reload;
}

sub action_disable
{
	my( $self, $skip_reload ) = @_;

	$self->SUPER::action_disable( $skip_reload );
	$self->reload_config if !$skip_reload;
}

1;
