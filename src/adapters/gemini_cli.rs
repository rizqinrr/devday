use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, walk_files_matching};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::fs;
use std::path::{Path, PathBuf};

/// Adapter for Gemini CLI sessions under `~/.gemini/tmp/<project>/chats/`.
/// Supports both legacy `session-*.json` files and newer `.jsonl` transcripts.
pub struct GeminiCliAdapter;

impl GeminiCliAdapter {
    fn base_dir(config: &AppConfig) -> Option<PathBuf> {
        config
            .custom_log_paths
            .get("gemini-cli")
            .cloned()
            .or_else(|| std::env::var_os("GEMINI_DATA_DIR").map(PathBuf::from))
            .or_else(|| BaseDirs::new().map(|b| b.home_dir().join(".gemini").join("tmp")))
    }
}

impl HarnessAdapter for GeminiCliAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::GeminiCli
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let Some(root) = Self::base_dir(config) else {
            return Vec::new();
        };
        let mut paths = Vec::new();
        walk_files_matching(
            &root,
            &|p| {
                let is_chat = p.components().any(|c| c.as_os_str() == "chats");
                let ext = p.extension().and_then(|e| e.to_str());
                is_chat && matches!(ext, Some("json" | "jsonl"))
            },
            &mut paths,
        );
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let Ok(raw) = fs::read_to_string(path) else {
                return out;
            };
            let val: serde_json::Value = match serde_json::from_str(&raw) {
                Ok(v) => v,
                Err(err) => {
                    out.warnings.push(ParseWarning {
                        harness: HarnessKind::GeminiCli,
                        path: path.to_path_buf(),
                        line: 0,
                        message: format!("invalid json: {err}"),
                    });
                    return out;
                }
            };
            if let Some(messages) = val.get("messages").and_then(|v| v.as_array()) {
                for (idx, msg) in messages.iter().enumerate() {
                    if let Some(ev) = extract_gemini_event(msg, path, idx + 1) {
                        out.events.push(ev);
                    }
                }
            } else if let Some(ev) = extract_gemini_event(&val, path, 0) {
                out.events.push(ev);
            }
            return out;
        }

        for_each_json_line(
            path,
            |line_no, val| {
                if let Some(ev) = extract_gemini_event(&val, path, line_no) {
                    out.events.push(ev);
                }
            },
            |line, message| {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::GeminiCli,
                    path: path.to_path_buf(),
                    line,
                    message,
                });
            },
        );
        out
    }
}

fn extract_gemini_event(
    val: &serde_json::Value,
    path: &Path,
    line_no: usize,
) -> Option<UsageEvent> {
    let tok = val.get("tokens")?;
    let tokens = TokenCounts {
        input: tok.get("input").and_then(|v| v.as_u64()).unwrap_or(0),
        output: tok.get("output").and_then(|v| v.as_u64()).unwrap_or(0),
        cache_read: tok.get("cached").and_then(|v| v.as_u64()).unwrap_or(0),
        cache_write: 0,
        reasoning: tok.get("thoughts").and_then(|v| v.as_u64()).unwrap_or(0),
    };
    if tokens.is_zero() {
        return None;
    }

    let ts = val
        .get("timestamp")
        .and_then(|v| v.as_str())
        .and_then(|s| s.parse::<jiff::Timestamp>().ok())?;
    let model = val
        .get("model")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("gemini-2.5-pro")
        .to_string();
    let req_id = val
        .get("id")
        .and_then(|v| v.as_str())
        .map(str::to_string)
        .or_else(|| {
            path.file_stem()
                .map(|s| format!("gemini:{}:{line_no}", s.to_string_lossy()))
        });

    let session_id = path.file_stem().map(|s| s.to_string_lossy().into_owned());
    Some(UsageEvent {
        harness: HarnessKind::GeminiCli,
        timestamp: ts,
        model,
        tokens,
        native_cost: None,
        request_id: req_id,
        session_id,
        tool_names: Vec::new(),
        code_churn: CodeChurn::default(),
        local_project: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_gemini_cli_session_json() {
        let path = Path::new("tests/fixtures/gemini_cli_sample.json");
        let res = GeminiCliAdapter.parse_path(path);
        assert_eq!(res.warnings.len(), 0);
        assert_eq!(res.events.len(), 1);
        assert_eq!(res.events[0].model, "gemini-2.5-pro");
        assert_eq!(res.events[0].tokens.reasoning, 120);
        assert_eq!(res.events[0].tokens.cache_read, 300);
    }
}
