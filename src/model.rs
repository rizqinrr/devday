use serde::{Deserialize, Serialize};
use std::fmt;
use std::ops::AddAssign;
use std::str::FromStr;

#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum HarnessKind {
    Antigravity,
    ClaudeCode,
    #[serde(rename = "opencode")]
    OpenCode,
    Kiro,
    Codex,
    DeepSeek,
    GeminiCli,
    Copilot,
    Pi,
    Cursor,
    #[serde(untagged)]
    Custom(String),
}

impl HarnessKind {
    pub fn as_str(&self) -> &str {
        match self {
            HarnessKind::Antigravity => "antigravity",
            HarnessKind::ClaudeCode => "claude-code",
            HarnessKind::OpenCode => "opencode",
            HarnessKind::Kiro => "kiro",
            HarnessKind::Codex => "codex",
            HarnessKind::DeepSeek => "deepseek",
            HarnessKind::GeminiCli => "gemini-cli",
            HarnessKind::Copilot => "copilot",
            HarnessKind::Pi => "pi",
            HarnessKind::Cursor => "cursor",
            HarnessKind::Custom(name) => name.as_str(),
        }
    }
}

impl fmt::Display for HarnessKind {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for HarnessKind {
    type Err = std::convert::Infallible;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        let normalized = s.trim().to_ascii_lowercase();
        let kind = match normalized.as_str() {
            "antigravity" => HarnessKind::Antigravity,
            "claude-code" | "claude_code" | "claude" => HarnessKind::ClaudeCode,
            "opencode" | "open-code" => HarnessKind::OpenCode,
            "kiro" => HarnessKind::Kiro,
            "codex" => HarnessKind::Codex,
            "deepseek" | "dsh" | "deepseek-harness" => HarnessKind::DeepSeek,
            "gemini-cli" | "gemini" => HarnessKind::GeminiCli,
            "copilot" | "github-copilot" => HarnessKind::Copilot,
            "pi" | "pi-agent" => HarnessKind::Pi,
            "cursor" => HarnessKind::Cursor,
            other => HarnessKind::Custom(other.to_string()),
        };
        Ok(kind)
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct TokenCounts {
    pub input: u64,
    pub output: u64,
    pub cache_read: u64,
    pub cache_write: u64,
    pub reasoning: u64,
}

impl TokenCounts {
    pub fn total(&self) -> u64 {
        self.input
            .saturating_add(self.output)
            .saturating_add(self.cache_read)
            .saturating_add(self.cache_write)
            .saturating_add(self.reasoning)
    }

