# PRD — `devday`

**Versi Dokumen:** 1.1  
**Tanggal:** 2027-01-01  
**Status:** Disepakati & Diperkuat Referensi Teknis (`ccusage`, `rmcp`, `ActivityWatch`)  
**Bahasa Implementasi:** Rust (Cross-Platform: Linux, Windows, macOS)  
**Lisensi:** **PolyForm Noncommercial 1.0.0** *(Source-available: gratis dipakai, di-fork, dikembangkan, dan dikontribusikan komunitas; dilarang keras dijual atau dikomersialkan)*

---

## 1. Ringkasan & Visi Produk

**`devday`** adalah aplikasi CLI lintas-platform berbasis **Rust** yang berfungsi sebagai **riwayat harian otomatis (*read-only developer timeline*)** untuk developer modern yang bekerja bersama berbagai *AI coding harness*.

Berbeda dari aplikasi *to-do* atau *task manager* yang menuntut input manual, `devday` bekerja secara pasif dan objektif untuk menjawab pertanyaan:
1. **Hari ini / bulan ini / tahun ini / selamanya**, habis berapa **token** dan **credit/estimasi biaya** di tiap AI harness dan model?
2. **Aplikasi apa saja** yang dibuka hari ini dan masing-masing berapa menit/jam?
3. *(Opsional)* **Catatan refleksi singkat** di penghujung hari (23:00 WIB) yang bisa dibuat mandiri atau dibantu harness lewat **MCP** dengan mekanisme *draft & konfirmasi*.
4. **Visualisasi & Berbagi Statistik:** Dashboard HTML statis lokal yang bersih (**anti-AI-slop**), rekap **1-Year Wrapped**, serta jalur opsional *privacy-first* untuk menampilkan dan membagikan statistik agregat ke web publik tanpa pernah membocorkan data pribadi user.

---

## 2. Prinsip Desain Utama

1. **Cepat & Super Ringan (Single Binary Rust):** Eksekusi hitungan milidetik, konsumsi RAM minim, tanpa runtime berat, tersedia sebagai *prebuilt binary* untuk Linux, Windows (`.exe`), dan macOS.
2. **Read-Only First & Ramah SSD:**
   - Log AI harness dibaca secara **live scan read-only** langsung dari lokasi aslinya (tidak menyalin ulang seluruh riwayat percakapan ke database baru).
   - Khusus pelacak durasi aplikasi (`devday watch`), sampel ditahan di RAM dan hanya di-*flush* ke SQLite lokal secara periodik (default tiap **5 menit**, saat ganti hari, atau saat keluar) agar *SSD write* sangat minimal (hitungan KB/hari).
3. **Offline-First & Zero-PII Privacy:**
   - Default **100% lokal / offline**.
   - Saat user secara sadar membagikan data ke web publik, **hanya angka agregat** yang keluar dari perangkat. Pemilik/operator web secara desain **tidak pernah tahu** isi prompt, nama proyek, path folder, judul tab/jendela, maupun catatan refleksi user.
4. **Anti-AI-Slop UI:**
   - Seluruh tampilan (CLI, Static HTML Dashboard, 1-Year Wrapped, dan Web Publik) mengikuti desain utilitarian/editorial yang jujur, kontras tinggi, padat data, dan cepat dibaca.
   - **Dilarang keras:** gradasi neon ungu/sian klise, kartu *glassmorphism* mengkilap, emoji kilau/roket generik, maupun copywriting berlebihan ala AI (*"Supercharge your productivity"*, *"AI-powered insights"*, dsb.).
5. **Terbuka untuk Kontributor (Non-Komersial):**
   - Menggunakan arsitektur adapter modular (`HarnessAdapter` & `ActivityDriver`) sehingga komunitas bisa dengan mudah menambah dukungan AI harness atau OS baru.
   - Menggunakan lisensi **PolyForm Noncommercial 1.0.0** (bukan MIT) agar proyek bebas dipakai dan dikembangkan bersama, tetapi tidak boleh diperjualbelikan.

---

## 3. Cakupan Fitur & Spesifikasi Fungsional

### 3.1. Pelacakan Token & Credit Multi-Harness

