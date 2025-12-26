use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, walk_files_matching};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::path::{Path, PathBuf};

/// Adapter for GitHub Copilot CLI logs (`~/.copilot/session-state/*/events.jsonl`).
pub struct CopilotAdapter;

impl CopilotAdapter {
    fn base_dir(config: &AppConfig) -> Option<PathBuf> {
        config
            .custom_log_paths
            .get("copilot")
            .cloned()
            .or_else(|| std::env::var_os("COPILOT_OTEL_FILE_EXPORTER_PATH").map(PathBuf::from))
            .or_else(|| {
                std::env::var_os("COPILOT_HOME").map(|p| PathBuf::from(p).join("session-state"))
            })
            .or_else(|| {
                BaseDirs::new().map(|b| b.home_dir().join(".copilot").join("session-state"))
            })
    }
}

impl HarnessAdapter for CopilotAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::Copilot
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let Some(root) = Self::base_dir(config) else {
            return Vec::new();
        };
        if root.is_file() {
            return vec![root];
        }
        let mut paths = Vec::new();
        walk_files_matching(
            &root,
            &|p| p.extension().and_then(|e| e.to_str()) == Some("jsonl"),
            &mut paths,
        );
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        for_each_json_line(
            path,
            |line_no, val| {
                let data = val.get("data").unwrap_or(&val);
                let usage = data.get("usage").or_else(|| val.get("usage"));
                let Some(u) = usage else {
                    return;
                };
                let tokens = TokenCounts {
                    input: u
                        .get("input_tokens")
                        .or_else(|| u.get("prompt_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    output: u
                        .get("output_tokens")
                        .or_else(|| u.get("completion_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_read: u
                        .get("cache_read_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_write: u
                        .get("cache_write_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    reasoning: u
                        .get("reasoning_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                };
                if tokens.is_zero() {
                    return;
                }

                let Some(ts) = val
                    .get("timestamp")
                    .or_else(|| data.get("timestamp"))
                    .and_then(|v| v.as_str())
                    .and_then(|s| s.parse::<jiff::Timestamp>().ok())
                else {
                    return;
                };

                let model = data
                    .get("model")
                    .or_else(|| val.get("model"))
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .unwrap_or("copilot-default")
                    .to_string();

                let req_id = val
                    .get("id")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .or_else(|| {
                        path.parent()
                            .and_then(|p| p.file_name())
                            .map(|s| format!("copilot:{}:{line_no}", s.to_string_lossy()))
                    });

                let session_id = path
                    .parent()
                    .and_then(|p| p.file_name())
                    .map(|s| s.to_string_lossy().into_owned());
                out.events.push(UsageEvent {
                    harness: HarnessKind::Copilot,
                    timestamp: ts,
                    model,
                    tokens,
                    native_cost: None,
                    request_id: req_id,
                    session_id,
                    tool_names: Vec::new(),
                    code_churn: CodeChurn::default(),
                    local_project: None,
                });
            },
            |line, message| {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::Copilot,
                    path: path.to_path_buf(),
                    line,
                    message,
                });
            },
        );
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_copilot_events_jsonl() {
        let path = Path::new("tests/fixtures/copilot_sample.jsonl");
        let res = CopilotAdapter.parse_path(path);
        assert_eq!(res.warnings.len(), 0);
        assert_eq!(res.events.len(), 1);
        assert_eq!(res.events[0].model, "gpt-4.1");
        assert_eq!(res.events[0].tokens.total(), 1350);
    }
}
