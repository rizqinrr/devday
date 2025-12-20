# Task 07 — MCP Server (`devday mcp`) Berbasis `rmcp`

**Fase:** 2  
**Prasyarat:** [Task 05](task-05-aggregation-dedup-and-cli-views.md)  
**Target:** Mengimplementasikan MCP server `stdio` resmi menggunakan Rust SDK **`rmcp`** agar AI harness (Antigravity, Claude Code, OpenCode, Kiro) dapat membaca ringkasan harian/statistik dan menyimpan refleksi setelah konfirmasi user.

---

## File yang Akan Ditambahkan / Diubah

1. `Cargo.toml`
   - Menambahkan dependency MCP & async runtime (dipakai hanya saat subcommand `mcp` dijalankan):
     - `rmcp = { version = "3", default-features = false, features = ["base64", "macros", "server", "transport-io"] }` (menonaktifkan default feature `chrono` untuk menghindari `RUSTSEC-2026-0543`)
     - `schemars = "1"`
     - `tokio = { version = "1", features = ["rt-multi-thread", "io-std", "macros"] }`
2. `src/mcp/mod.rs`
   - Struct `DevdayMcpServer` dengan `#[tool_router(server_handler)]` dari `rmcp`:
     - **`get_daily_summary`** (`date: Option<String>`, default hari ini):
       - Mengembalikan JSON terstruktur berisi token per harness/model, native credit/cost, estimasi USD, durasi aplikasi (bila data watcher tersedia), serta status apakah refleksi hari itu sudah ada.
     - **`get_usage_stats`** (`range: String` — `"today" | "month" | "year" | "all"`, opsional `harness: Option<String>`):
       - Mengembalikan agregat statistik sesuai rentang waktu.
     - **`save_daily_reflection`** (`date: String`, `content: String`, `user_confirmed: bool`):
       - Deskripsi tool secara eksplisit menginstruksikan harness bahwa tool ini **hanya boleh dipanggil setelah draf refleksi ditampilkan dan disetujui user** (`user_confirmed == true`).
       - Jika `user_confirmed == false`, tool menolak menyimpan dan mengembalikan instruksi agar harness meminta konfirmasi user terlebih dahulu.
   - Entrypoint `pub fn run_mcp_server(config: AppConfig) -> Result<()>`:
     - Menginisialisasi `tokio::runtime::Runtime` lokal hanya untuk subcommand ini.
     - Menjalankan `server.serve(rmcp::transport::io::stdio()).await` (atau `stdio_pipes` di Linux jika tersedia).
     - **Aturan Ketat:** seluruh `eprintln!` / log diagnostik diarahkan ke `stderr`; `stdout` steril 100% untuk JSON-RPC MCP.
3. `src/main.rs`
   - Menghubungkan subcommand `devday mcp` ke `mcp::run_mcp_server`.

---

## Pengujian

- Unit test untuk handler setiap tool (`get_daily_summary`, `get_usage_stats`, `save_daily_reflection`).
- Verifikasi `save_daily_reflection` menolak penyimpanan ketika `user_confirmed == false`.
- Test integrasi `stdio`: kirim pesan JSON-RPC `initialize` dan `tools/list` ke proses `devday mcp` dan pastikan respons valid tanpa polusi teks non-JSON di `stdout`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday mcp` dapat didaftarkan sebagai MCP server `stdio` di Antigravity / Claude Code / OpenCode / Kiro.
- [ ] Ketiga tool muncul di `tools/list` dengan JSON Schema valid dari `schemars`.
- [ ] Tidak ada satu byte pun output non-JSON-RPC yang bocor ke `stdout`.
