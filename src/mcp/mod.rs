use crate::adapters::AdapterRegistry;
use crate::aggregate::{build_report, TimeRange};
use crate::config::{resolve_timezone, AppConfig, DevdayPaths, UserPricingConfig};
use crate::model::{CostMode, HarnessKind};
use crate::pricing::PricingEngine;
use crate::reflect::{read_reflection, save_reflection};
use jiff::civil::Date;
use rmcp::handler::server::wrapper::Parameters;
use rmcp::{tool, tool_router, ServiceExt};
use schemars::JsonSchema;
use serde::Deserialize;
use std::str::FromStr;
use std::sync::Arc;

#[derive(Clone)]
pub struct DevdayMcpServer {
    paths: Arc<DevdayPaths>,
    config: Arc<AppConfig>,
    pricing: Arc<PricingEngine>,
    cost_mode: CostMode,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct DailySummaryParams {
    /// Target date in YYYY-MM-DD format. Defaults to today in the user's timezone.
    pub date: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct UsageStatsParams {
    /// One of: today, month, year, all.
    pub range: String,
    /// Optional harness filter (antigravity, claude-code, opencode, kiro).
    pub harness: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct SaveReflectionParams {
    /// Date in YYYY-MM-DD format.
    pub date: String,
    /// Short reflection text approved by the user.
    pub content: String,
    /// MUST be true only after the user explicitly reviewed and confirmed the draft.
    pub user_confirmed: bool,
}

#[tool_router(server_handler)]
impl DevdayMcpServer {
    pub fn new(paths: DevdayPaths, config: AppConfig, cost_mode: CostMode) -> Self {
        let user_pricing = UserPricingConfig::load(&paths);
        let pricing = PricingEngine::load(&user_pricing);
        Self {
            paths: Arc::new(paths),
            config: Arc::new(config),
            pricing: Arc::new(pricing),
            cost_mode,
        }
    }

    #[tool(description = "Get daily token usage, native/estimated cost, focused apps, and reflection status.")]
    async fn get_daily_summary(
        &self,
        Parameters(params): Parameters<DailySummaryParams>,
    ) -> String {
        let tz = resolve_timezone(self.config.timezone.as_deref());
        let today = jiff::Timestamp::now().to_zoned(tz.clone()).date();
        let date = match params.date.as_deref() {
            Some(raw) => match raw.parse::<Date>() {
                Ok(d) => d,
                Err(e) => return format!(r#"{{"error":"invalid date: {e}"}}"#),
            },
            None => today,
        };

        let registry = AdapterRegistry::default_v1();
        let range = TimeRange::single_day(date);
        let parsed = registry.load_all_events(&self.config, None, None);
        let activity = crate::watcher::storage::query_activity_range(&self.paths.activity_db(), range);
        let report = build_report(
            &format!("today {date}"),
            parsed.events,
            activity,
            range,
            &tz,
            &self.pricing,
            self.cost_mode,
            parsed.warnings.len(),
        );
        let has_reflection = read_reflection(&self.paths, date).is_some();

        serde_json::json!({
            "date": date.to_string(),
            "has_reflection": has_reflection,
            "summary": report,
        })
        .to_string()
    }

    #[tool(description = "Get aggregated usage stats for range: today, month, year, or all.")]
    async fn get_usage_stats(
        &self,
        Parameters(params): Parameters<UsageStatsParams>,
    ) -> String {
        let tz = resolve_timezone(self.config.timezone.as_deref());
        let today = jiff::Timestamp::now().to_zoned(tz.clone()).date();
        let (label, range) = match params.range.trim().to_ascii_lowercase().as_str() {
            "today" => (format!("today {today}"), TimeRange::single_day(today)),
            "month" => (
                format!("month {}-{:02}", today.year(), today.month()),
                TimeRange::month(today.year(), today.month()),
            ),
            "year" => (format!("year {}", today.year()), TimeRange::year(today.year())),
            "all" => ("all time".to_string(), TimeRange::all()),
            other => return format!(r#"{{"error":"unsupported range: {other}"}}"#),
        };

        let harness_filter = params
            .harness
            .as_deref()
            .map(|s| HarnessKind::from_str(s).unwrap());
        let registry = AdapterRegistry::default_v1();
        let parsed = registry.load_all_events(&self.config, harness_filter.as_ref(), None);
        let activity = crate::watcher::storage::query_activity_range(&self.paths.activity_db(), range);
        let report = build_report(
            &label,
            parsed.events,
            activity,
            range,
            &tz,
            &self.pricing,
            self.cost_mode,
            parsed.warnings.len(),
        );

        serde_json::to_string(&report).unwrap_or_else(|_| "{}".to_string())
    }

    #[tool(description = "Save a daily reflection Markdown file. IMPORTANT: only call with user_confirmed=true after showing the draft to the user and receiving explicit approval.")]
    async fn save_daily_reflection(
        &self,
        Parameters(params): Parameters<SaveReflectionParams>,
    ) -> String {
        if !params.user_confirmed {
            return serde_json::json!({
                "saved": false,
                "reason": "confirmation_required",
                "message": "Present the draft reflection to the user and call save_daily_reflection again with user_confirmed=true only after approval."
            })
            .to_string();
        }

        let date = match params.date.parse::<Date>() {
            Ok(d) => d,
            Err(e) => return serde_json::json!({ "saved": false, "error": e.to_string() }).to_string(),
        };

        match save_reflection(&self.paths, &self.config, date, &params.content) {
            Ok(saved) => serde_json::json!({
                "saved": true,
                "local_file": saved.local_file.display().to_string(),
                "obsidian_file": saved.obsidian_file.map(|p| p.display().to_string()),
            })
            .to_string(),
            Err(e) => serde_json::json!({ "saved": false, "error": e.to_string() }).to_string(),
        }
    }
}

pub fn run_mcp_server(paths: DevdayPaths, config: AppConfig, cost_mode: CostMode) {
    let rt = match tokio::runtime::Runtime::new() {
        Ok(rt) => rt,
        Err(err) => {
            eprintln!("devday mcp: failed to start tokio runtime: {err}");
            std::process::exit(1);
        }
    };

    rt.block_on(async move {
        let server = DevdayMcpServer::new(paths, config, cost_mode);
        let service = match server.serve(rmcp::transport::io::stdio()).await {
            Ok(s) => s,
            Err(err) => {
                eprintln!("devday mcp: serve error: {err}");
                std::process::exit(1);
            }
        };
        if let Err(err) = service.waiting().await {
            eprintln!("devday mcp: runtime error: {err}");
            std::process::exit(1);
        }
    });
}
