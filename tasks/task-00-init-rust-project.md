# Task 00 — Inisialisasi Proyek Rust, Lisensi & Kerangka CLI

**Fase:** 1 (MVP)  
**Prasyarat:** Tidak ada  
**Target:** Fondasi repositori Rust `devday` yang bisa dikompilasi (`cargo check` / `cargo test`), berlisensi **PolyForm Noncommercial 1.0.0**, dan memiliki kerangka subcommand CLI lengkap.

---

## File yang Akan Ditambahkan / Diubah

1. `LICENSE`
   - Teks resmi penuh **PolyForm Noncommercial License 1.0.0** (source-available, gratis dipakai & dikontribusikan, dilarang dikomersialkan/dijual).
2. `.gitignore`
   - Mengabaikan `/target`, `*.db`, `*.db-wal`, `*.db-shm`, `devday-public.json`, `.env`, dan file editor/OS sementara.
3. `Cargo.toml`
   - Metadata package (`name = "devday"`, `version = "0.1.0"`, `edition = "2024"`, `license-file = "LICENSE"`).
   - Dependency awal Fase 1:
     - `clap = { version = "4", features = ["derive"] }`
     - `serde = { version = "1", features = ["derive"] }`
     - `serde_json = "1"`
     - `toml = "0.8"`
     - `directories = "6"`
     - `jiff = "0.2"` (menghindari `chrono`)
     - `rusqlite = { version = "0.32", features = ["bundled"] }`
     - `rustc-hash = "2"`
     - `thiserror = "2"`
   - Profile `[profile.release]` teroptimasi (`lto = "thin"`, `codegen-units = 1`, `strip = true`) agar binary tetap kecil dan cepat.
4. `README.md`
   - Ringkasan singkat `devday` (gaya utilitarian, tanpa copywriting AI generik), daftar fitur per fase, cara build (`cargo build --release`), dan catatan lisensi PolyForm Noncommercial 1.0.0.
5. `src/main.rs` & `src/cli.rs`
   - Definisi `Cli` dan enum `Commands` memakai `clap`:
     - Default (tanpa subcommand) → `today`
     - `today` (`--date YYYY-MM-DD`)
     - `month [YYYY-MM]`
     - `year [YYYY]`
     - `wrapped [YYYY]` (`--html [path]`)
     - `all`
     - `dashboard` (`--output <path>`, `--no-open`)
     - `watch` (`--flush-interval`, `--idle-secs`)
     - `mcp`
     - `reflect` (`--date YYYY-MM-DD`)
     - `export` (`--public`, `--output <path>`)
     - `sync`
   - Flag global: `--harness <nama>`, `--cost-mode <auto|calculate|display>`, `--by-model`, `--by-app`, `--json`, `--tz <offset>`.
6. Stub modul kosong di `src/`:
   - `src/model.rs`, `src/config.rs`, `src/adapters/mod.rs`, `src/pricing/mod.rs`, `src/aggregate/mod.rs`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `cargo check` dan `cargo test` lulus tanpa warning.
- [ ] `cargo run -- --help` menampilkan seluruh subcommand dan flag global sesuai [PRD.md](../PRD.md#L73-L95).
- [ ] File `LICENSE` memuat teks resmi PolyForm Noncommercial 1.0.0.
- [ ] Setiap file di-commit terpisah (1 file = 1 commit).
