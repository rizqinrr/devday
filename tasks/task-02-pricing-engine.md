# Task 02 — Pricing Engine, Embedded Snapshot & Cost Modes

**Fase:** 1 (MVP)  
**Prasyarat:** [Task 01](task-01-core-model-config.md)  
**Target:** Membangun mesin kalkulasi biaya/credit yang 100% bekerja offline dengan embedded pricing snapshot (pola `ccusage`), dukungan tarif cache & long-context, serta override `pricing.toml`.

---

## File yang Akan Ditambahkan / Diubah

1. `src/pricing/default_prices.json`
   - Snapshot tarif model AI populer (USD per 1 juta token) yang di-embed ke binary lewat `include_str!("default_prices.json")`:
     - Model Anthropic (Claude 3.5/3.7/4 Sonnet, Opus, Haiku)
     - Model Google Gemini (2.5 Pro/Flash, 3.x series)
     - Model OpenAI (GPT-4o, GPT-4.1, o3, o4-mini, Codex series)
     - Model DeepSeek / Qwen / Kimi populer di OpenCode
   - Field per model:
     - `input_per_m: f64`
     - `output_per_m: f64`
     - `cache_read_per_m: Option<f64>` (fallback ke `input_per_m` jika tidak diset)
     - `cache_write_per_m: Option<f64>` (fallback ke `input_per_m` jika tidak diset)
     - `long_context_threshold: Option<u64>` (mis. `200_000` atau `272_000`)
     - `long_context_input_per_m: Option<f64>`
     - `long_context_output_per_m: Option<f64>`
     - `multiplier: Option<f64>` (untuk varian `fast` / `turbo`)
2. `src/pricing/mod.rs`
   - `PricingEngine` memakai `rustc_hash::FxHashMap<String, ModelPrice>` untuk lookup cepat.
   - Normalisasi nama model saat lookup:
     - Hapus prefix provider (`anthropic/claude-...` → `claude-...`, `models/gemini-...` → `gemini-...`).
     - Fallback prefix match (mis. `claude-sonnet-4-20250514` cocok ke `claude-sonnet-4` bila exact match belum terdaftar).
   - Merge override dari `~/.config/devday/pricing.toml` di atas `default_prices.json`.
   - Struct hasil kalkulasi `EvaluatedCost`:
     - `native_usd: Option<f64>`
     - `native_credits: Option<f64>`
     - `estimated_usd: Option<f64>`
     - `effective_usd: Option<f64>` (mengikuti `--cost-mode`: `Auto`, `Calculate`, `Display`)
     - `source: CostSource` (`Native`, `Estimated`, `Unavailable`)
   - Fungsi `calculate_event_cost(&self, event: &UsageEvent, mode: CostMode) -> EvaluatedCost`.

---

## Pengujian (Unit Tests)

- Kalkulasi biaya standar `input + output + cache_read + cache_write`.
- Kalkulasi *long-context tier* ketika input melewati threshold (`> 200k` token).
- Perilaku 3 mode `--cost-mode`:
  - `Auto`: pakai `native_cost` jika ada, fallback ke estimasi jika `None`.
  - `Calculate`: abaikan `native_cost`, hitung ulang dari token.
  - `Display`: hanya tampilkan `native_cost`, kosongkan jika tidak ada.
- Override tarif model via `pricing.toml` mengalahkan `default_prices.json`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Binary tetap 100% offline tanpa HTTP request untuk mendapatkan harga model.
- [ ] Label `Native` vs `Estimated` selalu terpisah jelas dalam `EvaluatedCost`.
- [ ] Semua unit test pricing lulus via `cargo test`.
