# Task 10 — Driver Watcher Lintas OS (Linux, Windows, macOS) & Reader ActivityWatch

**Fase:** 3  
**Prasyarat:** [Task 09](task-09-activity-watcher-core-and-sqlite.md)  
**Target:** Mengimplementasikan `ActivityDriver` & `IdleDetector` native untuk Linux (Wayland/X11 terinspirasi `awatcher`), Windows (Win32), macOS (CoreGraphics), plus reader opsional ActivityWatch.

---

## File yang Akan Ditambahkan / Diubah

1. `Cargo.toml`
   - Target-specific dependencies (`[target.'cfg(...)'.dependencies]`):
     - Linux: `zbus` (D-Bus), `x11rb` (X11 fallback ringan pure Rust)
     - Windows: `windows-sys` (`Win32_UI_WindowsAndMessaging`, `Win32_UI_Input_KeyboardAndMouse`, `Win32_System_Threading`)
     - macOS: `objc2` / `objc2-app-kit` / `core-graphics`
2. `src/watcher/linux.rs` (referensi arsitektur `awatcher`)
   - Auto-deteksi sesi (`XDG_SESSION_TYPE`, `XDG_CURRENT_DESKTOP`, `HYPRLAND_INSTANCE_SIGNATURE`, `SWAYSOCK`):
     - **GNOME Wayland (mis. Zorin OS / Ubuntu):** D-Bus query ke GNOME Shell / focused window extension + `org.gnome.Mutter.IdleMonitor` (`GetIdletime`).
     - **Hyprland / Sway Wayland:** IPC socket (`activewindow` / `get_tree`) + `ext-idle-notify` / fallback idle.
     - **X11 Fallback:** membaca `_NET_ACTIVE_WINDOW` → `WM_CLASS` + XScreenSaver idle info via `x11rb`.
3. `src/watcher/windows.rs`
   - `GetForegroundWindow()` → `GetWindowThreadProcessId()` → `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` → `QueryFullProcessImageNameW()` untuk mengambil nama executable (mis. `Code.exe`, `brave.exe`).
   - `GetLastInputInfo()` untuk menghitung detik *idle* sejak input keyboard/mouse terakhir.
4. `src/watcher/macos.rs`
   - `NSWorkspace::sharedWorkspace().frontmostApplication()` untuk mengambil `localizedName` / `bundleIdentifier`.
   - `CGEventSourceSecondsSinceLastEventType` untuk menghitung detik *idle*.
5. `src/watcher/activitywatch.rs`
   - Reader opsional jika user sudah memakai **ActivityWatch** (`config.toml`: `activitywatch.enabled = true`):
     - Jalur 1: Query local REST API (`http://127.0.0.1:5600/api/0/buckets/` dan `/events`) dengan timeout singkat (`500 ms`).
     - Jalur 2: Pembacaan langsung SQLite `aw-server-rust` dalam mode *read-only* (mengambil hanya field `app`, membuang `title` demi Zero-PII).

---

## Pengujian

- Unit test normalisasi nama aplikasi lintas OS (`Code.exe`, `Visual Studio Code`, `code`, `org.gnome.Terminal` → nama bersih).
- Test integrasi kondisional (`#[cfg(target_os = "linux")]` / `windows` / `macos`) untuk memastikan driver tidak panic bila compositor tidak mendukung (mengembalikan error informatif + saran fallback ActivityWatch).
- Mock HTTP / SQLite in-memory test untuk `activitywatch.rs` memastikan field `title` tidak pernah terbaca/disimpan.

---

## Kriteria Selesai (Acceptance Criteria)

- [ ] `devday watch` berhasil mendeteksi aplikasi aktif & status AFK di Linux (GNOME Wayland / X11) dan Windows.
- [ ] Jika compositor Wayland belum didukung, CLI memberi pesan jelas dan mendukung fallback ActivityWatch.
- [ ] Kompilasi lintas OS (`linux`, `windows`, `macos`) bersih dengan `#[cfg(target_os = ...)]`.
