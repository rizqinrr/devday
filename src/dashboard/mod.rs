pub mod live;

use crate::model::{MonthlyPoint, UsageReport, WrappedSummary};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::ffi::OsStr;
use std::fs;
use std::path::Path;
use std::process::{Command, Stdio};

const DASHBOARD_TEMPLATE: &str = include_str!("templates/dashboard.html");
const WRAPPED_TEMPLATE: &str = include_str!("templates/wrapped.html");

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardPayload {
    pub current_year: i16,
    pub today: UsageReport,
    pub by_month_current_year: BTreeMap<String, UsageReport>,
    pub by_year: BTreeMap<i16, UsageReport>,
    pub all: UsageReport,
    pub all_monthly: Vec<MonthlyPoint>,
    pub wrapped_by_year: BTreeMap<i16, WrappedSummary>,
}

/// Escapes JSON safely for embedding inside a `<script type="application/json">` tag.
pub fn escape_json_for_script(raw_json: &str) -> String {
    raw_json
        .replace('&', "\\u0026")
        .replace('<', "\\u003c")
        .replace('>', "\\u003e")
        .replace('\u{2028}', "\\u2028")
        .replace('\u{2029}', "\\u2029")
}

pub fn load_dashboard_payload(path: &Path) -> Result<DashboardPayload, String> {
    let raw =
        fs::read_to_string(path).map_err(|e| format!("failed to read {}: {e}", path.display()))?;
    serde_json::from_str(&raw)
        .map_err(|e| format!("invalid dashboard payload JSON in {}: {e}", path.display()))
}

pub fn generate_dashboard_html(payload: &DashboardPayload) -> String {
    let raw = serde_json::to_string(payload).unwrap_or_else(|_| "{}".to_string());
    let safe = escape_json_for_script(&raw);
    let placeholder =
        r#"<script id="devday-data" type="application/json">__DEVDAY_DATA__</script>"#;
    let replacement =
        format!(r#"<script id="devday-data" type="application/json">{safe}</script>"#);
    DASHBOARD_TEMPLATE.replacen(placeholder, &replacement, 1)
}

pub fn generate_wrapped_html(summary: &WrappedSummary) -> String {
    let raw = serde_json::to_string(summary).unwrap_or_else(|_| "{}".to_string());
    let safe = escape_json_for_script(&raw);
    WRAPPED_TEMPLATE.replace("__DEVDAY_WRAPPED__", &safe)
}

pub fn write_html_file(path: &Path, html: &str) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(path, html)
}

pub fn open_in_browser(path: &Path) {
    open_target_in_browser(path.as_os_str());
}

pub fn open_url_in_browser(url: &str) {
    open_target_in_browser(OsStr::new(url));
}

fn open_target_in_browser(target: &OsStr) {
    #[cfg(target_os = "linux")]
    let _ = Command::new("xdg-open")
        .arg(target)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();

    #[cfg(target_os = "macos")]
    let _ = Command::new("open")
        .arg(target)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();

    #[cfg(target_os = "windows")]
    let _ = Command::new("cmd")
        .args(["/C", "start", ""])
        .arg(target)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{CodeChurn, CostMode, CostTotals, TokenCounts};

    fn empty_report(label: &str) -> UsageReport {
        UsageReport {
            label: label.to_string(),
            timezone: "UTC".to_string(),
            cost_mode: CostMode::Auto,
            start_date: None,
            end_date: None,
            sessions: 0,
            events: 0,
            tokens: TokenCounts::default(),
            cache_hit_ratio: 0.0,
            code_churn: CodeChurn::default(),
            hourly_tokens: [0; 24],
            costs: CostTotals::default(),
            by_harness: Vec::new(),
            by_model: Vec::new(),
            top_tools: Vec::new(),
            by_project: Vec::new(),
            daily: Vec::new(),
            by_app: Vec::new(),
            warnings_count: 0,
        }
    }

    #[test]
    fn escapes_script_tag_in_embedded_json() {
        let escaped = escape_json_for_script(r#"{"x":"</script><img onerror=1>"}"#);
        assert!(!escaped.contains("</script>"));
        assert!(escaped.contains("\\u003c/script\\u003e"));
    }

    #[test]
    fn dashboard_html_has_no_external_cdn_links() {
        let payload = DashboardPayload {
            current_year: 2027,
            today: empty_report("today"),
            by_month_current_year: BTreeMap::new(),
            by_year: BTreeMap::new(),
            all: empty_report("all"),
            all_monthly: Vec::new(),
            wrapped_by_year: BTreeMap::new(),
        };
        let html = generate_dashboard_html(&payload);
        assert!(!html.contains("<script src=\"http"));
        assert!(!html.contains("<link href=\"http"));
        assert!(!html.contains("src=\"http"));
        assert!(!html.contains("href=\"http"));
        assert!(html.contains("devday"));
        assert_eq!(html.matches("\"current_year\":2027").count(), 1);
    }
}
