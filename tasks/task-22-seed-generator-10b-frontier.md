# Task 22 — Generator Seed Data `10B+` Frontier Models (Terisolasi, Tanpa Label Demo)

**Fase:** Dashboard v2 (shadcn/ui + Recharts)  
**Prasyarat:** [Task 21](task-21-dashboard-multi-range-payload.md)  
**Target:** Membuat generator data sintetis deterministik berskala **10B+ token** lintas tahun (`2024–2027`) dengan model-model frontier agar tampilan grafik, format skala `B`/`M`, dropdown multi-tahun, dan kartu Wrapped bisa diuji & di-preview secara realistis tanpa pernah menyentuh log asli.

---

## File yang Akan Ditambahkan / Diubah

1. `scripts/generate-seed.mjs` (Node.js zero-dependency, deterministik dengan PRNG ber-seed)
   - Menghasilkan file JSON sesuai skema penuh `DashboardPayload` (default output: `ui/public/seed-data.json` atau path pilihan `--out <path>`).
   - **Skala & Distribusi Realistis (`10B+` total token):**
     - Rentang waktu: **24–30 bulan** (mis. `2024-09` sampai `2027-01`) dengan pertumbuhan pemakaian natural, variasi hari kerja vs akhir pekan, serta 1–2 bulan jeda tipis untuk menguji grafik `all_monthly`.
     - **Model frontier yang disertakan:**
       - DeepSeek: `deepseek-pro`, `deepseek-v4.1-flash`, `deepseek-reasoner`
       - GLM & Qwen: `glm-5.2`, `glm-5.3-flash`, `qwen-3-coder`
       - Claude: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-4-6`
       - Gemini: `gemini-4-neon-high`, `gemini-4-hydrogen-medium`, `gemini-3.8-flash`
       - OpenAI: `o4-mini`, `gpt-5.6`
     - **Multi-harness:** `antigravity`, `claude-code`, `opencode`, `deepseek`, `kiro`, `codex`.
     - **Metrik lengkap:** `sessions`, `events`, `cache_hit_ratio` (~82–92%), `hourly_tokens` (24 jam `00–23` realistis), `top_tools` (`run_command`, `edit_file`, `read_file`, `write_file`, `search_web`), `code_churn` (`+additions / -deletions / files`), `by_project` (lokal-only), dan `by_app` (`code`, `brave`, `terminal`, `obsidian`, `figma`).
   - **Tanpa keterangan/badge "demo"** di dalam data maupun UI.
   - **100% terisolasi:** tidak membaca atau menulis ke `~/.gemini`, `~/.claude`, `~/.local/share/opencode`, maupun `~/.kiro`.
2. `.gitignore`
   - Pastikan file seed hasil generate sementara tidak mengotori commit jika tidak diinginkan (atau simpan satu file kecil di `ui/public/` hanya saat dev).

---

## Pengujian

- Jalankan `node scripts/generate-seed.mjs --out /tmp/devday-seed.json` dan verifikasi:
  - Total token `all` > `10_000_000_000` (10B+).
  - Semua model frontier yang diminta muncul di `by_model`.
  - Valid dibaca oleh `devday dashboard --data /tmp/devday-seed.json --no-open`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Generator berjalan instan (`< 500 ms`) tanpa dependency npm tambahan.
- [ ] Output valid terhadap deserialisasi `DashboardPayload` di Rust dan UI React.
- [ ] Tidak ada label/watermark "demo" di UI dan log asli 100% tidak tersentuh.
