pub mod activitywatch;
#[cfg(target_os = "linux")]
pub mod linux;
#[cfg(target_os = "macos")]
pub mod macos;
pub mod storage;
#[cfg(target_os = "windows")]
pub mod windows;

use crate::config::{AppConfig, DevdayPaths, resolve_timezone};
use jiff::civil::Date;
use std::collections::HashMap;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::{Duration, Instant};

pub trait ActivityDriver: Send {
    fn active_app(&mut self) -> Option<String>;
}

pub trait IdleDetector: Send {
    fn idle_seconds(&mut self) -> u64;
}

/// Normalizes an OS executable/window-class string into a privacy-safe short app name.
pub fn normalize_app_name(raw: &str) -> String {
    let trimmed = raw.trim();
    let lower = trimmed.to_ascii_lowercase();
    let no_exe = lower.strip_suffix(".exe").unwrap_or(&lower);
    let tail = no_exe.rsplit('.').next().unwrap_or(no_exe);
    match tail {
        "visual studio code" | "vscode" | "code-oss" => "code".to_string(),
        "brave-browser" => "brave".to_string(),
        "google-chrome" | "chrome" => "chrome".to_string(),
        "terminal" | "gnome-terminal-server" => "terminal".to_string(),
        other => other.to_string(),
    }
}

/// Holds sampled app durations in RAM and merges repeated heartbeats within `pulsetime_secs`.
pub struct RamActivityBuffer {
    pulsetime_secs: u64,
    idle_threshold_secs: u64,
    last_app: Option<String>,
    last_date: Option<Date>,
    last_seen_unix: Option<i64>,
    buckets: HashMap<(Date, String), u64>,
}

impl RamActivityBuffer {
    pub fn new(pulsetime_secs: u64, idle_threshold_secs: u64) -> Self {
        Self {
            pulsetime_secs: pulsetime_secs.max(1),
            idle_threshold_secs: idle_threshold_secs.max(1),
            last_app: None,
            last_date: None,
            last_seen_unix: None,
            buckets: HashMap::new(),
        }
    }

    /// Records one heartbeat sample. Returns `true` if the local date rolled over and a flush is recommended.
    pub fn record(&mut self, date: Date, now_unix: i64, app: Option<&str>, idle_secs: u64) -> bool {
        let rolled_over = self.last_date.is_some_and(|d| d != date);

        if idle_secs >= self.idle_threshold_secs {
            self.last_app = None;
            self.last_seen_unix = None;
            self.last_date = Some(date);
            return rolled_over;
        }

        let Some(raw_app) = app.filter(|s| !s.trim().is_empty()) else {
            self.last_app = None;
            self.last_seen_unix = None;
            self.last_date = Some(date);
            return rolled_over;
        };

        let name = normalize_app_name(raw_app);
        if let (Some(prev_app), Some(prev_date), Some(prev_ts)) =
            (&self.last_app, self.last_date, self.last_seen_unix)
        {
            let delta = (now_unix - prev_ts).max(0) as u64;
            if prev_app == &name && prev_date == date && delta <= self.pulsetime_secs {
                *self.buckets.entry((date, name.clone())).or_default() += delta;
            }
        }

        self.last_app = Some(name);
        self.last_date = Some(date);
        self.last_seen_unix = Some(now_unix);
        rolled_over
    }

    pub fn take_buckets(&mut self) -> HashMap<(Date, String), u64> {
        std::mem::take(&mut self.buckets)
    }

    pub fn is_empty(&self) -> bool {
        self.buckets.is_empty()
    }
}

pub fn run_watch_loop(
    paths: &DevdayPaths,
    config: &AppConfig,
    flush_interval_override: Option<u64>,
    idle_override: Option<u64>,
) -> Result<(), String> {
    let db_path = paths.activity_db();
    let conn =
        storage::open_rw(&db_path).map_err(|e| format!("failed to open activity db: {e}"))?;

    let poll_secs = config.watcher.poll_interval_secs.max(1);
    let pulsetime_secs = config.watcher.pulsetime_secs.max(poll_secs * 2);
    let flush_secs = flush_interval_override
        .unwrap_or(config.watcher.flush_interval_secs)
        .max(10);
    let idle_secs = idle_override
        .unwrap_or(config.watcher.idle_threshold_secs)
        .max(30);

    let tz = resolve_timezone(config.timezone.as_deref());
    let (mut driver, mut idle) = build_platform_drivers();
    let mut buffer = RamActivityBuffer::new(pulsetime_secs, idle_secs);
    let mut last_flush = Instant::now();

    let running = Arc::new(AtomicBool::new(true));
    let signal_flag = Arc::clone(&running);
    let _ = ctrlc::set_handler(move || {
        signal_flag.store(false, Ordering::SeqCst);
    });

    eprintln!(
        "devday watch: polling every {poll_secs}s, pulsetime {pulsetime_secs}s, flushing every {flush_secs}s -> {}",
        db_path.display()
    );

    while running.load(Ordering::SeqCst) {
        let now = jiff::Timestamp::now();
        let date = now.to_zoned_datetime(tz.clone()).date();
        let app = driver.active_app();
        let idle_now = idle.idle_seconds();
        let rolled = buffer.record(date, now.as_second(), app.as_deref(), idle_now);

        if (rolled || last_flush.elapsed() >= Duration::from_secs(flush_secs)) && !buffer.is_empty()
        {
            let batch = buffer.take_buckets();
            if let Err(err) = storage::flush_buckets(&conn, &batch, now.as_second()) {
                eprintln!("devday watch: flush error: {err}");
            }
            last_flush = Instant::now();
        }

        // Sleep in short slices so SIGINT/SIGTERM exits promptly.
        let deadline = Instant::now() + Duration::from_secs(poll_secs);
        while running.load(Ordering::SeqCst) && Instant::now() < deadline {
            thread::sleep(Duration::from_millis(200));
        }
    }

    if !buffer.is_empty() {
        let batch = buffer.take_buckets();
        if let Err(err) = storage::flush_buckets(&conn, &batch, jiff::Timestamp::now().as_second())
        {
            eprintln!("devday watch: final flush error: {err}");
        }
    }
    Ok(())
}

fn build_platform_drivers() -> (Box<dyn ActivityDriver>, Box<dyn IdleDetector>) {
    #[cfg(target_os = "linux")]
    {
        (Box::new(linux::LinuxDriver), Box::new(linux::LinuxIdle))
    }
    #[cfg(target_os = "windows")]
    {
        (
            Box::new(windows::WindowsDriver),
            Box::new(windows::WindowsIdle),
        )
    }
    #[cfg(target_os = "macos")]
    {
        (Box::new(macos::MacosDriver), Box::new(macos::MacosIdle))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn heartbeat_merging_skips_afk_and_detects_rollover() {
        let mut buf = RamActivityBuffer::new(15, 300);
        let d1 = Date::new(2027, 1, 1).unwrap();
        let d2 = Date::new(2027, 1, 2).unwrap();

        assert!(!buf.record(d1, 1000, Some("Code.exe"), 0));
        assert!(!buf.record(d1, 1005, Some("code"), 0));
        assert!(!buf.record(d1, 1010, Some("code"), 0));
        // AFK sample ignored
        assert!(!buf.record(d1, 1015, Some("code"), 400));
        // Midnight rollover flagged
        assert!(buf.record(d2, 2000, Some("brave-browser"), 0));

        let buckets = buf.take_buckets();
        assert_eq!(buckets.get(&(d1, "code".to_string())).copied(), Some(10));
    }
}
