# Task 14 — Pembersihan Warning (`fmt`/`clippy`), Verifikasi Log Asli & CI Hijau

**Fase:** Hardening v0.1.0  
**Prasyarat:** Task 00–13  
**Target:** Memastikan repositori lulus 100% syarat GitHub Actions CI (`cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --locked`) serta memverifikasi akurasi & kecepatan `< 500 ms` terhadap log AI harness asli di mesin lokal.

---

## Pekerjaan Rinci

1. **Bersihkan seluruh compiler & clippy warnings:**
   - Tangani warning `dead_code` pada `ParseWarning`, `DevdayPaths::sync_file`, `UsageEvent::{session_id, source_file}`, `CostTotals::merge`, serta platform driver `#[cfg(target_os = ...)]` di `src/watcher/{linux,windows,macos}.rs`.
   - Aktifkan `#[cfg(target_os = ...)]` pada deklarasi modul `watcher::{linux,windows,macos}` atau anotasi tepat agar tidak ada warning di Linux, Windows, maupun macOS.
   - Tambahkan opsi `--verbose` (opsional) atau tampilkan ringkasan `ParseWarning` ke `stderr` jika dibutuhkan sehingga field `ParseWarning` terpakai nyata.
2. **Formatting & Linting:**
   - Jalankan `cargo fmt` di seluruh workspace.
   - Jalankan `cargo clippy --all-targets -- -D warnings` dan perbaiki semua temuan.
3. **Verifikasi Live Scan di Log Asli:**
   - Jalankan `cargo run --release -- today`, `month`, `year`, `all`, `--by-model`, `--json` terhadap log riil yang ada di komputer lokal (Antigravity, Claude Code, OpenCode, Kiro).
   - Cek kecocokan skema JSONL/SQLite asli (nama kolom/field, timestamp format, dan angka token/credit) — perbaiki parser bila ditemukan variasi field nyata di versi harness terbaru.
   - Ukur waktu eksekusi (`time target/release/devday`) dan pastikan tetap `< 500 ms` serta **0 write** ke disk.
4. **Verifikasi GitHub Actions CI:**
   - Cek status run `.github/workflows/ci.yml` di GitHub (`gh run list` / `gh run view`) setelah push dan pastikan seluruh matrix (`ubuntu`, `windows`, `macos`) hijau.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `cargo fmt --check` keluar dengan exit code `0`.
- [ ] `cargo clippy --all-targets -- -D warnings` keluar dengan exit code `0` (0 warning).
- [ ] `cargo test --locked` lulus 100%.
- [ ] Live scan log asli menghasilkan angka akurat dalam `< 500 ms`.
- [ ] GitHub Actions CI hijau di Linux, Windows, dan macOS.
