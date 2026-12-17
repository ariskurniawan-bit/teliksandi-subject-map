Teliksandi Subject Map (EPrints Bazaar Plugin)
English Version
Teliksandi Subject Map is an EPrints 3.3.x plugin (official EPM format for EPrints Bazaar) that enhances the subject browsing interface while providing an Interactive VOSviewer-Style Knowledge Map for institutional repositories.

This plugin is designed to be universal / agnostic to subject schemes: it is directly compatible with Sears List of Subject Headings, Dewey Decimal Classification (DDC), Library of Congress Classification (LCC), and any custom classification tree without modifying the EPrints core.

Author: Aris Kurniawan — UPT Perpustakaan Universitas Jenderal Soedirman (repository@unsoed.ac.id)

Version: 1.0.0

EPM ID: teliksandi_subject_map

Compatibility: EPrints 3.3.x (Apache2 + mod_perl2, MySQL/MariaDB)

Key Features
1. Collapsible Subject Tree (/view/subjects/)
Automatically transforms long subject lists into a recursive Collapsible Tree of unlimited depth (N-level).

Parent levels (A–Z in Sears/LCC or 000–900 classes in DDC) are collapsed by default, keeping pages lightweight and tidy.

Includes a Real-Time Search Filter (automatically expands matching branches), Expand All / Collapse All buttons, collection count badges, and a button to open the interactive map.

2. Interactive VOSviewer-Style Knowledge Map (/cgi/teliksandi_subject_map)
3 Visualization Modes:

Network: subject node network proportional to collection counts + curved co-occurrence lines between topics appearing together in documents.

Overlay (Year): gradient coloring based on average publication year to reveal research trend evolution.

Density: Gaussian KDE heatmap of research topic density.

3 Adaptive Coloring Modes:

Co-occurrence Clusters (automatic clustering algorithm from the topic network).

Hierarchy Branches (level-1 classification parent: Sears A–Z, DDC 000–900, LCC).

Faculty / Unit (divisions) — automatically enabled when the repository fills the divisions field, and automatically hidden when absent.

Full Controls: filter by branch/faculty, Top N subjects & Min Link Strength sliders, node search + auto-zoom, detail panel + clickable related topics list, Light/Dark canvas, Fullscreen, and Export PNG.

Light on the Server (Zero Heavy Live Queries): graph data is periodically computed into a JSON cache file (var/teliksandi_subject_map_cache.json) so the map page opens instantly.

Installation via EPrints Bazaar
Upload or install the teliksandi_subject_map-1.0.0.epm package via Admin → System Tools → EPrints Bazaar.

Click Enable on your target repository.

Build the first map cache using either method:

Web UI (No SSH): open Admin → System Tools → Teliksandi Subject Map: Rebuild Cache.

CLI / Cron:

bash
sudo -u eprints /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> --verbose
Add a daily cron job (optional, recommended) to keep the map up to date:

cron
45 2 * * * eprints /usr/bin/perl /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> >/dev/null 2>&1
Run generate_static <REPO_ID> if the static theme is cached manually.

Customization (DDC / LCC / Custom Fields)
Edit archives/<REPO_ID>/cfg/cfg.d/z_teliksandi_subject_map.pl:

perl
$c->{teliksandi_subject_map} = {
    enabled        => 1,
    field          => "subjects",   # change if the subject field name differs
    top_subject    => undef,        # or set explicitly e.g. "ddc" / "subjects"
    division_field => "divisions",  # optional
    max_nodes      => 250,
    max_edges      => 1200,
    default_nodes  => 120,
    cache_max_age  => 86400,
};
Disabling / Uninstalling
The plugin can be safely disabled or uninstalled at any time from Admin → System Tools → EPrints Bazaar without affecting collection data or repository document files.
