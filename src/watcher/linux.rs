use crate::watcher::{ActivityDriver, IdleDetector};
use std::process::Command;

/// Linux active-window driver supporting Hyprland/Sway IPC and X11 fallback
/// (inspired by `awatcher`). GNOME Wayland extensions can expose D-Bus/shell hooks.
pub struct LinuxDriver;
pub struct LinuxIdle;

impl ActivityDriver for LinuxDriver {
    fn active_app(&mut self) -> Option<String> {
        if std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE").is_some() {
            if let Some(app) = query_hyprland_class() {
                return Some(app);
            }
        }
        if std::env::var_os("SWAYSOCK").is_some() {
            if let Some(app) = query_sway_class() {
                return Some(app);
            }
        }
        if let Some(app) = query_x11_wm_class() {
            return Some(app);
        }
        None
    }
}

impl IdleDetector for LinuxIdle {
    fn idle_seconds(&mut self) -> u64 {
        if let Some(ms) = query_gnome_idle_ms() {
            return ms / 1000;
        }
        0
    }
}

fn query_hyprland_class() -> Option<String> {
    let out = Command::new("hyprctl")
        .args(["activewindow", "-j"])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let val: serde_json::Value = serde_json::from_slice(&out.stdout).ok()?;
    val.get("class")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn query_sway_class() -> Option<String> {
    let out = Command::new("swaymsg")
        .args(["-t", "get_tree"])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let val: serde_json::Value = serde_json::from_slice(&out.stdout).ok()?;
    find_focused_sway_app(&val)
}

fn find_focused_sway_app(node: &serde_json::Value) -> Option<String> {
    if node.get("focused").and_then(|v| v.as_bool()) == Some(true) {
        if let Some(app_id) = node.get("app_id").and_then(|v| v.as_str()) {
            if !app_id.is_empty() {
                return Some(app_id.to_string());
            }
        }
        if let Some(class) = node
            .get("window_properties")
            .and_then(|wp| wp.get("class"))
            .and_then(|v| v.as_str())
        {
            if !class.is_empty() {
                return Some(class.to_string());
            }
        }
    }
    for key in ["nodes", "floating_nodes"] {
        if let Some(children) = node.get(key).and_then(|v| v.as_array()) {
            for child in children {
                if let Some(found) = find_focused_sway_app(child) {
                    return Some(found);
                }
            }
        }
    }
    None
}

fn query_x11_wm_class() -> Option<String> {
    let out = Command::new("xdotool")
        .args(["getactivewindow", "getwindowclassname"])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let s = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if s.is_empty() { None } else { Some(s) }
}

fn query_gnome_idle_ms() -> Option<u64> {
    let out = Command::new("gdbus")
        .args([
            "call",
            "--session",
            "--dest",
            "org.gnome.Mutter.IdleMonitor",
            "--object-path",
            "/org/gnome/Mutter/IdleMonitor/Core",
            "--method",
            "org.gnome.Mutter.IdleMonitor.GetIdletime",
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    // Output format: `(uint64 12345,)`
    let text = String::from_utf8_lossy(&out.stdout);
    let digits: String = text.chars().filter(|c| c.is_ascii_digit()).collect();
    // Skip the `64` prefix from `uint64` if present.
    let cleaned = text
        .split_whitespace()
        .nth(1)
        .map(|s| s.trim_end_matches(|c: char| !c.is_ascii_digit()))
        .unwrap_or(digits.as_str());
    cleaned.parse::<u64>().ok()
}
