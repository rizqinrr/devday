# Task 12 — Zero-PII Public Export (`devday export --public`) & Confirmed Sync (`devday sync`)

**Fase:** 4  
**Prasyarat:** [Task 09](task-09-activity-watcher-core-and-sqlite.md)  
**Target:** Menyediakan dua jalur *privacy-first* untuk membagikan statistik agregat ke web publik tanpa pernah membocorkan satu pun data pribadi user.

---

## File yang Akan Ditambahkan / Diubah

1. `Cargo.toml`
   - Menambahkan HTTP client ringan (`ureq` atau `reqwest` dengan `rustls-tls`, tanpa OpenSSL sistem) untuk `devday sync`.
2. `src/sync/schema.rs`
   - Definisi ketat `PublicPayload` (versi skema `schema_version = 1`):
     - **Hanya field yang diizinkan (allowlist ketat):**
       - `handle: Option<String>` & `display_name: Option<String>` (opsional, diisi user sendiri)
       - `generated_at: String` (tanggal `YYYY-MM-DD`)
       - `daily: Vec<PublicDailyStat>` berisi: `date` (`YYYY-MM-DD`), `by_harness` (nama harness, `tokens`, `native_credits`, `estimated_usd`), `by_model` (nama famili model, `tokens`), dan `by_app` (nama aplikasi umum, `minutes`).
     - **Dilarang secara tipe data:** tidak ada field untuk prompt, respons, path folder, nama repo, `cwd`, judul jendela/tab, teks refleksi, email, atau machine ID.
3. `src/sync/export.rs`
   - Implementasi `devday export --public [--output devday-public.json]`:
     - Membangun `PublicPayload` dari hasil agregasi.
     - Menulis JSON pretty-printed agar user bisa membukanya dengan mata telanjang sebelum di-drag-and-drop ke web publik.
     - Mencetak ringkasan singkat isi file yang diekspor.
4. `src/sync/client.rs`
   - Implementasi `devday sync`:
     - Autentikasi anonim berbasis `@handle` + *random sync key* (dibangkitkan sekali saat `devday sync --init`, disimpan di `~/.config/devday/sync.toml` dengan permission `0600` di Unix).
     - **Preview & Konfirmasi Wajib:** Sebelum mengirim HTTP `POST`, CLI wajib mencetak ringkasan payload (rentang tanggal, jumlah hari, total token, total estimasi USD/credit, total menit aplikasi, endpoint tujuan) dan menunggu input eksplisit `[y/N]`. Default adalah `N` (batal).
     - Mendukung flag `--dry-run` untuk melihat payload JSON persis yang akan dikirim tanpa mengirim apa pun.

---

## Pengujian (Unit & Privacy Audit Tests)

- **Zero-PII Audit Test:** serialisasi `PublicPayload` dari fixture log yang sengaja berisi path sensitif (`/home/secret/client-repo`), teks prompt, judul tab browser, dan file refleksi → pastikan tidak satu pun string sensitif muncul di output JSON hasil serialisasi.
- Test bahwa `devday sync` batal (tidak melakukan HTTP request) jika konfirmasi bukan `y`/`Y` atau saat `--dry-run`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday export --public` menghasilkan `devday-public.json` yang bersih, mudah dibaca, dan lulus audit Zero-PII.
- [ ] `devday sync` selalu menampilkan preview payload dan meminta konfirmasi `[y/N]` sebelum upload.
- [ ] Tidak ada permintaan jaringan otomatis di background; 100% opt-in.
