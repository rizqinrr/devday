# Task 16 — Driver Watcher Native Penuh (Windows Win32, Linux GNOME Wayland, macOS Idle & Signal Shutdown)

**Fase:** 3 (Penyempurnaan Watcher)  
**Prasyarat:** [Task 10](task-10-os-watcher-drivers-and-activitywatch.md)  
**Target:** Mengganti seluruh placeholder watcher menjadi implementasi native lintas OS lengkap dengan *graceful shutdown* (`SIGINT`/`SIGTERM`) agar buffer RAM selalu ter-flush saat proses berhenti.

---

## File yang Akan Ditambahkan / Diubah

1. `Cargo.toml`
   - Menambahkan dependency ringan:
     - `ctrlc = "3"` (untuk *graceful shutdown* flush terakhir ke SQLite saat user tekan `Ctrl+C` atau `systemd` stop).
     - `[target.'cfg(windows)'.dependencies]`: `windows-sys = { version = "0.59", features = ["Win32_Foundation", "Win32_System_SystemInformation", "Win32_System_Threading", "Win32_UI_Input_KeyboardAndMouse", "Win32_UI_WindowsAndMessaging"] }`.
2. `src/watcher/mod.rs`
   - Pasang `Arc<AtomicBool>` dengan `ctrlc::set_handler` agar saat `SIGINT`/`SIGTERM` diterima, loop langsung melakukan *final flush* `storage::flush_buckets` sebelum keluar (0 detik aktivitas hilang).
   - Catat peringatan informatif sekali di awal (bukan tiap 5 detik) jika compositor tidak mendukung pembacaan window aktif.
3. `src/watcher/windows.rs`
   - Implementasi Win32 nyata:
     - `GetForegroundWindow()` → `GetWindowThreadProcessId()` → `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` → `QueryFullProcessImageNameW()` → ekstrak nama executable saja (tanpa path folder dan tanpa judul jendela).
     - `GetLastInputInfo()` dibandingkan dengan `GetTickCount()` / `GetTickCount64()` untuk menghitung `idle_seconds`.
4. `src/watcher/linux.rs`
   - Tambahkan dukungan **GNOME Wayland (Zorin OS / Ubuntu)**:
     - Mendukung pembacaan *focused app* via D-Bus interface (mis. extension ringan `org.gnome.Shell.Extensions.Windows` / `FocusedWindow` seperti ekosistem `awatcher`).
     - Sertakan panduan singkat setup di `scripts/gnome-wayland/` bila sesi GNOME Wayland memblokir `Shell.Eval`.
   - Pertahankan Hyprland IPC, Sway IPC, X11 (`xdotool`), dan `org.gnome.Mutter.IdleMonitor`.
5. `src/watcher/macos.rs`
   - Implementasi `idle_seconds` nyata memakai `ioreg -c IOHIDSystem` (`HIDIdleTime` dalam nanodetik → bagi `1_000_000_000`) sehingga tidak butuh dependency berat dan akurat di Intel maupun Apple Silicon.

---

## Pengujian

- Unit test parsing output `ioreg` (`HIDIdleTime`) dan output `gdbus` (`GetIdletime`).
- Unit test *graceful shutdown* memastikan `RamActivityBuffer` ter-flush sebelum exit.
- Verifikasi kompilasi hijau di CI matrix `ubuntu-latest`, `windows-latest`, dan `macos-latest`.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] Windows driver membaca nama executable foreground dan idle time secara native via Win32 API.
- [ ] Linux mendukung GNOME Wayland (via D-Bus/extension), Hyprland, Sway, dan X11.
- [ ] macOS membaca frontmost app dan idle time secara akurat.
- [ ] `Ctrl+C` / `SIGTERM` mem-flush sisa buffer RAM ke `activity.db` secara bersih.