#### Adapter Bawaan v1 (Berdasarkan Skema Log Riil Terverifikasi)

| Harness | Lokasi Log Default (Abstrak Lintas OS) | Data yang Diekstrak |
|---|---|---|
| **Antigravity** | `~/.gemini/antigravity/brain/*/.system_generated/logs/transcript_full.jsonl` | `input_tokens`, `output_tokens`, `cache_read_tokens`, `model`, `created_at` |
| **Claude Code** | `~/.claude/projects/*/*.jsonl` | `message.usage` (`input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `thinking_tokens`), `model`, `cwd`, `timestamp` |
| **OpenCode** | Linux: `~/.local/share/opencode/opencode.db`<br>Windows: `%LOCALAPPDATA%\opencode\opencode.db`<br>macOS: `~/Library/Application Support/opencode/opencode.db` | Tabel `session_v2` & `session_message`: `tokens_input`, `tokens_output`, `tokens_reasoning`, `tokens_cache_read`, `tokens_cache_write`, `cost`, `model`, `directory`, `time_created` |
| **Kiro** | `~/.kiro/sessions/**/messages.jsonl` | `payload.type == "usage_summary"`, `session_metadata.creditSplit` (`main`, `delegated`, `auxiliary`), `timestamp` |

#### Ekstensibilitas Komunitas & Pipeline Parsing
- Setiap harness diimplementasikan melalui Rust trait `HarnessAdapter` dengan kontrak output standar (`UsageEvent`).
- **Parallel Live Scan & Deduplikasi (Pola `ccusage`):**
  - File log dipindai secara paralel lintas core menggunakan `std::thread::scope` dengan pembagian beban berdasarkan ukuran file (*size-chunked parallel loading*) tanpa membutuhkan runtime async berat di jalur CLI utama.
  - **Deduplikasi & Delta Token:** Setiap event dinormalisasi dan dideduplikasi memakai hash `(timestamp, model, token_counts)` atau `request_id` untuk mencegah perhitungan ganda akibat *session fork* / *replayed parent history*. Untuk adapter dengan log kumulatif (seperti Codex CLI), parser menghitung selisih (`delta`) dari total sebelumnya.
- Target adapter lanjutan (Fase 3 / Kontribusi Komunitas): **Codex CLI**, **Cursor**, **Gemini CLI**, **Windsurf**, **Cline / Roo Code**, **Aider**.

#### Metrik & Konfigurasi Tarif (`pricing.toml`)
- **Token Nyata:** `input` (*non-cached*), `output`, `cache_read`, `cache_write` (*cache creation*), `reasoning/thinking`, dan `total`.
- **Embedded Default Pricing + Override Lokal:**
  - Tabel tarif model populer (disinkronkan dari skema tarif terbuka seperti LiteLLM / `models.dev`) di-**embed saat compile-time** ke dalam binary agar `devday` akurat dan 100% offline sejak hari pertama.
  - Mendukung harga terpisah untuk `cache_write`, `cache_read`, *tiered long-context pricing* (mis. permintaan `> 200k` token), dan multiplier varian model (`fast`/`turbo`).
  - User dapat menambah atau menimpa tarif model kapan saja lewat file lokal `~/.config/devday/pricing.toml` (Windows: `%APPDATA%\devday\pricing.toml`) tanpa perlu *re-compile*.
- **Credit & Estimasi Biaya (`--cost-mode`):**
  - `auto` *(Default)*: memakai angka **asli** bila dicatat langsung oleh harness (misal `creditSplit` di Kiro, `cost` di OpenCode), lalu otomatis *fallback* ke estimasi tarif lokal bila tidak tersedia.
  - `calculate`: mengabaikan biaya bawaan log dan menghitung ulang estimasi USD dari jumlah token memakai tabel tarif lokal.
  - `display`: hanya menampilkan credit/biaya asli yang tercatat langsung di log harness.

#### Rentang Waktu yang Didukung
- **Harian (`today` / tanggal spesifik `--date YYYY-MM-DD`)**
- **Bulanan (`month` / `--month YYYY-MM`)**
- **Tahunan / 1-Year Wrapped (`year [YYYY]` & `wrapped [YYYY]`)**
- **Selamanya (`all`)**

---

### 3.2. Antarmuka CLI (`devday`)

```text
devday                         # Default: ringkasan hari ini (token, credit/cost, durasi aplikasi)
devday today                   # Ringkasan hari ini
devday month [YYYY-MM]         # Ringkasan bulanan + tren harian
devday year [YYYY]             # Ringkasan 1 tahun penuh
devday wrapped [YYYY]          # Rekap gaya "1-Year Wrapped" (CLI + opsi generate HTML kartu)
devday all                     # Total sepanjang waktu sejak log pertama
devday dashboard               # Generate single-file static HTML dashboard & buka di browser
devday watch                   # Jalankan watcher aktivitas aplikasi ringan (hemat SSD)
devday mcp                     # Jalankan MCP server (stdio) untuk integrasi AI harness
devday reflect                 # Tulis/lihat refleksi harian di terminal (opsional)
devday export --public         # Ekspor devday-public.json (agregat anonim siap drag-and-drop)
devday sync                    # Kirim data agregat ke web publik (preview + konfirmasi [y/N])
```

**Flag Umum:**
- `--harness <nama>` — filter satu harness tertentu (`antigravity`, `claude-code`, `opencode`, `kiro`)
- `--cost-mode <mode>` — mode kalkulasi biaya: `auto` (default), `calculate`, atau `display`
- `--by-model` — rincian berdasarkan model AI
- `--by-app` — rincian durasi per aplikasi (Fase 3)
- `--json` — output JSON terstruktur untuk *piping* atau integrasi skrip lain
- `--tz <offset>` — zona waktu lokal (default mengikuti zona waktu OS, misal `WIB / UTC+7`)

---

### 3.3. Local Static HTML Dashboard & 1-Year Wrapped

- **`devday dashboard`:** Men-generate **1 file HTML statis mandiri** (`~/.cache/devday/dashboard.html` atau path pilihan user) di mana seluruh CSS, JS ringan, dan data JSON hasil scan sudah tertanam langsung.
  - Tidak memerlukan server background 24/7.
  - Langsung terbuka di browser dan bekerja 100% offline.
  - Menampilkan: ringkasan token & credit (`today`, `month`, `year`, `all`), grafik trafik/aktivitas harian (*heatmap* & bar chart), proporsi per harness & model, serta durasi aplikasi harian (Fase 3).
- **`devday wrapped [YYYY]`:** Mode rekap 1 tahun penuh (di terminal maupun HTML statis):
  - Total token 1 tahun (input/output/cache/reasoning) & estimasi credit/cost.
  - Total jam coding & top 5 aplikasi terlama.
  - Harness favorit, model AI paling sering dipakai, hari paling sibuk, *longest streak*, dan jam kerja puncak (*peak hour*).
  - Tampilan kartu ringkasan bersih yang siap di-screenshot atau dibagikan.
- **Standar Visual Anti-AI-Slop:**
  - Palet warna netral/monokrom dengan 1 warna aksen fungsional untuk grafik data.
  - Tipografi jelas (sans-serif bersih + monospace untuk seluruh angka tabular `font-variant-numeric: tabular-nums`).
  - Nol elemen dekoratif yang tidak menyampaikan data; nol bahasa pemasaran AI.

---

### 3.4. Integrasi MCP & Refleksi Harian Opsional (23:00 WIB)

Karena MCP (*Model Context Protocol*) secara teknis bersifat pasif (client/harness yang memanggil tool ke server), alur refleksi harian dirancang secara **hybrid**:

1. **MCP Server (`devday mcp`):**
   - Dibangun memakai SDK resmi Rust **`rmcp`** (`default-features = false, features = ["base64", "macros", "server", "transport-io"]`) dengan macro `#[tool_router(server_handler)]`, `#[tool]`, dan `schemars::JsonSchema`.
   - Berjalan melalui transport `stdio` (`rmcp::transport::io::stdio()` / `stdio_pipes` di Linux), bisa didaftarkan di Antigravity, Claude Code, OpenCode, Kiro, atau client MCP lain.
   - **Aturan Transport Ketat:** seluruh log diagnostik dan peringatan saat mode `devday mcp` wajib ditulis ke `stderr` agar tidak pernah merusak frame JSON-RPC di `stdout`.
   - Tool yang disediakan:
     - `get_daily_summary(date)` — mengembalikan ringkasan token, credit/cost per harness, daftar aplikasi & durasi menit hari itu.
     - `get_usage_stats(range)` — mengambil statistik `today`, `month`, `year`, atau `all`.
     - `save_daily_reflection(date, content)` — menyimpan teks refleksi harian yang sudah disetujui user.
2. **Aturan Ketat Refleksi Harian:**
   - **100% Opsional:** Jika user melewati atau tidak menulis refleksi, riwayat *read-only* token dan aplikasi tetap tersimpan otomatis.
   - **Draft & Konfirmasi:** Ketika diminta melalui harness, harness membaca `get_daily_summary`, menyusun draf singkat berdasarkan aktivitas riil hari itu, dan **wajib meminta konfirmasi/persetujuan user** sebelum memanggil `save_daily_reflection`. Harness tidak boleh diam-diam menulis opini sendiri tanpa persetujuan.
3. **Lokasi Penyimpanan Refleksi:**
   - Default lokal: `~/.devday/reflections/YYYY-MM-DD.md`
   - **Opsional Mirror ke Obsidian:** User dapat mengisi `obsidian_daily_dir` di `config.toml` agar refleksi yang disetujui otomatis ditambahkan (*append*) ke catatan harian Obsidian (`YYYY-MM-DD.md`) tanpa memengaruhi user lain yang tidak memakai Obsidian.
4. **Pengingat Terjadwal 23:00 WIB:**
   - Linux: unit `systemd --user` timer pada `23:00` yang memicu notifikasi desktop (`notify-send`).
   - Windows: Task Scheduler lokal pada `23:00` dengan toast notification.
   - macOS: `launchd` user agent pada `23:00`.
   - Notifikasi hanya mengingatkan (*"Rekap devday hari ini siap — buka harness atau jalankan `devday reflect`"*), tanpa memaksa.

---

### 3.5. Cross-Platform App Activity Watcher (`devday watch`)

- **Tujuan:** Mencatat aplikasi apa yang aktif dan berapa menit pemakaiannya per hari (misal `VS Code / Antigravity: 210m`, `Brave: 75m`, `Terminal: 60m`) secara ringan dan lintas OS.
- **Driver Modular (`ActivityDriver` & `IdleDetector`):**
  - Mengadopsi pemisahan peran ala **ActivityWatch** (`window watcher` vs `AFK/idle watcher`) serta referensi Rust Wayland dari **`awatcher`**:
  - **Windows:** Native Win32 API (`GetForegroundWindow`, `GetWindowThreadProcessId`, `GetLastInputInfo` untuk *idle*).
  - **Linux (Wayland & X11):** Dukungan multi-compositor terinspirasi `awatcher` — GNOME Wayland D-Bus + freedesktop/GNOME `IdleMonitor`, Hyprland/Sway IPC, serta fallback **X11** (`_NET_ACTIVE_WINDOW` / `WM_CLASS` + XScreenSaver idle).
  - **macOS:** CoreGraphics / NSWorkspace frontmost application + `CGEventSourceSecondsSinceLastEventType`.
  - **Integrasi Opsional ActivityWatch:** Membaca bucket aktivitas langsung dari REST API lokal ActivityWatch (`http://127.0.0.1:5600/api/0/buckets/`) atau membaca file SQLite `aw-server-rust` dalam mode *read-only* bila user sudah memasangnya.
- **Hemat SSD (Heartbeat Merging) & Privasi:**
  - Polling ringan di memori (tiap 5 detik) + deteksi *idle* > 5 menit agar waktu AFK tidak terhitung.
  - **Heartbeat Merging (`pulsetime` ala `aw-server-rust`):** Jika sampel baru masih berasal dari aplikasi yang sama dalam jendela `pulsetime` (default 15 detik), durasi event terakhir di RAM langsung diperpanjang tanpa membuat record baru.
  - Agregasi ditahan di RAM dan hanya di-*flush* ke SQLite lokal (`~/.local/share/devday/activity.db`) setiap **5 menit**, saat ganti tanggal, atau saat *graceful shutdown* (`SIGINT`/`SIGTERM`).
  - Default hanya menyimpan **nama aplikasi/kategori** (misal `brave`, `code`, `gnome-terminal`), **bukan** judul tab browser atau nama file sensitif.

---

### 3.6. Public Web Dashboard & Shareable Stats (Fase 4)

#### Kontrak Privasi Zero-PII (Ketat & Dapat Diaudit)

| BOLEH Dikirim (Hanya Opt-In) | DILARANG KERAS Keluar dari Laptop |
|---|---|
| Tanggal (`YYYY-MM-DD`) | Isi prompt, respons AI, atau potongan kode |
| Nama harness (`antigravity`, `claude-code`, dll.) | Path folder, nama repositori, atau nama project |
| Nama/famili model AI | Judul jendela (*window title*) atau URL/tab browser |
| Total angka token (`in`, `out`, `cache`, `reasoning`) | Catatan refleksi harian / isi file Obsidian |
| Total credit & estimasi biaya USD | Email wajib, alamat IP tersimpan, atau kredensial lokal |
| Total menit per nama/kategori aplikasi umum | Identifier mesin/hardware unik |
| Display name & `@handle` pilihan user sendiri | — |

#### Dua Jalur Kirim Data ke Web Publik
1. **Drag-and-Drop Snapshot (Tanpa Akun):**
   - User menjalankan `devday export --public` untuk membuat file `devday-public.json`.
   - User bebas membuka & menginspeksi isi file JSON tersebut terlebih dahulu.
   - User cukup **drag-and-drop** file ke halaman web publik untuk langsung melihat grafik statistik & mengunduh/membagikan kartu *devday* / *1-Year Wrapped*.
2. **Confirmed CLI Sync (`devday sync`):**
   - Untuk user yang menginginkan profil publik permanen (`web/@handle`) dan badge README GitHub.
   - Autentikasi anonim berbasis `@handle` + *random sync key* lokal (tanpa wajib email/identitas asli).
   - Setiap kali `devday sync` dijalankan, CLI **wajib menampilkan ringkasan payload** (rentang tanggal, total token, total menit) dan meminta **konfirmasi `[y/N]`** sebelum mengunggah.

---

## 4. Arsitektur Teknis, Stack Crate Rust & Struktur Proyek

### Stack Crate Rust Utama (Rekomendasi Terverifikasi)

| Area | Crate / Pendekatan | Alasan Teknis |
|---|---|---|
| **CLI & Routing** | `clap` (derive) | Parsing subcommand & flag cepat, auto-help, dan completion lintas OS |
| **Serialisasi & Config** | `serde`, `serde_json`, `toml`, `directories` | Parsing JSONL cepat, config lintas OS (`~/.config`, `%APPDATA%`, `~/Library`) |
| **Waktu & Timezone** | `jiff` | Penanganan timezone/kalender akurat sekaligus menghindari dependency `chrono` (mis. `RUSTSEC-2026-0543` pada default feature `rmcp`) |
| **SQLite Lokal** | `rusqlite` (`bundled`) | Zero external DLL/so; mode `SQLITE_OPEN_READ_ONLY` untuk OpenCode/ActivityWatch dan batch flush untuk `activity.db` |
| **Performa Scan & Pricing** | `std::thread::scope` + `rustc-hash` (`FxHashMap`) | Parallel file scanning & lookup tarif model super cepat tanpa overhead runtime async di perintah CLI harian |
| **MCP Server (`devday mcp`)** | `rmcp` (`default-features = false`, `base64`, `macros`, `server`, `transport-io`) + `schemars` + `tokio` | SDK resmi MCP Rust; runtime `tokio` hanya diinisialisasi pada subcommand `mcp` / `sync` |
| **App Watcher (`devday watch`)** | `windows-sys` (Win32), `zbus` + X11 (Linux), `objc2` / CoreGraphics (macOS) | Native per OS, ringan (`< 15 MB` RAM), tanpa runtime Python |

### Struktur Proyek Rust

```text
devday/
├── Cargo.toml
├── LICENSE                  # PolyForm Noncommercial 1.0.0
├── README.md
├── PRD.md
└── src/
    ├── main.rs              # Entry point & CLI routing (clap)
    ├── config.rs            # Load config.toml & pricing.toml lintas OS (directories)
    ├── model.rs             # Struct standar: UsageEvent, DailySummary, ActivityBucket, PublicPayload
    ├── adapters/
    │   ├── mod.rs           # Trait HarnessAdapter, registry & size-chunked parallel loader
    │   ├── antigravity.rs   # Parser ~/.gemini/antigravity/brain/.../transcript_full.jsonl
    │   ├── claude_code.rs   # Parser ~/.claude/projects/*/*.jsonl
    │   ├── opencode.rs      # Reader SQLite opencode.db (SQLITE_OPEN_READ_ONLY)
    │   └── kiro.rs          # Parser ~/.kiro/sessions/**/messages.jsonl
    ├── pricing/
    │   ├── mod.rs           # Lookup FxHashMap, mode auto/calculate/display, cache & long-context tiers
    │   └── default_prices.json # Embedded compile-time snapshot tarif model (overrideable via pricing.toml)
    ├── aggregate/
    │   └── mod.rs           # Deduplikasi event, delta token, agregasi today/month/year/wrapped/all + TZ
    ├── dashboard/
    │   ├── mod.rs           # Generator single-file static HTML (dashboard & 1-Year Wrapped)
    │   └── templates/       # Template HTML/CSS/JS bersih (Anti-AI-Slop)
    ├── mcp/
    │   └── mod.rs           # MCP stdio server berbasis rmcp (#[tool_router], logging ke stderr)
    ├── reflect/
    │   └── mod.rs           # Simpan refleksi Markdown lokal & opsional mirror Obsidian
    ├── watcher/
    │   ├── mod.rs           # Loop RAM buffer + heartbeat merging (pulsetime) + flush 5m SQLite + idle
    │   ├── linux.rs         # GNOME Wayland D-Bus + Hyprland/Sway IPC + X11 fallback (ref: awatcher)
    │   ├── windows.rs       # Win32 Foreground Window & GetLastInputInfo
    │   ├── macos.rs         # CoreGraphics / NSWorkspace
    │   └── activitywatch.rs # Opsional reader REST API / SQLite ActivityWatch
    └── sync/
        └── mod.rs           # Exporter devday-public.json & confirmed HTTP sync client
```

### Strategi Distribusi Lintas OS
- **GitHub Releases (CI GitHub Actions):** Otomatis merilis prebuilt binary untuk `x86_64-unknown-linux-gnu`, `x86_64-pc-windows-msvc` (`.exe`), `x86_64-apple-darwin`, dan `aarch64-apple-darwin`.
- **Crates.io / Cargo:** `cargo install devday`.

---

## 5. Roadmap Bertahap & Kriteria Selesai

### Fase 1 — MVP: CLI Token & Credit Multi-Harness
- [ ] Inisialisasi proyek Rust `devday` dengan lisensi PolyForm Noncommercial 1.0.0.
- [ ] Implementasi trait `HarnessAdapter`, parallel file loader (`std::thread::scope`), deduplikasi event, dan 4 adapter bawaan: **Antigravity**, **Claude Code**, **OpenCode**, **Kiro** (mode *live scan read-only*).
- [ ] Agregasi lintas waktu: `devday` (`today`), `month`, `year`, `wrapped` (CLI), `all`, plus `--harness`, `--cost-mode`, `--by-model`, `--json`.
- [ ] Pricing engine dengan embedded default pricing snapshot (termasuk tarif `cache_write`/`cache_read` & long-context) + override lokal `pricing.toml`.
- **Kriteria Sukses:** Menjalankan `devday` di Linux & Windows menampilkan angka akurat dalam `< 500 ms` tanpa menulis file apa pun ke disk.

### Fase 2 — Static HTML Dashboard, 1-Year Wrapped & MCP Refleksi
- [ ] Generator `devday dashboard` (single-file static HTML, desain Anti-AI-Slop) dan `devday wrapped [YYYY]` (kartu rekap 1 tahun).
- [ ] Server MCP `devday mcp` berbasis `rmcp` (`transport-io`, `#[tool_router]`, logging ke `stderr`) dengan tool `get_daily_summary`, `get_usage_stats`, `save_daily_reflection`.
- [ ] Alur refleksi harian opsional (*draft & konfirmasi*), penyimpanan `~/.devday/reflections/YYYY-MM-DD.md`, serta mirror opsional ke Obsidian.
- [ ] Skrip setup pengingat otomatis 23:00 WIB (`systemd` timer / Windows Task Scheduler / `launchd`).
- **Kriteria Sukses:** File HTML dashboard terbuka offline secara instan dan bersih; harness yang terhubung MCP dapat membaca rekap hari ini dan hanya menyimpan refleksi setelah dikonfirmasi user.

### Fase 3 — Cross-Platform App Activity Watcher & Ekosistem Adapter
- [ ] Implementasi `devday watch` dengan buffer RAM + *heartbeat merging* (`pulsetime`) + flush 5 menit ke SQLite lokal + deteksi *idle* terpisah.
- [ ] Driver native Windows (Win32), Linux (GNOME Wayland D-Bus + Hyprland/Sway + X11), macOS, plus reader opsional ActivityWatch (REST API / SQLite read-only).
- [ ] Menggabungkan durasi aplikasi (menit/jam) ke CLI, Static Dashboard, 1-Year Wrapped, dan tool MCP `get_daily_summary`.
- [ ] Dokumentasi kontributor (`CONTRIBUTING.md`) + penambahan adapter harness komunitas (Codex, Cursor, Gemini CLI, dll.).
- **Kriteria Sukses:** Durasi buka aplikasi tercatat akurat di Zorin Wayland & Windows dengan overhead RAM `< 15 MB` dan penulisan disk sangat minim.

### Fase 4 — Public Web Dashboard & Shareable Stats
- [ ] Implementasi `devday export --public` menghasilkan `devday-public.json` yang tervalidasi *Zero-PII*.
- [ ] Web publik (desain Anti-AI-Slop) mendukung **Drag-and-Drop JSON** langsung tanpa akun.
- [ ] Implementasi `devday sync` dengan preview payload + konfirmasi `[y/N]`, `@handle` & display name bebas, halaman profil publik, kartu shareable *1-Year Wrapped*, dan badge SVG GitHub README.
- **Kriteria Sukses:** Audit payload memastikan 0 data privat keluar dari laptop; user baru dapat melihat dan membagikan statistik dalam < 30 detik lewat drag-and-drop maupun `devday sync`.

---

## 6. Risiko Teknis & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Format log harness berubah setelah update versi | Parser gagal membaca sebagian/seluruh entri | Parsing defensif (*graceful fallback* per baris), *schema version warning* non-fatal, dan unit test berbasis fixture log riil. |
| Perhitungan ganda dari *session fork* atau log kumulatif | Angka token & biaya membengkak tidak akurat | Deduplikasi berbasis hash `(timestamp, model, tokens)` / `request_id` serta perhitungan *token delta* untuk log kumulatif (pola `ccusage`). |
| Polusi `stdout` saat mode MCP `stdio` | Koneksi client MCP putus karena JSON-RPC korup | Arahkan seluruh log/peringatan diagnostik ke `stderr`; `stdout` hanya disentuh oleh transport `rmcp`. |
| Pembatasan privasi Wayland di berbagai distro Linux | Watcher tidak bisa membaca jendela aktif di beberapa compositor | Sediakan beberapa backend terinspirasi `awatcher` (GNOME D-Bus, Hyprland/Sway IPC, X11) + dukungan baca ActivityWatch sebagai fallback resmi. |
| Perbedaan angka estimasi credit lokal vs tagihan/kuota resmi provider | User salah mengira estimasi sebagai tagihan pasti | Pisahkan label secara eksplisit antara **Native Credit/Cost** dan **Estimated Cost/Credit** lewat flag `--cost-mode` (`auto`, `calculate`, `display`). |
| Kekhawatiran privasi user open-source saat fitur web rilis | Adopsi rendah karena takut data kode/chat bocor | Default 100% offline, fitur `export --public` yang bisa dibaca mata telanjang sebelum di-drop, dan preview payload wajib + konfirmasi pada `devday sync`. |
