# Task 21 — Dashboard Multi-Range Payload (`Month`, `Year`, `All Monthly`) & `--data` Loader

**Fase:** Dashboard v2 (shadcn/ui + Recharts)  
**Prasyarat:** Task 14  
**Target:** Memperkaya kontrak data `DashboardPayload` di Rust agar UI baru memiliki data lengkap untuk pemilih bulan (tahun berjalan), pemilih tahun (semua tahun), seri bulanan kronologis `All` dari bulan pertama sampai sekarang, serta dukungan flag `--data <path.json>` untuk memuat snapshot/seed JSON terisolasi.

---

## File yang Akan Ditambahkan / Diubah

1. `src/model.rs`
   - Tambahkan struct `MonthlyPoint`:
     - `month: String` (`YYYY-MM`)
     - `tokens: u64`
     - `by_harness: BTreeMap<String, u64>`
     - `estimated_usd: f64`
     - `native_credits: f64`
2. `src/dashboard/mod.rs`
   - Perluas `DashboardPayload`:
     - `current_year: i16`
     - `today: UsageReport`
     - `by_month_current_year: BTreeMap<String, UsageReport>` — berisi seluruh bulan `YYYY-01` sampai bulan berjalan di `current_year` yang memiliki aktivitas (plus bulan berjalan).
     - `by_year: BTreeMap<i16, UsageReport>` — berisi seluruh tahun yang muncul di log + `current_year`.
     - `all: UsageReport`
     - `all_monthly: Vec<MonthlyPoint>` — deret bulanan **kronologis utuh** dari bulan pertama pemakaian (`min_ym`) sampai bulan saat ini (`current_ym`), mengisi bulan jeda dengan `0` agar grafik garis/bar tidak melompat.
     - `wrapped_by_year: BTreeMap<i16, WrappedSummary>`
3. `src/service.rs`
   - Bangun `by_month_current_year`, `by_year`, dan `all_monthly` dalam `DevdayService::dashboard_payload(...)` dari satu kali scan paralel (`load_events` hanya dipanggil sekali!).
4. `src/cli.rs` & `src/main.rs`
   - Tambahkan opsi `devday dashboard --data <path.json>`:
     - Jika `--data` diberikan, baca `DashboardPayload` dari file JSON tersebut (tanpa menyentuh log asli user) dan render langsung ke output dashboard.

---

## Pengujian (Unit Tests)

- Test `all_monthly` mengisi bulan kosong di antara `2025-11` dan `2026-02` (`2025-11`, `2025-12`, `2026-01`, `2026-02`).
- Test `by_month_current_year` **hanya** memuat bulan dari `current_year` (tidak mencampur bulan tahun lalu).
- Test `by_year` memuat semua tahun unik dari data.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `DashboardPayload` memiliki `by_month_current_year`, `by_year`, `all_monthly`, dan `wrapped_by_year`.
- [ ] `devday dashboard --data <seed.json>` berjalan tanpa membaca atau mengubah log asli.
- [ ] `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, dan `cargo test --locked` lulus 100%.
