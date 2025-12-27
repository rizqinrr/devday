# Task 24 — Implementasi View `Today`, `Month`, `Year`, `All` (Line/Bar Charts) & `Wrapped Studio`

**Fase:** Dashboard v2 (shadcn/ui + Recharts)  
**Prasyarat:** [Task 23](task-23-shadcn-recharts-ui-scaffold.md)  
**Target:** Mengimplementasikan seluruh chart interaktif Recharts, pemilih bulan/tahun, grafik bulanan sepanjang waktu, dan studio `Wrapped` di `ui/`, lalu menghubungkannya ke perintah `devday dashboard`.

---

## File yang Akan Ditambahkan / Diubah

1. `ui/src/charts/UsageTrendChart.tsx` (Recharts `ResponsiveContainer`)
   - Mendukung toggle **Line / Area Chart** dan **Stacked Bar Chart**.
   - Tooltip interaktif bersih (`tabular-nums`, format `B`/`M`/`K`) + **filter klik legend per harness**.
   - Digunakan ulang di 3 konteks:
     - **Tab `Month`:** sumbu X harian (`01`–`31`).
     - **Tab `Year`:** sumbu X bulanan (`Jan`–`Dec`).
     - **Tab `All`:** sumbu X **bulanan kronologis dari bulan pertama pemakaian sampai saat ini** (`YYYY-MM`, default **Area/Line Chart** dengan opsi switch ke Stacked Bar).
2. `ui/src/charts/HourlyChart.tsx`
   - Bar/Area chart **24 jam penuh (`00`–`23`)** menyorot jam puncak (*peak hour*).
3. `ui/src/charts/TokenMixBar.tsx`
   - Bar proporsi `input`, `cache_read`, `cache_write`, `output`, `reasoning` + badge **Cache Hit %**.
4. `ui/src/charts/CalendarHeatmap.tsx`
   - Heatmap kalender **7×53** (ala GitHub) untuk tab `Year` dan `All`.
5. `ui/src/views/AnalyticsView.tsx`
   - Menangani tab **`Today`**, **`Month`** (dropdown pilih bulan **khusus tahun berjalan**), **`Year`** (dropdown pilih tahun dari semua tahun di data), dan **`All`**.
   - Menampilkan KPI Strip, `UsageTrendChart`, `TokenMixBar`, `HourlyChart`, `CalendarHeatmap`, dan `DataTables` (Harness `sessions`+`events`, Top Models, Top Tools, Projects lokal-only, Code Churn, Focused Apps).
6. `ui/src/views/WrappedView.tsx`
   - Dropdown pilih tahun (`wrapped_by_year`).
   - Toggle rasio kartu: **Mobile Story (`9:16`)**, **Square (`1:1`)**, **Desktop (`16:9`)**.
   - Tombol **Download SVG** & **Download PNG** langsung di browser (100% offline).
7. `src/dashboard/mod.rs`
   - Sambungkan output build `ui/dist/` ke `devday dashboard` (tetap silence browser `Stdio::null()` dan XSS JSON escaping).

---

## Pengujian & Verifikasi

- Uji tampilan dengan data asli lokal (`devday dashboard`) DAN dengan data seed `10B+` (`devday dashboard --data /tmp/devday-seed.json`).
- Verifikasi di viewport desktop & mobile:
  - Tab `Month` hanya menampilkan bulan di tahun berjalan.
  - Tab `Year` bisa berpindah antar tahun (`2024`, `2025`, `2026`, `2027`).
  - Tab `All` menampilkan grafik garis/bar bulanan dari awal pemakaian sampai saat ini.
  - Tab `Wrapped` dapat ganti tahun, ganti rasio `9:16` / `1:1` / `16:9`, dan export SVG/PNG.
- `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --locked`, dan `npm run build` di `ui/` semuanya hijau.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Seluruh 5 tab (`Today`, `Month`, `Year`, `All`, `Wrapped`) berjalan mulus dan responsif.
- [ ] Chart garis & bar Recharts bekerja 100% offline tanpa CDN.
- [ ] Tidak ada warning `clippy`, error TypeScript, maupun temuan desain (`>= 11px`, non-cream, no AI slop).
