use crate::model::CostMode;
use directories::{BaseDirs, ProjectDirs};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct WatcherConfig {
    pub poll_interval_secs: u64,
    pub pulsetime_secs: u64,
    pub flush_interval_secs: u64,
    pub idle_threshold_secs: u64,
}

impl Default for WatcherConfig {
    fn default() -> Self {
        Self {
            poll_interval_secs: 5,
            pulsetime_secs: 15,
            flush_interval_secs: 300,
            idle_threshold_secs: 300,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct ActivityWatchConfig {
    pub enabled: bool,
    pub url: Option<String>,
    pub db_path: Option<PathBuf>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct SyncConfig {
    pub endpoint: Option<String>,
    pub handle: Option<String>,
    pub display_name: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct AppConfig {
    pub default_cost_mode: CostMode,
    pub timezone: Option<String>,
    pub obsidian_daily_dir: Option<PathBuf>,
    pub custom_log_paths: HashMap<String, PathBuf>,
    pub watcher: WatcherConfig,
    pub activitywatch: ActivityWatchConfig,
    pub sync: SyncConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelPriceOverride {
    pub input_per_m: f64,
    pub output_per_m: f64,
    pub cache_read_per_m: Option<f64>,
    pub cache_write_per_m: Option<f64>,
    pub long_context_threshold: Option<u64>,
    pub long_context_input_per_m: Option<f64>,
    pub long_context_output_per_m: Option<f64>,
    pub multiplier: Option<f64>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct UserPricingConfig {
    pub models: HashMap<String, ModelPriceOverride>,
}

pub struct DevdayPaths {
    pub config_dir: PathBuf,
    pub data_dir: PathBuf,
    pub cache_dir: PathBuf,
    pub reflections_dir: PathBuf,
}

impl DevdayPaths {
    pub fn resolve() -> Self {
        let base = BaseDirs::new();
        let proj = ProjectDirs::from("", "", "devday");

        let home = base
            .as_ref()
            .map(|b| b.home_dir().to_path_buf())
            .unwrap_or_else(|| PathBuf::from("."));

        let config_dir = proj
            .as_ref()
            .map(|p| p.config_dir().to_path_buf())
            .unwrap_or_else(|| home.join(".config").join("devday"));
        let data_dir = proj
            .as_ref()
            .map(|p| p.data_dir().to_path_buf())
            .unwrap_or_else(|| home.join(".local").join("share").join("devday"));
        let cache_dir = proj
            .as_ref()
            .map(|p| p.cache_dir().to_path_buf())
            .unwrap_or_else(|| home.join(".cache").join("devday"));
        let reflections_dir = home.join(".devday").join("reflections");

        Self {
            config_dir,
            data_dir,
            cache_dir,
            reflections_dir,
        }
    }

    pub fn config_file(&self) -> PathBuf {
        self.config_dir.join("config.toml")
    }

    pub fn pricing_file(&self) -> PathBuf {
        self.config_dir.join("pricing.toml")
    }

    pub fn activity_db(&self) -> PathBuf {
        self.data_dir.join("activity.db")
    }

    pub fn sync_file(&self) -> PathBuf {
        self.config_dir.join("sync.toml")
    }
}

impl AppConfig {
    /// Loads `config.toml` read-only. Returns defaults if the file does not exist.
    pub fn load(paths: &DevdayPaths) -> Self {
        let path = paths.config_file();
        let Ok(content) = fs::read_to_string(&path) else {
            return Self::default();
        };
        match toml::from_str::<Self>(&content) {
            Ok(cfg) => cfg,
            Err(err) => {
                eprintln!(
                    "devday: warning: failed to parse {}: {err}; using defaults",
                    path.display()
                );
                Self::default()
            }
        }
    }
}

impl UserPricingConfig {
    /// Loads `pricing.toml` read-only. Returns empty overrides if the file does not exist.
    pub fn load(paths: &DevdayPaths) -> Self {
        let path = paths.pricing_file();
        let Ok(content) = fs::read_to_string(&path) else {
            return Self::default();
        };
        match toml::from_str::<Self>(&content) {
            Ok(cfg) => cfg,
            Err(err) => {
                eprintln!(
                    "devday: warning: failed to parse {}: {err}; ignoring overrides",
                    path.display()
                );
                Self::default()
            }
        }
    }
}

pub fn resolve_timezone(override_tz: Option<&str>) -> jiff::tz::TimeZone {
    let candidate = override_tz.map(str::trim).filter(|s| !s.is_empty());
    if let Some(raw) = candidate {
        if let Ok(tz) = jiff::tz::TimeZone::get(raw) {
            return tz;
        }
        let cleaned = raw
            .strip_prefix("UTC")
            .or_else(|| raw.strip_prefix("utc"))
            .unwrap_or(raw);
        if let Some(offset) = parse_fixed_offset(cleaned) {
            return jiff::tz::TimeZone::fixed(offset);
        }
        eprintln!("devday: warning: invalid timezone '{raw}', falling back to system timezone");
    }
    jiff::tz::TimeZone::system()
}

fn parse_fixed_offset(raw: &str) -> Option<jiff::tz::Offset> {
    let raw = raw.trim();
    if raw.eq_ignore_ascii_case("z") {
        return jiff::tz::Offset::from_seconds(0).ok();
    }
    let (sign, rest) = if let Some(r) = raw.strip_prefix('+') {
        (1i32, r)
    } else {
        let r = raw.strip_prefix('-')?;
        (-1i32, r)
    };
    let (hours, mins) = match rest.split_once(':') {
        Some((h, m)) => (h.parse::<i32>().ok()?, m.parse::<i32>().ok()?),
        None => (rest.parse::<i32>().ok()?, 0),
    };
    if hours > 23 || mins > 59 {
        return None;
    }
    let total = sign * (hours * 3600 + mins * 60);
    jiff::tz::Offset::from_seconds(total).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn partial_toml_uses_defaults() {
        let raw = r#"
default_cost_mode = "calculate"
[watcher]
flush_interval_secs = 600
"#;
        let cfg: AppConfig = toml::from_str(raw).unwrap();
        assert_eq!(cfg.default_cost_mode, CostMode::Calculate);
        assert_eq!(cfg.watcher.flush_interval_secs, 600);
        assert_eq!(cfg.watcher.poll_interval_secs, 5);
        assert_eq!(cfg.watcher.pulsetime_secs, 15);
    }

    #[test]
    fn resolve_timezone_handles_utc_offset() {
        let tz = resolve_timezone(Some("UTC+07:00"));
        assert_eq!(
            tz.to_offset(jiff::Timestamp::UNIX_EPOCH).seconds(),
            7 * 3600
        );
    }

    #[test]
    fn missing_config_files_do_not_panic_or_create_files() {
        let paths = DevdayPaths {
            config_dir: PathBuf::from("/tmp/devday-nonexistent-cfg-test"),
            data_dir: PathBuf::from("/tmp/devday-nonexistent-data-test"),
            cache_dir: PathBuf::from("/tmp/devday-nonexistent-cache-test"),
            reflections_dir: PathBuf::from("/tmp/devday-nonexistent-refl-test"),
        };
        let cfg = AppConfig::load(&paths);
        let pricing = UserPricingConfig::load(&paths);
        assert_eq!(cfg.default_cost_mode, CostMode::Auto);
        assert!(pricing.models.is_empty());
        assert!(!paths.config_dir.exists());
    }
}
