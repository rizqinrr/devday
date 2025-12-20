# Task 01 — Model Data Standar & Konfigurasi Lintas OS

**Fase:** 1 (MVP)  
**Prasyarat:** [Task 00](task-00-init-rust-project.md)  
**Target:** Mendefinisikan kontrak data inti (`UsageEvent`, `DailySummary`, `ActivityBucket`, `PublicPayload`) dan pemuat konfigurasi lintas OS (`config.toml` & `pricing.toml`).

---

## File yang Akan Ditambahkan / Diubah

1. `src/model.rs`
   - `HarnessKind` enum: `Antigravity`, `ClaudeCode`, `OpenCode`, `Kiro`, `Custom(String)` + helper `as_str()` & `FromStr`.
   - `TokenCounts` struct:
     - `input: u64` (*non-cached input*)
     - `output: u64`
     - `cache_read: u64`
     - `cache_write: u64`
     - `reasoning: u64`
     - Method `total(&self) -> u64` dan operator penjumlahan (`AddAssign`).
   - `NativeCost` enum / struct:
     - `Usd(f64)` (mis. OpenCode `cost`)
     - `Credits { main: f64, delegated: f64, auxiliary: f64 }` (mis. Kiro `creditSplit`)
   - `UsageEvent` struct (output standar setiap `HarnessAdapter`):
     - `harness: HarnessKind`
     - `timestamp: jiff::Timestamp`
     - `model: String`
     - `tokens: TokenCounts`
     - `native_cost: Option<NativeCost>`
     - `session_id: Option<String>`
     - `request_id: Option<String>` (dipakai untuk deduplikasi)
     - `source_file: Option<String>` (hanya internal/debug, tidak pernah masuk `PublicPayload`)
   - `CostMode` enum: `Auto`, `Calculate`, `Display`.
   - `DailySummary`, `HarnessSummary`, `ModelSummary`, `ActivityBucket`, dan `PublicPayload` (Zero-PII contract).
2. `src/config.rs`
   - Resolver path lintas OS menggunakan `directories::ProjectDirs` / `BaseDirs`:
     - Config dir: Linux `~/.config/devday/`, Windows `%APPDATA%\devday\`, macOS `~/Library/Application Support/devday/`.
     - Data dir: Linux `~/.local/share/devday/`, Windows `%LOCALAPPDATA%\devday\`, macOS `~/Library/Application Support/devday/`.
     - Cache dir: Linux `~/.cache/devday/`, Windows `%LOCALAPPDATA%\devday\cache\`, macOS `~/Library/Caches/devday/`.
     - Reflections dir: `~/.devday/reflections/`.
   - Struct `AppConfig` (dimuat dari `config.toml`, semua field opsional dengan default aman):
     - `default_cost_mode: CostMode`
     - `timezone: Option<String>` (default timezone OS via `jiff::tz::TimeZone::system()`)
     - `obsidian_daily_dir: Option<PathBuf>`
     - `custom_log_paths: HashMap<String, PathBuf>` (override lokasi log harness bila non-standar)
     - `watcher: WatcherConfig` (`poll_interval_secs = 5`, `pulsetime_secs = 15`, `flush_interval_secs = 300`, `idle_threshold_secs = 300`)
   - Struct `UserPricingConfig` (dimuat dari `pricing.toml` jika file ada; jika tidak ada, tidak error).

---

## Pengujian (Unit Tests)

- Serialisasi/deserialisasi `AppConfig` dari TOML parsial (hanya sebagian field diisi).
- Verifikasi `TokenCounts::total()` dan `AddAssign`.
- Verifikasi resolver path tidak panic saat file config belum ada (mode *read-only*, tidak membuat file baru saat sekadar menjalankan `devday`).

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Semua struct inti mendukung `Serialize` dan `Deserialize`.
- [ ] Menjalankan loader config tanpa file `config.toml` / `pricing.toml` tidak menulis apa pun ke disk.
- [ ] Semua unit test lulus via `cargo test`.
