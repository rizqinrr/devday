# Task 04 — 4 Adapter Bawaan v1 (Antigravity, Claude Code, OpenCode, Kiro)

**Fase:** 1 (MVP)  
**Prasyarat:** [Task 03](task-03-adapter-trait-and-parallel-loader.md)  
**Target:** Mengimplementasikan 4 adapter bawaan berdasarkan skema log riil terverifikasi di [PRD.md](../PRD.md#L44-L49), lengkap dengan unit test berbasis fixture log.

---

## File yang Akan Ditambahkan / Diubah

1. `src/adapters/antigravity.rs`
   - Lokasi default: `~/.gemini/antigravity/brain/*/.system_generated/logs/transcript_full.jsonl` (lintas OS via `BaseDirs::home_dir()`).
   - Ekstraksi: `input_tokens`, `output_tokens`, `cache_read_tokens`, `model`, `created_at` (di-parse ke `jiff::Timestamp`), plus `session_id` dari nama folder brain & `step_index` sebagai `request_id`.
2. `src/adapters/claude_code.rs`
   - Lokasi default: `~/.claude/projects/*/*.jsonl`.
   - Ekstraksi: objek `message.usage` (`input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `thinking_tokens`), `message.model`, `timestamp`, `requestId` / `message.id` untuk deduplikasi.
   - Abaikan entri non-usage (mis. `user` message atau summary event tanpa `usage`).
3. `src/adapters/opencode.rs`
   - Lokasi default lintas OS:
     - Linux: `~/.local/share/opencode/opencode.db`
     - Windows: `%LOCALAPPDATA%\opencode\opencode.db`
     - macOS: `~/Library/Application Support/opencode/opencode.db`
   - Membuka SQLite memakai `OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX` (plus `PRAGMA query_only = ON` & `busy_timeout(500)` agar aman saat OpenCode sedang aktif menulis).
   - Query tabel `session_v2` & `session_message`: `tokens_input`, `tokens_output`, `tokens_reasoning`, `tokens_cache_read`, `tokens_cache_write`, `cost` (dipetakan ke `NativeCost::Usd`), `model`, `time_created`.
4. `src/adapters/kiro.rs`
   - Lokasi default: `~/.kiro/sessions/**/messages.jsonl` (walk direktori rekursif ringan).
   - Filter entri dengan `payload.type == "usage_summary"`.
   - Ekstraksi `session_metadata.creditSplit` (`main`, `delegated`, `auxiliary`) ke `NativeCost::Credits`, token jika tersedia, dan `timestamp`.
5. `tests/fixtures/`
   - Fixture JSONL anonim minimal untuk `antigravity_sample.jsonl`, `claude_code_sample.jsonl`, `kiro_sample.jsonl`, dan builder in-memory SQLite untuk test `opencode.rs`.

---

## Pengujian (Unit Tests & Integration Tests)

- Tiap adapter diuji terhadap fixture valid, fixture dengan field opsional hilang, dan fixture dengan baris korup.
- Verifikasi `opencode.rs` hanya membuka database dalam mode read-only (tidak membuat file baru jika `opencode.db` tidak ada).
- Verifikasi tidak ada field sensitif (isi prompt, `cwd`, path repo) yang ikut disimpan ke `UsageEvent`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Keempat adapter terdaftar di `AdapterRegistry` dan mengembalikan `UsageEvent` yang konsisten.
- [ ] Seluruh fixture test lulus via `cargo test`.
- [ ] Jika salah satu harness belum terpasang di komputer user, adapter mengembalikan list kosong tanpa error.
