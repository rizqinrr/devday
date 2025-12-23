# Task 19 — `devday sync --init` & Confirmed HTTP Sync Client

**Fase:** 4  
**Prasyarat:** [Task 12](task-12-public-export-and-confirmed-sync.md), [Task 17](task-17-activitywatch-rest-api-reader.md)  
**Target:** Melengkapi `devday sync` dengan inisialisasi identitas anonim lokal (`@handle` + random sync key `0600`) dan pengiriman HTTP `POST` sungguhan setelah preview & konfirmasi wajib `[y/N]`.

---

## File yang Akan Ditambahkan / Diubah

1. `src/cli.rs`
   - Tambahkan flag pada `Commands::Sync`:
     - `--init` (inisialisasi `@handle`, `display_name`, dan *random sync key* lokal)
     - `--endpoint <url>` (override endpoint tujuan)
     - `--dry-run` (sudah ada)
2. `src/sync/credentials.rs`
   - Struct `SyncCredentials` disimpan di `~/.config/devday/sync.toml`:
     - `handle: String` (validasi pola `[a-z0-9_-]{3,24}`)
     - `display_name: Option<String>`
     - `sync_key: String` (32-byte random hex dihasilkan dari OS CSPRNG tanpa email/password)
     - `endpoint: String`
   - Di Unix, set permission file `0600` (`std::os::unix::fs::PermissionsExt`).
3. `src/sync/client.rs`
   - Implementasi `init_sync_credentials(paths: &DevdayPaths)`:
     - Meminta `@handle` & `display_name` (opsional), membangkitkan `sync_key` acak, menyimpan ke `sync.toml`, dan mengingatkan user untuk menjaga key tersebut.
   - Implementasi HTTP `POST {endpoint}` memakai `ureq` (dengan header `Authorization: Bearer <sync_key>`, `Content-Type: application/json`, timeout 10 detik):
     - **Hanya dijalankan** setelah menampilkan ringkasan preview payload dan mendapat konfirmasi eksplisit `y`/`yes` (default `N`).
     - Menampilkan URL profil publik hasil respons server (`200 OK`) atau pesan error bersih bila ditolak server (`400`/`401`/`429`).

---

## Pengujian

- Unit test validasi `@handle` (menolak spasi, karakter ilegal, terlalu pendek/panjang).
- Unit test generasi `sync_key` (panjang 64 hex char, tidak konstan) & baca-tulis `sync.toml` di temp dir.
- Test bahwa `--dry-run` atau jawaban `n`/kosong tidak pernah memicu request jaringan.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday sync --init` membuat `sync.toml` dengan permission `0600` di Linux/macOS.
- [ ] `devday sync` menampilkan preview payload, meminta `[y/N]`, dan mengirim `POST` JSON Zero-PII bila disetujui.
- [ ] Tidak ada request jaringan otomatis di background.