    pub fn is_zero(&self) -> bool {
        self.total() == 0
    }
}

impl AddAssign for TokenCounts {
    fn add_assign(&mut self, rhs: Self) {
        self.input = self.input.saturating_add(rhs.input);
        self.output = self.output.saturating_add(rhs.output);
        self.cache_read = self.cache_read.saturating_add(rhs.cache_read);
        self.cache_write = self.cache_write.saturating_add(rhs.cache_write);
        self.reasoning = self.reasoning.saturating_add(rhs.reasoning);
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum NativeCost {
    Usd {
        amount: f64,
    },
    Credits {
        main: f64,
        delegated: f64,
        auxiliary: f64,
    },
}

impl NativeCost {
    pub fn total_credits(&self) -> Option<f64> {
        match self {
            NativeCost::Credits {
                main,
                delegated,
                auxiliary,
            } => Some(main + delegated + auxiliary),
            NativeCost::Usd { .. } => None,
        }
    }

    pub fn usd(&self) -> Option<f64> {
        match self {
            NativeCost::Usd { amount } => Some(*amount),
            NativeCost::Credits { .. } => None,
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum CostMode {
    #[default]
    Auto,
    Calculate,
    Display,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum CostSource {
    Native,
    Estimated,
    Unavailable,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct EvaluatedCost {
    pub native_usd: Option<f64>,
    pub native_credits: Option<f64>,
    pub estimated_usd: Option<f64>,
    pub effective_usd: Option<f64>,
    pub source: CostSource,
}

impl Default for EvaluatedCost {
    fn default() -> Self {
        Self {
            native_usd: None,
            native_credits: None,
            estimated_usd: None,
            effective_usd: None,
            source: CostSource::Unavailable,
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct CodeChurn {
    pub additions: u64,
    pub deletions: u64,
    pub files: u64,
}

impl CodeChurn {
    pub fn is_zero(&self) -> bool {
        self.additions == 0 && self.deletions == 0 && self.files == 0
    }
}

impl AddAssign for CodeChurn {
    fn add_assign(&mut self, rhs: Self) {
        self.additions = self.additions.saturating_add(rhs.additions);
        self.deletions = self.deletions.saturating_add(rhs.deletions);
        self.files = self.files.saturating_add(rhs.files);
    }
}

#[derive(Debug, Clone)]
pub struct UsageEvent {
    pub harness: HarnessKind,
    pub timestamp: jiff::Timestamp,
    pub model: String,
    pub tokens: TokenCounts,
    pub native_cost: Option<NativeCost>,
    pub request_id: Option<String>,
    pub session_id: Option<String>,
    pub tool_names: Vec<String>,
    pub code_churn: CodeChurn,
    /// Local-only folder basename (e.g. "devday"). Never serialized to `PublicPayload`.
    pub local_project: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct CostTotals {
    pub native_usd: f64,
    pub native_credits: f64,
    pub estimated_usd: f64,
    pub effective_usd: f64,
    pub has_native_usd: bool,
    pub has_native_credits: bool,
    pub has_estimated_usd: bool,
}

impl CostTotals {
    pub fn add_evaluated(&mut self, eval: &EvaluatedCost) {
        if let Some(v) = eval.native_usd {
            self.native_usd += v;
            self.has_native_usd = true;
        }
        if let Some(v) = eval.native_credits {
            self.native_credits += v;
            self.has_native_credits = true;
        }
        if let Some(v) = eval.estimated_usd {
            self.estimated_usd += v;
            self.has_estimated_usd = true;
        }
        if let Some(v) = eval.effective_usd {
            self.effective_usd += v;
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HarnessSummary {
    pub harness: String,
    pub sessions: u64,
    pub events: u64,
    pub tokens: TokenCounts,
    pub costs: CostTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelSummary {
    pub model: String,
    pub events: u64,
    pub tokens: TokenCounts,
    pub costs: CostTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolSummary {
    pub tool: String,
    pub calls: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectSummary {
    pub project: String,
    pub sessions: u64,
    pub events: u64,
    pub tokens: TokenCounts,
    pub costs: CostTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActivityBucket {
    pub date: String,
    pub app_name: String,
    pub duration_secs: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailySummary {
    pub date: String,
    pub events: u64,
    pub tokens: TokenCounts,
    pub costs: CostTotals,
    pub by_harness: Vec<HarnessSummary>,
    pub by_model: Vec<ModelSummary>,
    pub by_app: Vec<ActivityBucket>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MonthlyPoint {
    pub month: String,
    pub tokens: u64,
    pub by_harness: std::collections::BTreeMap<String, u64>,
    pub estimated_usd: f64,
    pub native_credits: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsageReport {
    pub label: String,
    pub timezone: String,
    pub cost_mode: CostMode,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub sessions: u64,
    pub events: u64,
    pub tokens: TokenCounts,
    pub cache_hit_ratio: f64,
    pub code_churn: CodeChurn,
    pub hourly_tokens: [u64; 24],
    pub costs: CostTotals,
    pub by_harness: Vec<HarnessSummary>,
    pub by_model: Vec<ModelSummary>,
    pub top_tools: Vec<ToolSummary>,
    pub by_project: Vec<ProjectSummary>,
    pub daily: Vec<DailySummary>,
    pub by_app: Vec<ActivityBucket>,
    pub warnings_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WrappedSummary {
    pub year: i16,
    pub timezone: String,
    pub sessions: u64,
    pub events: u64,
    pub active_days: u32,
    pub longest_streak: u32,
    pub busiest_day: Option<String>,
    pub busiest_day_tokens: u64,
    pub peak_hour: Option<u8>,
    pub favorite_harness: Option<String>,
    pub top_model: Option<String>,
    pub cache_hit_ratio: f64,
    pub code_churn: CodeChurn,
    pub tokens: TokenCounts,
    pub costs: CostTotals,
    pub by_harness: Vec<HarnessSummary>,
    pub by_model: Vec<ModelSummary>,
    pub top_tools: Vec<ToolSummary>,
    pub top_apps: Vec<ActivityBucket>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicHarnessStat {
    pub harness: String,
    pub tokens: u64,
    pub native_credits: f64,
    pub estimated_usd: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicModelStat {
    pub model: String,
    pub tokens: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicAppStat {
    pub app: String,
    pub minutes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PublicDailyStat {
    pub date: String,
    pub by_harness: Vec<PublicHarnessStat>,
    pub by_model: Vec<PublicModelStat>,
    pub by_app: Vec<PublicAppStat>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PublicPayload {
    pub schema_version: u32,
    pub generated_at: String,
    pub handle: Option<String>,
    pub display_name: Option<String>,
    pub daily: Vec<PublicDailyStat>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn token_counts_total_and_add_assign() {
        let mut a = TokenCounts {
            input: 100,
            output: 50,
            cache_read: 25,
            cache_write: 10,
            reasoning: 15,
        };
        assert_eq!(a.total(), 200);
        let b = TokenCounts {
            input: 40,
            output: 10,
            cache_read: 0,
            cache_write: 0,
            reasoning: 5,
        };
        a += b;
        assert_eq!(a.total(), 255);
    }

    #[test]
    fn harness_kind_parses_aliases() {
        assert_eq!(
            "claude".parse::<HarnessKind>().unwrap(),
            HarnessKind::ClaudeCode
        );
        assert_eq!(
            "claude-code".parse::<HarnessKind>().unwrap(),
            HarnessKind::ClaudeCode
        );
        assert_eq!(
            "opencode".parse::<HarnessKind>().unwrap(),
            HarnessKind::OpenCode
        );
        assert_eq!("kiro".parse::<HarnessKind>().unwrap(), HarnessKind::Kiro);
    }
}
