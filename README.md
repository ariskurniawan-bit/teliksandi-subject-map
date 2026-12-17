[README.md](https://github.com/user-attachments/files/36490181/README.md)
# Teliksandi Subject Map (EPrints Bazaar Plugin)

**[English](#english)** · **[Bahasa Indonesia](#bahasa-indonesia)** · **[Français](#français)**

- **Author:** Aris Kurniawan — UPT Perpustakaan Universitas Jenderal Soedirman (`repository@unsoed.ac.id`)
- **Version:** `1.0.0`
- **EPM ID:** `teliksandi_subject_map`
- **Compatibility:** EPrints 3.3.x (Apache2 + `mod_perl2`, MySQL/MariaDB)
- **License:** GNU GPL v2.0
- **Live Demo (UNSOED):** https://repository.unsoed.ac.id/cgi/teliksandi_subject_map · https://repository.unsoed.ac.id/view/subjects/
- **EPrints Bazaar:** http://bazaar.eprints.org/id/eprint/1318
- **GitHub:** https://github.com/ariskurniawan-bit/teliksandi-subject-map

---

## English

**Teliksandi Subject Map** is an official EPM package for **EPrints Bazaar** that upgrades EPrints 3.3.x subject browsing with a recursive **Collapsible Subject Tree** and an interactive **VOSviewer-style Knowledge Map**.

It is designed to be **100% scheme-agnostic**: it works out of the box with **Sears List of Subject Headings**, **Dewey Decimal Classification (DDC)**, **Library of Congress Classification (LCC)**, **MeSH**, or any custom EPrints subject hierarchy without modifying core EPrints files.

### Key Features

1. **Recursive N-Level Collapsible Subject Tree (`/view/subjects/`)**
   - Automatically turns long subject browse pages into a clean, collapsed multi-level tree (e.g., `A–Z` for Sears/LCC or `000–900` for DDC).
   - Real-time search filter (auto-expands matching branches), item count badges, **Expand All / Collapse All** controls, and a direct button to open the interactive map.

2. **Interactive VOSviewer-Style Knowledge Map (`/cgi/teliksandi_subject_map`)**
   - Pure HTML5 Canvas visualization built from repository subject co-occurrences with **zero external JavaScript/CDN dependencies**:
     - **Network Mode:** proportional subject bubbles, curved co-occurrence links, and damped force-directed physics.
     - **Overlay Mode:** color gradient by average publication year to reveal emerging vs. classic research topics.
     - **Density Mode:** Gaussian KDE spectral heatmap of repository research concentration.
   - **3 Adaptive Coloring Modes:** *Co-occurrence Clusters*, *Subject Hierarchy Branch*, and *Division / Faculty* (automatically enabled when `divisions` is populated, and hidden otherwise).
   - **Interactive Controls:** branch/division filter, Top-N & Minimum Link sliders, node search with auto-zoom, neighbor highlighting, detail inspector linking directly to `/view/subjects/<id>.html`, Light/Dark canvas toggle, Fullscreen, and **PNG Export**.
   - **High Performance:** pre-computed JSON cache (`var/teliksandi_subject_map_cache.json`) for instant page loads and minimal database load.

### Installation (via EPrints Bazaar)

1. Install `teliksandi_subject_map-1.0.0.epm` from **Admin → System Tools → EPrints Bazaar**.
2. Click **Enable** for your repository.
3. Build the initial map cache using either method:
   - **Web UI (No SSH required):** **Admin → System Tools → Teliksandi Subject Map: Rebuild Cache**.
   - **CLI:**
     ```bash
     sudo -u eprints /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> --verbose
     ```
4. *(Recommended)* Add a daily cron job to keep the map up to date:
   ```cron
   45 2 * * * eprints /usr/bin/perl /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> >/dev/null 2>&1
   ```
5. Run `generate_static <REPO_ID>` if your static assets are cached manually.

### Configuration (Sears / DDC / LCC / Custom Fields)

Edit `archives/<REPO_ID>/cfg/cfg.d/z_teliksandi_subject_map.pl`:
```perl
$c->{teliksandi_subject_map} = {
    enabled        => 1,
    field          => "subjects",   # change if your subject metafield has a custom name
    top_subject    => undef,        # auto-detected from field->top, or set explicitly e.g. "ddc"
    division_field => "divisions",  # optional; auto-ignored if unused
    max_nodes      => 250,
    max_edges      => 1200,
    default_nodes  => 120,
    cache_max_age  => 86400,
};
```

### Uninstall

Disable or uninstall the plugin safely anytime via **Admin → System Tools → EPrints Bazaar** with zero impact on repository records or PDF documents.

---

## Bahasa Indonesia

**Teliksandi Subject Map** adalah plugin resmi format **EPM (EPrints Bazaar)** untuk EPrints 3.3.x yang memperbarui tampilan penelusuran subjek dengan **Pohon Subjek Lipat (Collapsible Tree)** serta **Peta Pengetahuan Interaktif bergaya VOSviewer**.

Plugin ini dirancang **universal / agnostik terhadap skema subjek**: langsung kompatibel dengan **Sears List of Subject Headings**, **Dewey Decimal Classification (DDC)**, **Library of Congress Classification (LCC)**, **MeSH**, maupun hierarki subjek kustom tanpa menyentuh file inti EPrints.

### Fitur Utama

1. **Collapsible Subject Tree Rekursif N-Level (`/view/subjects/`)**
   - Mengubah halaman daftar subjek yang panjang menjadi pohon lipat multi-level yang ringkas (misalnya `A–Z` pada Sears/LCC atau `000–900` pada DDC) dalam keadaan terlipat secara default.
   - Dilengkapi **Filter Pencarian Real-Time** (otomatis membuka cabang yang cocok), badge jumlah koleksi, tombol **Expand All / Collapse All**, serta tombol menuju peta interaktif.

2. **Peta Pengetahuan Interaktif Bergaya VOSviewer (`/cgi/teliksandi_subject_map`)**
   - Visualisasi HTML5 Canvas murni berbasis *co-occurrence* antar-subjek dalam koleksi repositori **tanpa dependensi CDN eksternal**:
     - **Mode Network:** gelembung subjek proporsional jumlah koleksi, garis lengkung *co-occurrence*, dan animasi *force-directed physics*.
     - **Mode Overlay (Tahun):** gradasi warna berdasarkan rata-rata tahun terbit untuk memantau topik riset klasik vs mutakhir.
     - **Mode Density:** peta panas (*heatmap* Gaussian KDE) kepadatan topik riset repositori.
   - **3 Mode Pewarnaan Adaptif:** *Klaster Co-occurrence*, *Cabang Hierarki*, dan *Fakultas / Unit (`divisions`)* (otomatis aktif bila tersedia dan disembunyikan bila tidak dipakai).
   - **Kontrol Lengkap:** filter per cabang/fakultas, slider Top-N & Min Link Strength, pencarian node + auto-zoom, sorotan jaringan tetangga, panel detail dengan tautan langsung ke `/view/subjects/<id>.html`, *Light/Dark canvas*, Fullscreen, dan **Ekspor PNG**.
   - **Ringan untuk Server:** matriks graf dihitung ke cache JSON (`var/teliksandi_subject_map_cache.json`) sehingga halaman terbuka instan.

### Cara Instalasi (Melalui EPrints Bazaar)

1. Pasang paket `teliksandi_subject_map-1.0.0.epm` melalui menu **Admin → System Tools → EPrints Bazaar**.
2. Klik **Enable** pada repositori Anda.
3. Bangun cache peta pertama kali dengan salah satu cara:
   - **Web UI (Tanpa SSH):** buka **Admin → System Tools → Teliksandi Subject Map: Rebuild Cache**.
   - **CLI:**
     ```bash
     sudo -u eprints /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> --verbose
     ```
4. *(Disarankan)* Pasang cron harian agar peta selalu terbarui:
   ```cron
   45 2 * * * eprints /usr/bin/perl /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> >/dev/null 2>&1
   ```
5. Jalankan `generate_static <REPO_ID>` bila aset statis diperbarui secara manual.

### Kustomisasi (Sears / DDC / LCC / Field Kustom)

Edit `archives/<REPO_ID>/cfg/cfg.d/z_teliksandi_subject_map.pl`:
```perl
$c->{teliksandi_subject_map} = {
    enabled        => 1,
    field          => "subjects",   # ubah bila nama field subjek berbeda
    top_subject    => undef,        # deteksi otomatis atau isi eksplisit mis. "ddc" / "subjects"
    division_field => "divisions",  # opsional; otomatis diabaikan bila tidak ada
    max_nodes      => 250,
    max_edges      => 1200,
    default_nodes  => 120,
    cache_max_age  => 86400,
};
```

### Uninstall

Plugin dapat dinonaktifkan atau dihapus dengan aman kapan saja lewat **Admin → System Tools → EPrints Bazaar** tanpa memengaruhi data item maupun berkas dokumen repositori.

---

## Français

**Teliksandi Subject Map** est une extension officielle au format **EPM (EPrints Bazaar)** pour EPrints 3.3.x qui modernise la navigation par sujets avec une **arborescence dépliable (Collapsible Subject Tree)** et une **carte de connaissances interactive de type VOSviewer**.

Conçue pour être **100 % indépendante du schéma de classification**, elle fonctionne immédiatement avec **Sears List of Subject Headings**, la **Classification Décimale de Dewey (CDD / DDC)**, la **Classification de la Bibliothèque du Congrès (LCC)**, **MeSH**, ou toute hiérarchie personnalisée sans modifier le cœur d'EPrints.

### Fonctionnalités Principales

1. **Arborescence Dépliable Récursive Multi-Niveaux (`/view/subjects/`)**
   - Transforme les longues listes de sujets en une arborescence compacte et repliée par défaut (ex. `A–Z` pour Sears/LCC ou `000–900` pour DDC).
   - Comprend un **filtre de recherche en temps réel** (dépliant automatiquement les branches correspondantes), des compteurs d'archives, les boutons **Expand All / Collapse All**, et un accès direct à la carte interactive.

2. **Carte Interactive de Type VOSviewer (`/cgi/teliksandi_subject_map`)**
   - Visualisation HTML5 Canvas autonome basée sur les co-occurrences de sujets dans les dépôts, **sans aucune dépendance CDN externe** :
     - **Mode Network :** nœuds proportionnels au nombre de documents, liens courbes de co-occurrence et physique de graphe interactive.
     - **Mode Overlay (Année) :** dégradé de couleurs selon l'année moyenne de publication pour identifier les thématiques émergentes ou historiques.
     - **Mode Density :** carte thermique (KDE gaussienne) de la densité thématique du dépôt.
   - **3 Modes de Coloration Adaptatifs :** *Communautés de co-occurrence*, *Branche hiérarchique* et *Faculté / Unité (`divisions`)* (activé automatiquement si le champ existe dans le dépôt).
   - **Contrôles Interactifs :** filtre par branche/unité, curseurs Top-N et force minimale des liens, recherche avec zoom automatique, mise en évidence du voisinage, panneau de détails avec lien vers `/view/subjects/<id>.html`, thème clair/sombre, plein écran et **export PNG**.
   - **Haute Performance :** cache JSON pré-calculé (`var/teliksandi_subject_map_cache.json`) garantissant un affichage instantané sans surcharger MySQL.

### Installation (via EPrints Bazaar)

1. Installez le paquet `teliksandi_subject_map-1.0.0.epm` depuis **Admin → System Tools → EPrints Bazaar**.
2. Cliquez sur **Enable** pour activer l'extension sur votre dépôt.
3. Générez le cache initial de la carte selon l'une des deux méthodes :
   - **Interface Web (sans SSH) :** **Admin → System Tools → Teliksandi Subject Map: Rebuild Cache**.
   - **Ligne de commande :**
     ```bash
     sudo -u eprints /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> --verbose
     ```
4. *(Recommandé)* Planifiez une tâche cron quotidienne :
   ```cron
   45 2 * * * eprints /usr/bin/perl /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> >/dev/null 2>&1
   ```
5. Exécutez `generate_static <REPO_ID>` si vos fichiers statiques sont mis en cache manuellement.

### Configuration (Sears / DDC / LCC / Champs Personnalisés)

Modifiez `archives/<REPO_ID>/cfg/cfg.d/z_teliksandi_subject_map.pl` :
```perl
$c->{teliksandi_subject_map} = {
    enabled        => 1,
    field          => "subjects",   # modifiez si votre champ sujet porte un autre nom
    top_subject    => undef,        # détection automatique ou explicite, ex. "ddc" / "subjects"
    division_field => "divisions",  # optionnel ; ignoré automatiquement s'il est absent
    max_nodes      => 250,
    max_edges      => 1200,
    default_nodes  => 120,
    cache_max_age  => 86400,
};
```

### Désinstallation

L'extension peut être désactivée ou désinstallée en toute sécurité à tout moment depuis **Admin → System Tools → EPrints Bazaar**, sans affecter les notices ni les fichiers PDF du dépôt.
