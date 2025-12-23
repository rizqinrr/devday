use crate::watcher::{ActivityDriver, IdleDetector};

/// Windows foreground window & idle driver placeholder.
/// Production Win32 FFI (`GetForegroundWindow` + `GetLastInputInfo`) can be enabled via `windows-sys`.
pub struct WindowsDriver;
pub struct WindowsIdle;

impl ActivityDriver for WindowsDriver {
    fn active_app(&mut self) -> Option<String> {
        None
    }
}

impl IdleDetector for WindowsIdle {
    fn idle_seconds(&mut self) -> u64 {
        0
    }
}
