use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, walk_files_matching};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::path::{Path, PathBuf};

pub struct CodexAdapter;

impl CodexAdapter {
    fn base_dir(config: &AppConfig) -> Option<PathBuf> {
        config
            .custom_log_paths
            .get("codex")
            .cloned()
            .or_else(|| std::env::var_os("CODEX_HOME").map(PathBuf::from))
            .or_else(|| BaseDirs::new().map(|b| b.home_dir().join(".codex")))
    }
}

impl HarnessAdapter for CodexAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::Codex
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let Some(root) = Self::base_dir(config) else {
            return Vec::new();
        };
        let mut paths = Vec::new();
        for sub in ["sessions", "archived_sessions"] {
            let dir = root.join(sub);
            if dir.is_dir() {
                walk_files_matching(
                    &dir,
                    &|p| p.extension().and_then(|e| e.to_str()) == Some("jsonl"),
                    &mut paths,
                );
            }
        }
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        let mut current_model = "codex-default".to_string();
        let mut prev_total: Option<TokenCounts> = None;

        for_each_json_line(
            path,
            |line_no, val| {
                let payload = val.get("payload");
                // Capture model from turn_context or session_meta updates.
                if let Some(m) = payload
                    .and_then(|p| p.get("model"))
                    .or_else(|| val.get("model"))
                    .and_then(|v| v.as_str())
                    && !m.is_empty()
                {
                    current_model = m.to_string();
                }

                let is_token_count = payload.and_then(|p| p.get("type")).and_then(|v| v.as_str())
                    == Some("token_count");
                if !is_token_count {
                    return;
                }

                let Some(ts) = val
                    .get("timestamp")
                    .and_then(|v| v.as_str())
                    .and_then(|s| s.parse::<jiff::Timestamp>().ok())
                else {
                    return;
                };

                let Some(info) = payload.and_then(|p| p.get("info")) else {
                    return;
                };

                let tokens = if let Some(last) = info.get("last_token_usage") {
                    extract_codex_tokens(last)
                } else if let Some(total) = info.get("total_token_usage") {
                    let cur = extract_codex_tokens(total);
                    let delta = match prev_total {
                        Some(prev) => diff_tokens(cur, prev),
                        None => cur,
                    };
                    prev_total = Some(cur);
                    delta
                } else {
                    return;
                };

                if let Some(total) = info.get("total_token_usage") {
                    prev_total = Some(extract_codex_tokens(total));
                }

                if tokens.is_zero() {
                    return;
                }

                let req_id = val
                    .get("id")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .or_else(|| {
                        let name = path.file_stem()?.to_string_lossy();
                        Some(format!("codex:{name}:{line_no}"))
                    });

                let sess = path.file_stem().map(|s| s.to_string_lossy().into_owned());
                out.events.push(UsageEvent {
                    harness: HarnessKind::Codex,
                    timestamp: ts,
                    model: current_model.clone(),
                    tokens,
                    native_cost: None,
                    request_id: req_id,
                    session_id: sess,
                    tool_names: Vec::new(),
                    code_churn: CodeChurn::default(),
                    local_project: None,
                });
            },
            |line, message| {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::Codex,
                    path: path.to_path_buf(),
                    line,
                    message,
                });
            },
        );

        out
    }
}

fn extract_codex_tokens(obj: &serde_json::Value) -> TokenCounts {
    let raw_input = obj
        .get("input_tokens")
        .and_then(|v| v.as_u64())
        .unwrap_or(0);
    let cache_read = obj
        .get("cached_input_tokens")
        .and_then(|v| v.as_u64())
        .unwrap_or(0);
    let cache_write = obj
        .get("cache_write_tokens")
        .and_then(|v| v.as_u64())
        .unwrap_or(0);
    let output = obj
        .get("output_tokens")
        .and_then(|v| v.as_u64())
        .unwrap_or(0);
    let reasoning = obj
        .get("reasoning_output_tokens")
        .and_then(|v| v.as_u64())
        .unwrap_or(0);

    TokenCounts {
        input: raw_input.saturating_sub(cache_read),
        output,
        cache_read,
        cache_write,
        reasoning,
    }
}

fn diff_tokens(cur: TokenCounts, prev: TokenCounts) -> TokenCounts {
    TokenCounts {
        input: cur.input.saturating_sub(prev.input),
        output: cur.output.saturating_sub(prev.output),
        cache_read: cur.cache_read.saturating_sub(prev.cache_read),
        cache_write: cur.cache_write.saturating_sub(prev.cache_write),
        reasoning: cur.reasoning.saturating_sub(prev.reasoning),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn computes_cumulative_deltas_and_tracks_model() {
        let path = Path::new("tests/fixtures/codex_sample.jsonl");
        let res = CodexAdapter.parse_path(path);
        assert_eq!(res.events.len(), 2);
        assert_eq!(res.events[0].model, "o4-mini");
        assert_eq!(res.events[0].tokens.input, 80); // 100 - 20 cached
        assert_eq!(res.events[0].tokens.cache_read, 20);
        assert_eq!(res.events[1].tokens.input, 100); // delta (250-70) - (100-20)
        assert_eq!(res.events[1].tokens.cache_read, 50); // delta 70 - 20
        assert_eq!(res.events[1].tokens.output, 30); // delta 80 - 50
    }
}
