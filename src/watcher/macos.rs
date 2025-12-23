use crate::watcher::{ActivityDriver, IdleDetector};
use std::process::Command;

/// macOS frontmost application & idle driver.
pub struct MacosDriver;
pub struct MacosIdle;

impl ActivityDriver for MacosDriver {
    fn active_app(&mut self) -> Option<String> {
        let out = Command::new("osascript")
            .args([
                "-e",
                r#"tell application "System Events" to get name of first application process whose frontmost is true"#,
            ])
            .output()
            .ok()?;
        if !out.status.success() {
            return None;
        }
        let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if s.is_empty() { None } else { Some(s) }
    }
}

impl IdleDetector for MacosIdle {
    fn idle_seconds(&mut self) -> u64 {
        0
    }
}
