use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, walk_files_matching};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, NativeCost, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::path::{Path, PathBuf};

pub struct KiroAdapter;

impl HarnessAdapter for KiroAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::Kiro
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let root = config
            .custom_log_paths
            .get("kiro")
            .cloned()
            .or_else(|| BaseDirs::new().map(|b| b.home_dir().join(".kiro").join("sessions")));

        let Some(sessions_dir) = root else {
            return Vec::new();
        };

        let mut paths = Vec::new();
        walk_files_matching(
            &sessions_dir,
            &|p| p.file_name().and_then(|n| n.to_str()) == Some("messages.jsonl"),
            &mut paths,
        );
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        let session_id = path
            .parent()
            .and_then(|p| p.file_name())
            .map(|s| s.to_string_lossy().into_owned());

        for_each_json_line(
            path,
            |line_no, val| {
                let payload = val.get("payload");
                let is_usage_summary = payload.and_then(|p| p.get("type")).and_then(|v| v.as_str())
                    == Some("usage_summary");
                if !is_usage_summary {
                    return;
                }

                let Some(ts) = val
                    .get("timestamp")
                    .and_then(|v| v.as_str())
                    .and_then(|s| s.parse::<jiff::Timestamp>().ok())
                else {
                    return;
                };

                let meta = val.get("session_metadata");
                let native_cost = meta
                    .and_then(|m| m.get("creditSplit"))
                    .map(|cs| NativeCost::Credits {
                        main: cs.get("main").and_then(|v| v.as_f64()).unwrap_or(0.0),
                        delegated: cs.get("delegated").and_then(|v| v.as_f64()).unwrap_or(0.0),
                        auxiliary: cs.get("auxiliary").and_then(|v| v.as_f64()).unwrap_or(0.0),
                    })
                    .or_else(|| sum_prompt_turn_credits(payload));

                let usage = payload.and_then(|p| p.get("usage"));
                let tokens = TokenCounts {
                    input: usage
                        .and_then(|u| u.get("input_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    output: usage
                        .and_then(|u| u.get("output_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_read: usage
                        .and_then(|u| u.get("cache_read_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_write: usage
                        .and_then(|u| u.get("cache_write_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    reasoning: usage
                        .and_then(|u| u.get("reasoning_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                };

                let model = meta
                    .and_then(|m| m.get("model"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("kiro-default")
                    .to_string();

                let req_id = val
                    .get("id")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .or_else(|| session_id.as_deref().map(|s| format!("kiro:{s}:{line_no}")));

                let tool_names = extract_kiro_used_tools(payload);

                out.events.push(UsageEvent {
                    harness: HarnessKind::Kiro,
                    timestamp: ts,
                    model,
                    tokens,
                    native_cost,
                    request_id: req_id,
                    session_id: session_id.clone(),
                    tool_names,
                    code_churn: CodeChurn::default(),
                    local_project: None,
                });
            },
            |line, message| {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::Kiro,
                    path: path.to_path_buf(),
                    line,
                    message,
                });
            },
        );

        out
    }
}

fn extract_kiro_used_tools(payload: Option<&serde_json::Value>) -> Vec<String> {
    let Some(summaries) = payload
        .and_then(|p| p.get("promptTurnSummaries"))
        .and_then(|v| v.as_array())
    else {
        return Vec::new();
    };
    let mut tools = Vec::new();
    for entry in summaries {
        if let Some(arr) = entry.get("usedTools").and_then(|v| v.as_array()) {
            for t in arr {
                if let Some(name) = t.as_str()
                    && !name.is_empty()
                {
                    tools.push(name.to_string());
                }
            }
        }
    }
    tools
}

fn sum_prompt_turn_credits(payload: Option<&serde_json::Value>) -> Option<NativeCost> {
    let summaries = payload?.get("promptTurnSummaries")?.as_array()?;
    let mut total = 0.0f64;
    let mut found = false;
    for entry in summaries {
        let unit = entry.get("unit").and_then(|v| v.as_str()).unwrap_or("");
        if unit.eq_ignore_ascii_case("credit")
            && let Some(usage) = entry.get("usage").and_then(|v| v.as_f64())
        {
            total += usage;
            found = true;
        }
    }
    found.then_some(NativeCost::Credits {
        main: total,
        delegated: 0.0,
        auxiliary: 0.0,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_kiro_credit_split_fixture() {
        let path = Path::new("tests/fixtures/kiro_sample.jsonl");
        let res = KiroAdapter.parse_path(path);
        assert_eq!(res.events.len(), 2);
        let first_credits = res.events[0]
            .native_cost
            .and_then(|c| c.total_credits())
            .unwrap();
        assert!((first_credits - 1.85).abs() < 1e-6);
        assert_eq!(res.events[1].model, "claude-sonnet-4");
    }

    #[test]
    fn parses_prompt_turn_summaries_credits() {
        let payload = serde_json::json!({
            "type": "usage_summary",
            "promptTurnSummaries": [
                { "unit": "credit", "usage": 1.25 },
                { "unit": "credit", "usage": 0.50 }
            ]
        });
        let cost = sum_prompt_turn_credits(Some(&payload)).unwrap();
        assert!((cost.total_credits().unwrap() - 1.75).abs() < 1e-6);
    }
}
