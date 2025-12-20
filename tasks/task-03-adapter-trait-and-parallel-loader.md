# Task 03 — Trait `HarnessAdapter` & Size-Chunked Parallel Loader

**Fase:** 1 (MVP)  
**Prasyarat:** [Task 01](task-01-core-model-config.md)  
**Target:** Membangun kontrak modular `HarnessAdapter` dan mesin pemindai file paralel ringan memakai `std::thread::scope` (pola `ccusage`) agar *live scan* tetap `< 500 ms`.

---

## File yang Akan Ditambahkan / Diubah

1. `src/adapters/mod.rs`
   - Trait `HarnessAdapter: Send + Sync`:
     - `fn kind(&self) -> HarnessKind;`
     - `fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf>;`
     - `fn parse_path(&self, path: &Path, range: Option<TimeRange>) -> AdapterParseResult;`
   - Struct `AdapterParseResult`:
     - `events: Vec<UsageEvent>`
     - `warnings: Vec<ParseWarning>` (peringatan non-fatal jika ada baris JSONL korup / versi skema baru)
   - `AdapterRegistry`:
     - Mendaftarkan seluruh adapter aktif dan memfilter berdasarkan `--harness <nama>`.
   - **Size-Chunked Parallel Loader (`load_all_events`)**:
     - Mengumpulkan `(adapter, path, file_size)` dari semua adapter yang dipilih.
     - Membagi daftar file ke dalam *chunk* seimbang berdasarkan ukuran byte (`chunk_by_size`) agar file log besar tidak memblokir satu thread.
     - Memproses paralel dengan `std::thread::scope` (tanpa overhead runtime `tokio` di perintah CLI harian).
     - Optimasi pra-filter tanggal: skip file yang `mtime`-nya lebih tua dari batas awal `TimeRange` (mis. untuk `devday today`) jika aman.
2. `src/adapters/jsonl.rs`
   - Helper streaming reader berbasis `BufReader<File>` (membaca baris demi baris tanpa memuat seluruh file ke RAM).
   - Parsing defensif: baris kosong atau JSON rusak dicatat sebagai `ParseWarning`, tidak pernah menghentikan scan file lain.

---

## Pengujian (Unit Tests)

- Pengujian `chunk_by_size` pada distribusi ukuran file timpang (1 file besar + 20 file kecil).
- Pengujian `jsonl.rs` pada file dengan baris valid + baris korup di tengah (baris valid tetap terbaca, warning tercatat).
- Mock `HarnessAdapter` untuk memverifikasi `AdapterRegistry` dan filter `--harness`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Tidak ada file log yang dimodifikasi atau ditulis ulang (*strictly read-only*).
- [ ] Baris korup di satu file tidak menggagalkan pembacaan seluruh sesi.
- [ ] Semua unit test lulus via `cargo test`.
