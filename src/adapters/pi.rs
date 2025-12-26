use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, walk_files_matching};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, NativeCost, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::path::{Path, PathBuf};

/// Adapter for Pi (`pi-agent`) JSONL sessions under `~/.pi/agent/sessions/`.
pub struct PiAdapter;

impl PiAdapter {
    fn base_dir(config: &AppConfig) -> Option<PathBuf> {
        config
            .custom_log_paths
            .get("pi")
            .cloned()
            .or_else(|| std::env::var_os("PI_AGENT_DIR").map(PathBuf::from))
            .or_else(|| {
                BaseDirs::new().map(|b| b.home_dir().join(".pi").join("agent").join("sessions"))
            })
    }
}

impl HarnessAdapter for PiAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::Pi
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let Some(root) = Self::base_dir(config) else {
            return Vec::new();
        };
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
                let msg = val.get("message").unwrap_or(&val);
                let Some(usage) = msg.get("usage") else {
                    return;
                };
                let tokens = TokenCounts {
                    input: usage
                        .get("input")
                        .or_else(|| usage.get("input_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    output: usage
                        .get("output")
                        .or_else(|| usage.get("output_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_read: usage
                        .get("cacheRead")
                        .or_else(|| usage.get("cache_read_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_write: usage
                        .get("cacheWrite")
                        .or_else(|| usage.get("cache_write_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    reasoning: usage
                        .get("reasoning")
                        .or_else(|| usage.get("reasoning_tokens"))
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                };
                if tokens.is_zero() {
                    return;
                }

                let Some(ts) = val
                    .get("timestamp")
                    .or_else(|| msg.get("timestamp"))
                    .and_then(|v| v.as_str())
                    .and_then(|s| s.parse::<jiff::Timestamp>().ok())
                else {
                    return;
                };

                let model = msg
                    .get("model")
                    .or_else(|| val.get("model"))
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .unwrap_or("pi-default")
                    .to_string();

                let native_cost = usage
                    .get("cost")
                    .and_then(|c| c.get("total").or(Some(c)))
                    .and_then(|v| v.as_f64())
                    .filter(|&c| c > 0.0)
                    .map(|amount| NativeCost::Usd { amount });

                let req_id = val
                    .get("id")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .or_else(|| {
                        path.file_stem()
                            .map(|s| format!("pi:{}:{line_no}", s.to_string_lossy()))
                    });

                let session_id = path.file_stem().map(|s| s.to_string_lossy().into_owned());
                out.events.push(UsageEvent {
                    harness: HarnessKind::Pi,
                    timestamp: ts,
                    model,
                    tokens,
                    native_cost,
                    request_id: req_id,
                    session_id,
                    tool_names: Vec::new(),
                    code_churn: CodeChurn::default(),
                    local_project: None,
                });
            },
            |line, message| {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::Pi,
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
    fn parses_pi_agent_jsonl() {
        let path = Path::new("tests/fixtures/pi_sample.jsonl");
        let res = PiAdapter.parse_path(path);
        assert_eq!(res.warnings.len(), 0);
        assert_eq!(res.events.len(), 1);
        assert_eq!(res.events[0].model, "claude-sonnet-4");
        assert_eq!(res.events[0].tokens.cache_read, 500);
        assert_eq!(
            res.events[0].native_cost,
            Some(NativeCost::Usd { amount: 0.025 })
        );
    }
}
