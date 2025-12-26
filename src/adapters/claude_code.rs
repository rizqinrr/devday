use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{
    AdapterParseResult, HarnessAdapter, ParseWarning, project_basename, walk_files_matching,
};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::path::{Path, PathBuf};

pub struct ClaudeCodeAdapter;

impl HarnessAdapter for ClaudeCodeAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::ClaudeCode
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let root = config
            .custom_log_paths
            .get("claude-code")
            .cloned()
            .or_else(|| BaseDirs::new().map(|b| b.home_dir().join(".claude").join("projects")));

        let Some(projects_dir) = root else {
            return Vec::new();
        };

        let mut paths = Vec::new();
        walk_files_matching(
            &projects_dir,
            &|p| p.extension().and_then(|e| e.to_str()) == Some("jsonl"),
            &mut paths,
        );
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        let session_id = path.file_stem().map(|s| s.to_string_lossy().into_owned());

        for_each_json_line(
            path,
            |_line_no, val| {
                let Some(message) = val.get("message") else {
                    return;
                };
                let Some(usage) = message.get("usage") else {
                    return;
                };

                let tokens = TokenCounts {
                    input: usage
                        .get("input_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    output: usage
                        .get("output_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_read: usage
                        .get("cache_read_input_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    cache_write: usage
                        .get("cache_creation_input_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                    reasoning: usage
                        .get("thinking_tokens")
                        .and_then(|v| v.as_u64())
                        .unwrap_or(0),
                };
                if tokens.is_zero() {
                    return;
                }

                let Some(ts) = val
                    .get("timestamp")
                    .and_then(|v| v.as_str())
                    .and_then(|s| s.parse::<jiff::Timestamp>().ok())
                else {
                    return;
                };

                let model = message
                    .get("model")
                    .and_then(|v| v.as_str())
                    .unwrap_or("unknown")
                    .to_string();

                let request_id = val
                    .get("requestId")
                    .or_else(|| message.get("id"))
                    .and_then(|v| v.as_str())
                    .map(str::to_string);

                let tool_names: Vec<String> = message
                    .get("content")
                    .and_then(|v| v.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter(|b| b.get("type").and_then(|v| v.as_str()) == Some("tool_use"))
                            .filter_map(|b| b.get("name").and_then(|v| v.as_str()))
                            .filter(|s| !s.is_empty())
                            .map(str::to_string)
                            .collect()
                    })
                    .unwrap_or_default();

                let local_project = val
                    .get("cwd")
                    .and_then(|v| v.as_str())
                    .and_then(project_basename);

                out.events.push(UsageEvent {
                    harness: HarnessKind::ClaudeCode,
                    timestamp: ts,
                    model,
                    tokens,
                    native_cost: None,
                    request_id,
                    session_id: session_id.clone(),
                    tool_names,
                    code_churn: CodeChurn::default(),
                    local_project,
                });
            },
            |line, message| {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::ClaudeCode,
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
    fn parses_claude_code_fixture_without_capturing_cwd_or_prompt() {
        let path = Path::new("tests/fixtures/claude_code_sample.jsonl");
        let res = ClaudeCodeAdapter.parse_path(path);
        // 3 assistant usage entries (2 share req-001, deduplicated in aggregate stage).
        assert_eq!(res.events.len(), 3);
        assert_eq!(res.warnings.len(), 0);
        assert_eq!(res.events[0].model, "claude-sonnet-4-20250514");
        assert_eq!(res.events[0].tokens.reasoning, 120);
        assert_eq!(res.events[0].tokens.cache_write, 200);
        assert_eq!(res.events[0].request_id.as_deref(), Some("req-001"));
    }
}
