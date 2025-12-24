use crate::config::{AppConfig, DevdayPaths};
use crate::model::{CostMode, HarnessKind};
use crate::reflect::{read_reflection, save_reflection};
use crate::service::DevdayService;
use rmcp::handler::server::wrapper::Parameters;
use rmcp::{ServiceExt, tool, tool_router};
use schemars::JsonSchema;
use serde::Deserialize;
use std::str::FromStr;
use std::sync::Arc;

#[derive(Clone)]
pub struct DevdayMcpServer {
    service: Arc<DevdayService>,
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
    pub fn new(service: DevdayService) -> Self {
        Self {
            service: Arc::new(service),
        }
    }

    #[tool(
        description = "Get daily token usage, native/estimated cost, focused apps, and reflection status."
    )]
    async fn get_daily_summary(
        &self,
        Parameters(params): Parameters<DailySummaryParams>,
    ) -> String {
        let date = match params.date.as_deref() {
            Some(raw) => match DevdayService::parse_date(raw) {
                Ok(d) => d,
                Err(e) => return serde_json::json!({ "error": e.to_string() }).to_string(),
            },
            None => self.service.today(),
        };

        let report = self.service.report(
            &format!("today {date}"),
            crate::aggregate::TimeRange::single_day(date),
            None,
            false,
        );
        let has_reflection = read_reflection(&self.service.paths, date).is_some();

        serde_json::json!({
            "date": date.to_string(),
            "has_reflection": has_reflection,
            "summary": report,
        })
        .to_string()
    }

    #[tool(description = "Get aggregated usage stats for range: today, month, year, or all.")]
    async fn get_usage_stats(&self, Parameters(params): Parameters<UsageStatsParams>) -> String {
        let harness_filter = params
            .harness
            .as_deref()
            .and_then(|s| HarnessKind::from_str(s).ok());
        match self
            .service
            .report_by_range_name(&params.range, harness_filter.as_ref())
        {
            Ok(report) => serde_json::to_string(&report).unwrap_or_else(|_| "{}".to_string()),
            Err(err) => serde_json::json!({ "error": err.to_string() }).to_string(),
        }
    }

    #[tool(
        description = "Save a daily reflection Markdown file. IMPORTANT: only call with user_confirmed=true after showing the draft to the user and receiving explicit approval."
    )]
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

        let date = match DevdayService::parse_date(&params.date) {
            Ok(d) => d,
            Err(e) => {
                return serde_json::json!({ "saved": false, "error": e.to_string() }).to_string();
            }
        };

        match save_reflection(
            &self.service.paths,
            &self.service.config,
            date,
            &params.content,
        ) {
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

pub fn run_mcp_server(
    paths: DevdayPaths,
    config: AppConfig,
    cost_mode: CostMode,
    tz_override: Option<&str>,
) -> Result<(), String> {
    let rt = tokio::runtime::Runtime::new()
        .map_err(|err| format!("failed to start tokio runtime: {err}"))?;
    let service = DevdayService::new(paths, config, cost_mode, tz_override);

    rt.block_on(async move {
        let server = DevdayMcpServer::new(service);
        let running = server
            .serve(rmcp::transport::io::stdio())
            .await
            .map_err(|err| format!("mcp serve error: {err}"))?;
        running
            .waiting()
            .await
            .map_err(|err| format!("mcp runtime error: {err}"))?;
        Ok(())
    })
}
