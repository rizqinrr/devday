# Task 06 — Local Static HTML Dashboard & 1-Year Wrapped

**Fase:** 2  
**Prasyarat:** [Task 05](task-05-aggregation-dedup-and-cli-views.md)  
**Target:** Membangun generator `devday dashboard` dan `devday wrapped [YYYY] --html` yang menghasilkan **1 file HTML statis mandiri** (100% offline, desain Anti-AI-Slop).

---

## File yang Akan Ditambahkan / Diubah

1. `src/dashboard/mod.rs`
   - Fungsi `generate_dashboard_html(data: &DashboardPayload) -> String`:
     - Menyisipkan payload JSON ter-escape aman (`</script>` escaping) ke dalam template HTML tunggal via `include_str!`.
     - Menyimpan hasil ke `~/.cache/devday/dashboard.html` (atau path `--output <path>`).
     - Membuka browser default secara lintas OS (`xdg-open` di Linux, `cmd /C start` di Windows, `open` di macOS) kecuali flag `--no-open` diberikan.
   - Fungsi `generate_wrapped_html(data: &WrappedSummary) -> String`:
     - Menghasilkan file `~/.cache/devday/wrapped-YYYY.html` berisi kartu ringkasan 1 tahun yang siap di-screenshot atau dibagikan.
2. `src/dashboard/templates/dashboard.html`
   - Single-file HTML + CSS + vanilla JS ringan (tanpa CDN, tanpa framework eksternal, bekerja 100% offline):
     - **Standar Anti-AI-Slop:** palet netral/monokrom (light/dark otomatis mengikuti `prefers-color-scheme`) + 1 warna aksen fungsional; tipografi sans-serif bersih + monospace `font-variant-numeric: tabular-nums` untuk semua angka; nol glassmorphism, nol gradasi neon, nol copywriting pemasaran.
     - Switcher rentang waktu: `Today`, `Month`, `Year`, `All`.
     - Komponen visual berbasis SVG murni:
       - Kartu KPI ringkas (Total Tokens, Input/Output/Cache/Reasoning, Native Cost/Credit, Estimated USD).
       - Contribution heatmap harian (365 hari).
       - Bar chart trafik harian & breakdown proporsi per harness dan per model.
       - Slot tabel durasi aplikasi harian (siap otomatis terisi pada Fase 3).
3. `src/dashboard/templates/wrapped.html`
   - Tata letak kartu editorial 1 halaman (*screenshot-friendly*) berisi: total token 1 tahun, biaya/credit, harness favorit, top model, hari tersibuk, *longest streak*, *peak hour*, dan top 5 aplikasi (saat Fase 3 aktif).

---

## Pengujian

- Unit test memastikan payload JSON dengan karakter khusus (`<`, `>`, `</script>`) ter-escape dengan aman (anti-XSS).
- Unit test memastikan HTML hasil generate tidak memuat referensi eksternal (`http://`, `https://` ke CDN).
- Verifikasi manual di browser: terbuka instan dalam mode offline, angka rata rapi, responsif di desktop & mobile.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday dashboard` menghasilkan 1 file HTML mandiri dan langsung terbuka di browser.
- [ ] `devday wrapped 2027 --html` menghasilkan kartu rekap 1 tahun bersih siap screenshot.
- [ ] Nol request jaringan keluar saat HTML dibuka di browser.
