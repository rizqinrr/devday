# Task 17 — ActivityWatch Local REST API Reader

**Fase:** 3 (Penyempurnaan Watcher)  
**Prasyarat:** [Task 10](task-10-os-watcher-drivers-and-activitywatch.md)  
**Target:** Melengkapi integrasi opsional ActivityWatch agar selain bisa membaca SQLite *read-only*, `devday` juga dapat mengambil durasi aplikasi langsung dari local REST API `aw-server` (`http://127.0.0.1:5600/api/0/buckets/`) dengan tetap menjaga kontrak Zero-PII.

---

## File yang Akan Ditambahkan / Diubah

1. `Cargo.toml`
   - Menambahkan HTTP client sinkron ringan `ureq = { version = "3", default-features = false, features = ["rustls", "json"] }` (dipakai bersama oleh Task 17 dan Task 19, tanpa dependency OpenSSL sistem).
2. `src/watcher/activitywatch.rs`
   - Tambahkan `read_activitywatch_api(base_url: &str, range: TimeRange, tz: &TimeZone) -> Vec<ActivityBucket>`:
     - Timeout ketat (`500 ms`) agar tidak memperlambat CLI bila `aw-server` sedang mati.
     - `GET {base_url}/api/0/buckets/` → filter bucket bertipe `currentwindow`.
     - `GET {base_url}/api/0/buckets/{id}/events?start=...&end=...` → ekstrak hanya `data.app`, `timestamp`, dan `duration` (buang `data.title` sepenuhnya).
     - Normalisasi nama aplikasi dengan `normalize_app_name()` dan agregasi per `(date, app_name)`.
3. `src/main.rs` & `src/mcp/mod.rs`
   - Saat `cfg.activitywatch.enabled == true`: coba jalur REST API (`cfg.activitywatch.url`, default `http://127.0.0.1:5600`) terlebih dahulu, lalu fallback ke `cfg.activitywatch.db_path` (SQLite read-only) bila server tidak aktif.

---

## Pengujian

- Unit test parsing JSON response `/api/0/buckets/` dan `/events` dengan mock payload berisi `title` sensitif → pastikan `title` tidak pernah muncul di `ActivityBucket`.
- Test timeout / server mati mengembalikan `Vec::new()` tanpa error fatal.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday` dapat membaca aktivitas dari `aw-server` lokal secara otomatis saat `activitywatch.enabled = true`.
- [ ] Jika `aw-server` tidak menyala, CLI tidak hang dan langsung fallback tanpa error.
- [ ] Nol window title / URL masuk ke struktur data `devday`.
