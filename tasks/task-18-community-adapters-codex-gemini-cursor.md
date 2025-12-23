# Task 18 — Adapter Harness Komunitas Lanjutan (Codex CLI, Gemini CLI, Cursor)

**Fase:** 3 (Ekosistem Adapter)  
**Prasyarat:** [Task 04](task-04-adapters-v1.md), [Task 14](task-14-fmt-clippy-and-real-log-verification.md)  
**Target:** Memperluas cakupan AI coding harness bawaan dengan 3 adapter populer (Codex CLI, Gemini CLI, Cursor) lengkap dengan fixture test anonim dan penanganan *cumulative token delta*.

---

## File yang Akan Ditambahkan / Diubah

1. `src/model.rs`
   - Tambahkan varian enum `HarnessKind`: `Codex`, `GeminiCli`, `Cursor` beserta alias parsing (`codex`, `gemini-cli`, `gemini`, `cursor`).
2. `src/adapters/codex.rs` (mengacu pola `ccusage` Codex adapter)
   - Lokasi default: `~/.codex/sessions/**/*.jsonl`.
   - **Cumulative Token Delta:** Codex mencatat total kumulatif dalam satu sesi; parser melacak `previous_totals` per file sesi dan menghitung `delta = current - previous` untuk mendapatkan pemakaian per giliran (*turn*).
   - **Fork / Replay Guard:** Hindari perhitungan ganda ketika riwayat parent di-replay ke child session.
3. `src/adapters/gemini_cli.rs`
   - Lokasi default: `~/.gemini/tmp/*/chats/session-*.json` (atau format log sesi lokal Gemini CLI).
   - Ekstraksi `tokens.input`, `tokens.output`, `tokens.cached`, `tokens.thoughts` (dipetakan ke `reasoning`), `model`, dan `timestamp`.
4. `src/adapters/cursor.rs`
   - Pembaca metadata penggunaan lokal Cursor dalam mode *strictly read-only* (`SQLITE_OPEN_READ_ONLY` / JSONL lokal jika tersedia), mengabaikan seluruh teks prompt & path proyek.
5. `src/adapters/mod.rs`
   - Daftarkan ketiga adapter baru di `AdapterRegistry::default_v1()` (atau `default_all()`).
6. `tests/fixtures/`
   - Tambahkan fixture anonim: `codex_sample.jsonl`, `gemini_cli_sample.json`, dan test in-memory untuk `cursor.rs`.

---

## Pengujian

- Unit test `codex.rs`: pastikan 3 event kumulatif (`100`, `250`, `400`) menghasilkan delta total `400` (bukan `750`).
- Unit test `gemini_cli.rs` dan `cursor.rs` pada fixture valid + baris/field korup.
- Pastikan tidak ada path repo/prompt yang terbaca atau disimpan.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `--harness codex`, `--harness gemini-cli`, dan `--harness cursor` berfungsi di semua subcommand.
- [ ] Seluruh fixture test lulus via `cargo test`.
- [ ] `README.md` diperbarui mencantumkan 7 harness yang didukung.
