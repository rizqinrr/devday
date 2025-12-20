# Task 08 — Refleksi Harian Opsional, Mirror Obsidian & Pengingat 23:00 WIB

**Fase:** 2  
**Prasyarat:** [Task 07](task-07-mcp-server-rmcp.md)  
**Target:** Menyediakan alur refleksi harian 100% opsional (`devday reflect`), penyimpanan Markdown lokal + opsional mirror Obsidian, dan skrip setup pengingat desktop pukul 23:00 WIB lintas OS.

---

## File yang Akan Ditambahkan / Diubah

1. `src/reflect/mod.rs`
   - Lokasi default penyimpanan: `~/.devday/reflections/YYYY-MM-DD.md`.
   - Fungsi `save_reflection(config: &AppConfig, date: Date, content: &str) -> Result<ReflectionPaths>`:
     - Menulis atau memperbarui file Markdown lokal dengan header tanggal & ringkasan singkat angka hari itu (opsional).
     - **Opsional Mirror ke Obsidian:** Jika `config.obsidian_daily_dir` diisi, append blok refleksi di bawah heading `## Devday Reflection` pada file `<obsidian_daily_dir>/YYYY-MM-DD.md` secara idempoten (tidak menimpa catatan pribadi user yang sudah ada di file Obsidian tersebut).
   - Fungsi `read_reflection(date: Date) -> Result<Option<String>>`.
   - Interaktif CLI `devday reflect [--date YYYY-MM-DD]`:
     - Menampilkan ringkasan singkat hari itu di terminal.
     - Memungkinkan user menulis refleksi singkat via `$EDITOR` / input terminal (atau langsung batal tanpa error jika dilewati).
2. `scripts/reminders/` (atau generator via `devday reminder install`)
   - **Linux (`systemd --user`):** template `devday-reminder.service` & `devday-reminder.timer` (`OnCalendar=*-*-* 23:00:00`, memicu `notify-send "devday" "Rekap hari ini siap — buka harness atau jalankan devday reflect"`).
   - **Windows (Task Scheduler):** skrip PowerShell setup scheduled task harian `23:00` dengan toast notification ringan.
   - **macOS (`launchd`):** template `com.devday.reminder.plist` (`StartCalendarInterval` jam `23:00`, `osascript display notification`).
3. `src/mcp/mod.rs`
   - Menyambungkan tool `save_daily_reflection` langsung ke `reflect::save_reflection`.

---

## Pengujian

- Unit test `save_reflection` pada direktori temporer (file baru & file existing).
- Unit test mirror Obsidian: memastikan isi catatan harian Obsidian sebelumnya tetap utuh 100% dan bagian `## Devday Reflection` ter-append dengan rapi.
- Verifikasi jika `obsidian_daily_dir` kosong (`None`), tidak ada file di luar `~/.devday/reflections/` yang disentuh.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday reflect` berjalan lancar di terminal dan 100% opsional.
- [ ] Mirror Obsidian hanya aktif jika dikonfigurasi user dan tidak pernah merusak catatan existing.
- [ ] Template pengingat 23:00 tersedia lengkap untuk Linux, Windows, dan macOS.
