# Task 05 — Deduplikasi, Agregasi Lintas Waktu & Tampilan CLI Anti-AI-Slop

**Fase:** 1 (MVP)  
**Prasyarat:** [Task 02](task-02-pricing-engine.md), [Task 04](task-04-adapters-v1.md)  
**Target:** Menyelesaikan seluruh jalur MVP Fase 1 sehingga `devday` (`today`, `month`, `year`, `wrapped`, `all`) menampilkan data akurat dalam `< 500 ms` di Linux & Windows.

---

## File yang Akan Ditambahkan / Diubah

1. `src/aggregate/mod.rs`
   - **Deduplikasi Event (`deduplicate_events`):**
     - Memakai `FxHashSet` atas kunci `(harness, request_id)` bila `request_id` tersedia, atau fallback hash `(harness, timestamp_ms, model, token_counts)` untuk mencegah *double counting* dari *session fork* / *replay*.
   - **Filter Rentang Waktu & Timezone (`jiff`):**
     - Resolver `TimeRange` untuk `today`, `--date YYYY-MM-DD`, `month [YYYY-MM]`, `year [YYYY]`, `wrapped [YYYY]`, dan `all` menggunakan timezone lokal OS atau override `--tz`.
   - **Mesin Agregasi:**
     - Agregasi total per hari (`BTreeMap<Date, DailySummary>`), per harness, dan per model (`--by-model`).
     - Metrik khusus `wrapped [YYYY]`: total token 1 tahun, estimasi USD & native credit, harness favorit, model tersering, hari tersibuk, *longest streak* (hari berturut-turut aktif), dan *peak hour* (jam 00–23 tersibuk).
2. `src/render/cli.rs`
   - Renderer terminal bergaya **utilitarian / editorial (Anti-AI-Slop)**:
     - Tanpa emoji generik, tanpa border dekoratif berlebihan, tanpa teks motivasi klise.
     - Angka rata kanan (*tabular alignment*), format kompak (`1.24M`, `452.1K`, `$1.42`, `12.50 cr`).
     - Memisahkan kolom/label **Native Cost/Credit** dan **Estimated USD** secara jujur.
     - Mini bar tren harian ASCII/Unicode sederhana untuk `month` dan rekap kartu teks bersih untuk `wrapped`.
   - Mode `--json`: mencetak JSON terstruktur langsung ke `stdout` untuk *piping* (`jq`, skrip lain).
3. `src/main.rs`
   - Menyambungkan `clap` → `AppConfig` → `PricingEngine` → `AdapterRegistry` → `aggregate` → `render::cli`.

---

## Pengujian (Unit & Integration Tests)

- Test deduplikasi event identik & berbeda session.
- Test batas pergantian hari pada timezone `UTC+7` (WIB) agar event jam `00:15 WIB` masuk ke hari yang benar, bukan hari sebelumnya (UTC).
- Test kalkulasi *longest streak* dan *peak hour* untuk `wrapped`.
- Test output `--json` valid JSON dan sesuai schema.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday`, `devday today`, `devday month`, `devday year`, `devday wrapped`, `devday all` berjalan mulus.
- [ ] Flag `--harness`, `--cost-mode`, `--by-model`, `--json`, `--tz` berfungsi konsisten.
- [ ] Eksekusi pada log lokal selesai dalam `< 500 ms` tanpa menulis file apa pun ke disk.
