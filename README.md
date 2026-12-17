# Teliksandi Subject Map (EPrints Bazaar Plugin)

**Teliksandi Subject Map** adalah plugin EPrints 3.3.x (format resmi EPM untuk **EPrints Bazaar**) yang memperbarui tampilan penelusuran subjek sekaligus menghadirkan **Peta Pengetahuan Interaktif bergaya VOSviewer** untuk repositori institusi.

Plugin ini dirancang **universal / agnostik terhadap skema subjek**: langsung kompatibel dengan **Sears List of Subject Headings**, **Dewey Decimal Classification (DDC)**, **Library of Congress Classification (LCC)**, maupun pohon klasifikasi kustom lainnya tanpa mengubah core EPrints.

- **Author:** Aris Kurniawan — UPT Perpustakaan Universitas Jenderal Soedirman (`repository@unsoed.ac.id`)
- **Version:** `1.0.0`
- **EPM ID:** `teliksandi_subject_map`
- **Compatibility:** EPrints 3.3.x (Apache2 + `mod_perl2`, MySQL/MariaDB)

---

## Fitur Utama

### 1. Collapsible Subject Tree (`/view/subjects/`)
- Otomatis mengubah daftar subjek panjang menjadi pohon lipat (**Collapsible Tree**) rekursif kedalaman tak terbatas (N-level).
- Level induk (A–Z pada Sears/LCC atau kelas 000–900 pada DDC) terlipat secara default sehingga halaman ringan dan rapi.
- Dilengkapi **Filter Pencarian Real-Time** (otomatis membuka cabang yang cocok), tombol **Expand All / Collapse All**, badge jumlah koleksi, serta tombol menuju peta interaktif.

### 2. Interactive VOSviewer-Style Knowledge Map (`/cgi/teliksandi_subject_map`)
- **3 Mode Visualisasi:**
  - **Network:** jaringan simpul subjek proporsional jumlah koleksi + garis lengkung *co-occurrence* antar-topik yang muncul bersamaan dalam dokumen.
  - **Overlay (Tahun):** pewarnaan gradasi berdasarkan rata-rata tahun publikasi untuk melihat evolusi tren riset.
  - **Density:** peta panas (*heatmap* Gaussian KDE) kepadatan topik riset.
- **3 Mode Pewarnaan Adaptif:**
  - **Klaster Co-occurrence** (algoritma pengelompokan otomatis dari jaringan topik).
  - **Cabang Hierarki** (induk level-1 klasifikasi: Sears A–Z, DDC 000–900, LCC).
  - **Fakultas / Unit (`divisions`)** — otomatis aktif bila repositori mengisi field `divisions`, dan otomatis disembunyikan bila tidak ada.
- **Kontrol Lengkap:** filter per cabang/fakultas, slider Top N subjek & Min Link Strength, pencarian node + auto-zoom, panel detail + daftar topik terkait yang bisa diklik, *Light/Dark canvas*, Fullscreen, dan **Export PNG**.
- **Ringan untuk Server (Zero Heavy Live Queries):** data graph dihitung berkala ke file cache JSON (`var/teliksandi_subject_map_cache.json`) sehingga halaman peta terbuka instan.

---

## Instalasi Melalui EPrints Bazaar
1. Unggah atau pasang paket `teliksandi_subject_map-1.0.0.epm` melalui menu **Admin → System Tools → EPrints Bazaar**.
2. Klik **Enable** pada repositori target Anda.
3. Bangun cache peta pertama kali lewat salah satu cara:
   - **Web UI (Tanpa SSH):** buka **Admin → System Tools → Teliksandi Subject Map: Rebuild Cache**.
   - **CLI / Cron:**
     ```bash
     sudo -u eprints /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> --verbose
     ```
4. Tambahkan cron harian (opsional, disarankan) agar peta selalu mutakhir:
   ```cron
   45 2 * * * eprints /usr/bin/perl /usr/share/eprints3/archives/<REPO_ID>/bin/generate_teliksandi_subject_map <REPO_ID> >/dev/null 2>&1
   ```
5. Jalankan `generate_static <REPO_ID>` bila tema statis di-cache secara manual.

---

## Kustomisasi (DDC / LCC / Field Kustom)
Edit `archives/<REPO_ID>/cfg/cfg.d/z_teliksandi_subject_map.pl`:
```perl
$c->{teliksandi_subject_map} = {
    enabled        => 1,
    field          => "subjects",   # ganti jika nama field subjek berbeda
    top_subject    => undef,        # atau isi eksplisit misal "ddc" / "subjects"
    division_field => "divisions",  # opsional
    max_nodes      => 250,
    max_edges      => 1200,
    default_nodes  => 120,
    cache_max_age  => 86400,
};
```

---

## Menonaktifkan / Uninstall
Plugin dapat dinonaktifkan atau di-uninstall dengan aman kapan saja dari menu **Admin → System Tools → EPrints Bazaar** tanpa memengaruhi data koleksi maupun berkas dokumen repositori.
