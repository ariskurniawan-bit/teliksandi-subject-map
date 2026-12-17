# Teliksandi Subject Map configuration (universal for Sears List, DDC, LCC, or custom subject trees)

$c->{teliksandi_subject_map} = {
	# Enable or disable interactive enhancements
	enabled        => 1,

	# EPrint subject field to visualize (standard EPrints uses "subjects")
	field          => "subjects",

	# Root subject ID of your classification tree (auto-detected from field->top if undef)
	top_subject    => undef,

	# Optional organizational unit / faculty field ("divisions") - auto-ignored if repository has none
	division_field => "divisions",

	# Map limits for smooth browser rendering
	max_nodes      => 250,
	max_edges      => 1200,
	default_nodes  => 120,
	min_count      => 1,

	# Cache lifetime in seconds before on-demand refresh (86400 = 24 hours)
	cache_max_age  => 86400,
};

# Enable one-click Admin System Tool: "Teliksandi Subject Map: Rebuild Cache"
$c->{plugins}->{"Screen::Admin::TeliksandiSubjectMap"}->{params}->{disable} = 0;
$c->{plugins}->{"Teliksandi::SubjectMapBuilder"}->{params}->{disable} = 0;
