# Task 15 — Test Integrasi End-to-End MCP Server (`devday mcp`)

**Fase:** Hardening v0.1.0  
**Prasyarat:** [Task 07](task-07-mcp-server-rmcp.md), [Task 14](task-14-fmt-clippy-and-real-log-verification.md)  
**Target:** Memverifikasi protokol MCP `stdio` secara nyata terhadap proses binary `devday mcp` sehingga siap didaftarkan ke Antigravity, Claude Code, OpenCode, dan Kiro tanpa risiko JSON-RPC korup.

---

## File yang Akan Ditambahkan / Diubah

1. `tests/mcp_stdio.rs`
   - Menjalankan binary `devday mcp` sebagai child process dengan `Stdio::piped()` pada `stdin`, `stdout`, dan `stderr`.
   - Mengirim urutan frame JSON-RPC 2.0 valid:
     1. `initialize` → verifikasi response berisi `serverInfo` dan capability `tools`.
     2. `notifications/initialized`.
     3. `tools/list` → verifikasi tepat 3 tool terdaftar: `get_daily_summary`, `get_usage_stats`, `save_daily_reflection` beserta JSON Schema parameternya.
     4. `tools/call` untuk `save_daily_reflection` dengan `user_confirmed: false` → verifikasi respons mengembalikan `saved: false` dan `reason: "confirmation_required"` tanpa menulis file apa pun.
     5. `tools/call` untuk `save_daily_reflection` dengan `user_confirmed: true` (di temp dir terisolasi via env / test helper) → verifikasi file Markdown berhasil dibuat.
   - **Audit Kebersihan `stdout`:** pastikan setiap baris yang keluar dari `stdout` adalah JSON-RPC valid (nol teks log/debug bocor ke `stdout`).
2. `src/mcp/mod.rs`
   - Pastikan seluruh error/peringatan hanya memakai `eprintln!` (`stderr`).
   - Pastikan shutdown bersih saat `stdin` ditutup (`EOF`) tanpa hang.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `cargo test --test mcp_stdio` lulus di Linux, Windows, dan macOS.
- [ ] Tidak ada satu byte pun output non-JSON-RPC di `stdout`.
- [ ] Guard `user_confirmed` terbukti menolak penyimpanan refleksi tanpa konfirmasi user.
