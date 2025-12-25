use crate::watcher::{ActivityDriver, IdleDetector};
use std::process::Command;

/// macOS frontmost application & HID idle driver.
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
        let Ok(out) = Command::new("ioreg").args(["-c", "IOHIDSystem"]).output() else {
            return 0;
        };
        if !out.status.success() {
            return 0;
        }
        let text = String::from_utf8_lossy(&out.stdout);
        parse_hid_idle_seconds(&text).unwrap_or(0)
    }
}

/// Parses `"HIDIdleTime" = <nanoseconds>` from `ioreg -c IOHIDSystem` output.
pub fn parse_hid_idle_seconds(ioreg_output: &str) -> Option<u64> {
    for line in ioreg_output.lines() {
        if line.contains("\"HIDIdleTime\"")
            && let Some((_, rhs)) = line.split_once('=')
        {
            let ns: u64 = rhs.trim().parse().ok()?;
            return Some(ns / 1_000_000_000);
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ioreg_hid_idle_time() {
        let sample = r#"
    "HIDIdleTime" = 42500000000
    "HIDParameters" = {}
"#;
        assert_eq!(parse_hid_idle_seconds(sample), Some(42));
    }
}
