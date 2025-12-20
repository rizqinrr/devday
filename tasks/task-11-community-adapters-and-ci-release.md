# Task 11 — Ekosistem Adapter Komunitas, `CONTRIBUTING.md` & CI/CD Rilis Lintas OS

**Fase:** 3  
**Prasyarat:** [Task 05](task-05-aggregation-dedup-and-cli-views.md), [Task 10](task-10-os-watcher-drivers-and-activitywatch.md)  
**Target:** Membuka ekosistem kontribusi komunitas (non-komersial), menambah adapter harness populer lanjutan (Codex CLI, Cursor, Gemini CLI), dan menyiapkan GitHub Actions otomatis untuk CI + rilis binary lintas OS.

---

## File yang Akan Ditambahkan / Diubah

1. `CONTRIBUTING.md`
   - Panduan langkah demi langkah menambah `HarnessAdapter` baru (trait, fixture test, pendaftaran di `AdapterRegistry`).
   - Penjelasan singkat lisensi **PolyForm Noncommercial 1.0.0** dan prinsip desain (`Read-Only First`, `Zero-PII`, `Anti-AI-Slop`).
   - Aturan commit & pengecekan lokal (`cargo fmt`, `cargo clippy -- -D warnings`, `cargo test`).
2. Adapter Lanjutan di `src/adapters/`:
   - `src/adapters/codex.rs` — Parser log lokal Codex CLI dengan dukungan **cumulative token delta** (`current - previous_totals`) dan *fork replay deduplication* (mengacu pola `ccusage`).
   - `src/adapters/gemini_cli.rs` — Parser log sesi Gemini CLI.
   - `src/adapters/cursor.rs` — Reader lokal log/SQLite metadata penggunaan Cursor (read-only).
   - Fixture tests untuk masing-masing adapter di `tests/fixtures/`.
3. `.github/workflows/ci.yml`
   - Matrix CI pada setiap push & pull request: `ubuntu-latest`, `windows-latest`, `macos-latest`.
   - Menjalankan `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, dan `cargo test`.
4. `.github/workflows/release.yml`
   - Berjalan pada git tag `v*` (`v0.1.0`, dst.).
   - Build & upload prebuilt binary + checksum SHA256 ke GitHub Releases untuk 4 target:
     - `x86_64-unknown-linux-gnu`
     - `x86_64-pc-windows-msvc` (`.exe`)
     - `x86_64-apple-darwin`
     - `aarch64-apple-darwin`

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] CI lulus hijau di ketiga OS (`ubuntu`, `windows`, `macos`).
- [ ] Workflow rilis menghasilkan artefak binary lintas OS + file `SHA256SUMS`.
- [ ] `CONTRIBUTING.md` cukup jelas agar kontributor baru bisa menambah adapter dalam < 1 jam.
