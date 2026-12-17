package EPrints::Plugin::Screen::Admin::TeliksandiSubjectMap;

@ISA = ( 'EPrints::Plugin::Screen' );

use strict;

sub new
{
	my( $class, %params ) = @_;

	my $self = $class->SUPER::new( %params );

	$self->{actions} = [qw/ rebuild_map /];

	$self->{appears} = [
		{
			place => "admin_actions_system",
			position => 1275,
			action => "rebuild_map",
		},
	];

	return $self;
}

sub allow_rebuild_map
{
	my( $self ) = @_;

	return $self->allow( "config/regen_views" );
}

sub action_rebuild_map
{
	my( $self ) = @_;

	my $session = $self->{session};
	my $builder = $session->plugin( "Teliksandi::SubjectMapBuilder" );
	if( !$builder )
	{
		$self->{processor}->add_message( "error",
			$self->html_phrase( "rebuild_failed" ) );
		$self->{processor}->{screenid} = "Admin";
		return;
	}

	my $ok = eval {
		$builder->build_and_save();
		1;
	};

	if( $ok )
	{
		$self->{processor}->add_message( "message",
			$self->html_phrase( "rebuild_ok" ) );
	}
	else
	{
		$self->{processor}->add_message( "error",
			$self->html_phrase( "rebuild_failed" ) );
	}

	$self->{processor}->{screenid} = "Admin";
}

1;
