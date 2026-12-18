# Installation Guide — Teliksandi Subject Map (`teliksandi_subject_map` v1.1.0)

**[English](#english) | [Bahasa Indonesia](#bahasa-indonesia)**

> Replace `<ARCHIVE_ID>` with your EPrints repository ID (e.g., `myrepo`, `repositoryupt`, `digilib`), and adjust `/usr/share/eprints3` if your EPrints installation uses a different base path (e.g., `/opt/eprints3`).

---

## English

### 1. Requirements
- **EPrints 3.3.x** (tested on EPrints 3.3.16), Apache2 with `mod_perl2`, MySQL/MariaDB.
- Works out of the box with **Sears List of Subject Headings**, **Dewey Decimal Classification (DDC)**, **LCC**, **MeSH**, or any custom EPrints subject tree.
- **Zero external CDN/JavaScript dependencies.**

### 2. Install via EPrints Bazaar
1. **From EPrints Bazaar (Online):**
   - Log in as **Admin** → go to **Admin → System Tools → EPrints Bazaar** → **Available** tab.
   - Search for **Teliksandi Subject Map** → click **Install** → click **Enable**.
2. **Or Manual Upload (`.epm` file from Releases / `dist/`):**
   - Download `teliksandi_subject_map-1.1.0.epm`.
   - Go to **Admin → System Tools → EPrints Bazaar**, upload the `.epm` file, click **Install**, then click **Enable**.

### 3. Refresh Static Assets & Reload Apache
Run these commands as `root` / `sudo` on your EPrints server:
```bash
sudo -u eprints /usr/share/eprints3/bin/generate_static <ARCHIVE_ID>
sudo -u eprints /usr/share/eprints3/bin/epadmin reload <ARCHIVE_ID>
sudo systemctl restart apache2
```

### 4. Build Initial Knowledge Map JSON Cache
Choose one of the following methods:
- **Option A — Web Admin UI (1-Click):**
  Go to **Admin → System Tools → Rebuild Teliksandi Subject Map**.
- **Option B — Command Line (Recommended for large repositories):**
  ```bash
  sudo chmod 755 /usr/share/eprints3/archives/<ARCHIVE_ID>/bin/generate_teliksandi_subject_map
  sudo -u eprints /usr/bin/perl /usr/share/eprints3/archives/<ARCHIVE_ID>/bin/generate_teliksandi_subject_map <ARCHIVE_ID> --verbose
  ```
  This creates `archives/<ARCHIVE_ID>/var/teliksandi_subject_map_cache.json` with per-year histograms.

### 5. Schedule Daily Automatic Cache Refresh (Cron)
Create `/etc/cron.d/eprints-teliksandi-subject-map`:
```cron
# Daily Teliksandi Subject Map JSON cache refresh
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
45 2 * * * eprints /usr/bin/perl /usr/share/eprints3/archives/<ARCHIVE_ID>/bin/generate_teliksandi_subject_map <ARCHIVE_ID> >/dev/null 2>&1
```

### 6. Optional Customization
Edit `archives/<ARCHIVE_ID>/cfg/cfg.d/z_teliksandi_subject_map.pl` to adjust:
- `field` (default: `"subjects"`), `division_field` (default: `"divisions"`), `top_subject` (auto-detected if omitted)
- `max_nodes` (default: `250`), `max_edges` (default: `1200`), `min_count` (default: `1`)

After editing, run `epadmin reload <ARCHIVE_ID>`, rebuild cache, and restart Apache.

### 7. Verify Installation
- Collapsible Subject Tree: `https://<your-domain>/view/subjects/`
- Interactive VOSviewer-Style Subject Map: `https://<your-domain>/cgi/teliksandi_subject_map`
- Test **From Year – To Year** filtering, **Map View ↔ Table View**, and **Export** (PNG, CSV, VOSviewer JSON, `map.txt` / `network.txt`, Gephi `.gexf`).

### 8. Uninstall
1. Go to **Admin → System Tools → EPrints Bazaar** → click **Disable** → click **Uninstall**.
2. Remove `/etc/cron.d/eprints-teliksandi-subject-map` and `archives/<ARCHIVE_ID>/var/teliksandi_subject_map_cache.json`.
3. Run `generate_static <ARCHIVE_ID>`, `epadmin reload <ARCHIVE_ID>`, and `sudo systemctl restart apache2`.

---

## Bahasa Indonesia

### 1. Prasyarat
- **EPrints 3.3.x** (teruji pada EPrints 3.3.16), Apache2 dengan `mod_perl2`, MySQL/MariaDB.
- Kompatibel langsung dengan **Sears List of Subject Headings**, **Dewey Decimal Classification (DDC)**, **LCC**, **MeSH**, maupun hierarki subjek khusus.
- **Tanpa ketergantungan CDN / JavaScript eksternal.**

### 2. Pemasangan lewat EPrints Bazaar
1. **Dari EPrints Bazaar Online:**
   - Login sebagai **Admin** → buka **Admin → System Tools → EPrints Bazaar** → tab **Available**.
   - Cari **Teliksandi Subject Map** → klik **Install** → lalu klik **Enable**.
2. **Atau Unggah File `.epm` Manual (dari GitHub Releases / folder `dist/`):**
   - Unduh `teliksandi_subject_map-1.1.0.epm`.
   - Buka **Admin → System Tools → EPrints Bazaar**, unggah file `.epm`, klik **Install**, lalu klik **Enable**.

### 3. Refresh Aset Statis & Restart Apache
Jalankan perintah berikut di terminal server EPrints:
```bash
sudo -u eprints /usr/share/eprints3/bin/generate_static <ARCHIVE_ID>
sudo -u eprints /usr/share/eprints3/bin/epadmin reload <ARCHIVE_ID>
sudo systemctl restart apache2
```

### 4. Bangun Cache JSON Peta Pengetahuan Pertama Kali
Pilih salah satu cara berikut:
- **Cara A — Lewat Web Admin (1-Klik):**
  Buka **Admin → System Tools → Rebuild Teliksandi Subject Map**.
- **Cara B — Lewat Terminal CLI (Disarankan untuk repositori besar):**
  ```bash
  sudo chmod 755 /usr/share/eprints3/archives/<ARCHIVE_ID>/bin/generate_teliksandi_subject_map
  sudo -u eprints /usr/bin/perl /usr/share/eprints3/archives/<ARCHIVE_ID>/bin/generate_teliksandi_subject_map <ARCHIVE_ID> --verbose
  ```

### 5. Pasang Cron Harian (Pembaruan Peta Otomatis)
Buat file `/etc/cron.d/eprints-teliksandi-subject-map`:
```cron
# Pembaruan cache JSON Teliksandi Subject Map harian
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
45 2 * * * eprints /usr/bin/perl /usr/share/eprints3/archives/<ARCHIVE_ID>/bin/generate_teliksandi_subject_map <ARCHIVE_ID> >/dev/null 2>&1
```

### 6. Kustomisasi Opsional
Sunting `archives/<ARCHIVE_ID>/cfg/cfg.d/z_teliksandi_subject_map.pl` bila perlu mengubah nama field (`field`, `division_field`, `top_subject`) atau batas tampilan (`max_nodes`, `max_edges`, `min_count`), lalu jalankan `epadmin reload <ARCHIVE_ID>`, build ulang cache, dan restart Apache.

### 7. Verifikasi
- Pohon Subjek Lipat Otomatis: `https://<domain-anda>/view/subjects/`
- Peta Subjek Interaktif: `https://<domain-anda>/cgi/teliksandi_subject_map`
- Uji filter **Rentang Tahun**, **Map View ↔ Table View**, dan menu **Export** (PNG 2×, CSV, VOSviewer JSON, `map.txt` / `network.txt`, Gephi `.gexf`).

### 8. Cara Uninstall
1. Buka **Admin → System Tools → EPrints Bazaar** → klik **Disable** → klik **Uninstall**.
2. Hapus `/etc/cron.d/eprints-teliksandi-subject-map` dan `archives/<ARCHIVE_ID>/var/teliksandi_subject_map_cache.json`.
3. Jalankan `generate_static <ARCHIVE_ID>`, `epadmin reload <ARCHIVE_ID>`, lalu restart Apache (`sudo systemctl restart apache2`).
