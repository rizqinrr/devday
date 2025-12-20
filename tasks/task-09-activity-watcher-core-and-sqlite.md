# Task 09 — Core App Activity Watcher (`devday watch`), Heartbeat Merging & SQLite

**Fase:** 3  
**Prasyarat:** [Task 05](task-05-aggregation-dedup-and-cli-views.md)  
**Target:** Membangun mesin inti `devday watch` yang hemat SSD (RAM buffer + *heartbeat merging* `pulsetime` ala `aw-server-rust` + flush tiap 5 menit ke SQLite) serta mengintegrasikan metrik durasi aplikasi (`--by-app`) ke CLI, Dashboard, Wrapped, dan MCP.

---

## File yang Akan Ditambahkan / Diubah

1. `src/watcher/mod.rs`
   - Trait `ActivityDriver: Send`:
     - `fn active_app(&mut self) -> Result<Option<String>>;` (mengembalikan nama aplikasi ternormalisasi, mis. `code`, `brave`, `gnome-terminal` — **bukan** judul tab/window sensitif).
   - Trait `IdleDetector: Send`:
     - `fn idle_seconds(&mut self) -> Result<u64>;`
   - **Heartbeat Merging Engine (`RamActivityBuffer`):**
     - Menerima sampel setiap `poll_interval_secs` (default 5 detik).
     - Jika `idle_seconds >= idle_threshold_secs` (default 300 detik / 5 menit), sampel diabaikan (AFK).
     - Jika aplikasi yang aktif sama dengan event terakhir dalam jendela `pulsetime_secs` (default 15 detik), perpanjang `duration_secs` di RAM tanpa membuat entri baru.
     - Normalisasi nama executable/class aplikasi (mis. `Code.exe` / `code` → `code`, `brave-browser` / `Brave-browser` → `brave`).
   - **Periodic Flush & Graceful Shutdown:**
     - Hanya menulis (*flush*) agregat bucket ke SQLite setiap `flush_interval_secs` (default **300 detik / 5 menit**), saat ganti tanggal lokal, atau saat menerima sinyal `SIGINT`/`SIGTERM` (memakai crate `ctrlc` atau signal handler ringan).
2. `src/watcher/storage.rs`
   - Schema SQLite lokal `~/.local/share/devday/activity.db` (mode WAL + `synchronous = NORMAL` untuk hemat SSD):
     ```sql
     CREATE TABLE IF NOT EXISTS daily_app_activity (
         date TEXT NOT NULL,          -- YYYY-MM-DD (timezone lokal)
         app_name TEXT NOT NULL,      -- nama aplikasi ternormalisasi (tanpa window title)
         duration_secs INTEGER NOT NULL,
         updated_at INTEGER NOT NULL,
         PRIMARY KEY (date, app_name)
     );
     ```
   - Fungsi `flush_buckets(&Connection, &HashMap<(Date, String), u64>)` menggunakan `INSERT ... ON CONFLICT DO UPDATE SET duration_secs = duration_secs + excluded.duration_secs`.
   - Fungsi `query_activity_range(&Connection, range: TimeRange) -> Result<Vec<ActivityBucket>>` (dibuka *read-only* oleh perintah `devday`, `dashboard`, `wrapped`, dan `mcp`).
3. Integrasi ke Modul Lain:
   - `src/render/cli.rs`: menampilkan ringkasan durasi aplikasi dan mendukung flag `--by-app`.
   - `src/dashboard/mod.rs` & templates: mengisi tabel durasi aplikasi harian & Top 5 aplikasi di 1-Year Wrapped.
   - `src/mcp/mod.rs`: menyertakan daftar aplikasi & menit pemakaian di `get_daily_summary`.

---

## Pengujian (Unit Tests)

- Test *heartbeat merging* pada skenario: aplikasi sama berturut-turut, pindah aplikasi, dan jeda AFK > 5 menit.
- Test *midnight rollover*: aktivitas melintasi 23:59 → 00:00 terpecah ke dua tanggal berbeda dengan benar.
- Test `flush_buckets` & `query_activity_range` pada SQLite in-memory (akumulasi idempoten, tidak ada window title tersimpan).

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Loop `devday watch` menahan seluruh sampel di RAM dan hanya menulis ke SQLite tiap 5 menit / ganti tanggal / keluar.
- [ ] Overhead RAM `< 15 MB` saat berjalan di background.
- [ ] Data durasi aplikasi muncul di CLI (`--by-app`), Static HTML Dashboard, 1-Year Wrapped, dan MCP `get_daily_summary`.
