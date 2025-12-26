use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, walk_files_matching};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::fs;
use std::path::{Path, PathBuf};

/// Adapter for DeepSeek Harness (`dsh`).
///
/// Matches the upstream `@deepseek-ai/dsh-session-projection-cache` format:
/// `storages/session_projcache/sessions/*.json` with
/// `{ identity: { createdAt, ... }, rows: { tokenUsage: { val: { totals: { ... } } } } }`.
/// Also supports uncompressed `sessions/**/*.jsonl` files as a fallback, avoiding native zstd deps.
pub struct DeepSeekAdapter;

impl DeepSeekAdapter {
    fn base_dirs(config: &AppConfig) -> Vec<PathBuf> {
        if let Some(custom) = config.custom_log_paths.get("deepseek") {
            return vec![custom.clone()];
        }
        let mut dirs = Vec::new();
        if let Some(env_home) = std::env::var_os("DSH_HOME") {
            dirs.push(PathBuf::from(env_home));
        }
        if let Some(base) = BaseDirs::new() {
            dirs.push(base.home_dir().join(".dsh"));
            dirs.push(base.data_local_dir().join("dsh"));
        }
        dirs
    }
}

impl HarnessAdapter for DeepSeekAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::DeepSeek
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let mut paths = Vec::new();
        for root in Self::base_dirs(config) {
            let projcache = root
                .join("storages")
                .join("session_projcache")
                .join("sessions");
            if projcache.is_dir() {
                walk_files_matching(
                    &projcache,
                    &|p| p.extension().and_then(|e| e.to_str()) == Some("json"),
                    &mut paths,
                );
            }
            let sessions = root.join("sessions");
            if sessions.is_dir() {
                walk_files_matching(
                    &sessions,
                    &|p| p.extension().and_then(|e| e.to_str()) == Some("jsonl"),
                    &mut paths,
                );
            }
        }
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            return parse_projection_cache_json(path);
        }
        parse_uncompressed_jsonl(path)
    }
}

fn parse_projection_cache_json(path: &Path) -> AdapterParseResult {
    let mut out = AdapterParseResult::default();
    let raw = match fs::read_to_string(path) {
        Ok(s) => s,
        Err(err) => {
            out.warnings.push(ParseWarning {
                harness: HarnessKind::DeepSeek,
                path: path.to_path_buf(),
                line: 0,
                message: format!("failed to read projection cache: {err}"),
            });
            return out;
        }
    };
    let val: serde_json::Value = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(err) => {
            out.warnings.push(ParseWarning {
                harness: HarnessKind::DeepSeek,
                path: path.to_path_buf(),
                line: 0,
                message: format!("invalid json: {err}"),
            });
            return out;
        }
    };

    if let Some(ev) = extract_dsh_event(&val, path, 0) {
        out.events.push(ev);
    }
    out
}

fn parse_uncompressed_jsonl(path: &Path) -> AdapterParseResult {
    let mut out = AdapterParseResult::default();
    for_each_json_line(
        path,
        |line_no, val| {
            if let Some(ev) = extract_dsh_event(&val, path, line_no) {
                out.events.push(ev);
            }
        },
        |line, message| {
            out.warnings.push(ParseWarning {
                harness: HarnessKind::DeepSeek,
                path: path.to_path_buf(),
                line,
                message,
            });
        },
    );
    out
}

fn extract_dsh_event(val: &serde_json::Value, path: &Path, line_no: usize) -> Option<UsageEvent> {
    // Upstream `session_projcache` layout: rows.tokenUsage.val.totals
    let projcache_totals = val
        .get("rows")
        .and_then(|r| r.get("tokenUsage"))
        .and_then(|t| t.get("val"))
        .and_then(|v| v.get("totals"));

    let usage = projcache_totals
        .or_else(|| val.get("usage"))
        .or_else(|| val.get("tokenUsage"))
        .or_else(|| val.get("payload").and_then(|p| p.get("usage")))
        .unwrap_or(val);

    let tokens = TokenCounts {
        input: usage
            .get("uncachedInputTokens")
            .or_else(|| usage.get("input_tokens"))
            .and_then(|v| v.as_u64())
            .unwrap_or(0),
        output: usage
            .get("outputTokens")
            .or_else(|| usage.get("output_tokens"))
            .and_then(|v| v.as_u64())
            .unwrap_or(0),
        cache_read: usage
            .get("cacheReadTokens")
            .or_else(|| usage.get("cache_read_tokens"))
            .and_then(|v| v.as_u64())
            .unwrap_or(0),
        cache_write: usage
            .get("cacheWriteTokens")
            .or_else(|| usage.get("cache_write_tokens"))
            .and_then(|v| v.as_u64())
            .unwrap_or(0),
        reasoning: usage
            .get("reasoningTokens")
            .or_else(|| usage.get("reasoning_tokens"))
            .and_then(|v| v.as_u64())
            .unwrap_or(0),
    };
    if tokens.is_zero() {
        return None;
    }

    // Intentionally never reads `identity.cwd` (Zero-PII).
    let ts = val
        .get("identity")
        .and_then(|id| id.get("createdAt"))
        .or_else(|| val.get("updatedAt"))
        .or_else(|| val.get("createdAt"))
        .or_else(|| val.get("timestamp"))
        .and_then(parse_timestamp)?;

    let model = val
        .get("model")
        .or_else(|| val.get("payload").and_then(|p| p.get("model")))
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("deepseek-chat")
        .to_string();

    let session_id = val
        .get("sessionId")
        .or_else(|| val.get("id"))
        .and_then(|v| v.as_str())
        .map(str::to_string)
        .or_else(|| path.file_stem().map(|s| s.to_string_lossy().into_owned()));

    let request_id = session_id.as_deref().map(|id| {
        if line_no == 0 {
            format!("dsh:{id}")
        } else {
            format!("dsh:{id}:{line_no}")
        }
    });

    Some(UsageEvent {
        harness: HarnessKind::DeepSeek,
        timestamp: ts,
        model,
        tokens,
        native_cost: None,
        request_id,
        session_id,
        tool_names: Vec::new(),
        code_churn: CodeChurn::default(),
        local_project: None,
    })
}

fn parse_timestamp(v: &serde_json::Value) -> Option<jiff::Timestamp> {
    if let Some(s) = v.as_str() {
        return s.parse::<jiff::Timestamp>().ok();
    }
    if let Some(n) = v.as_i64() {
        return if n > 10_000_000_000 {
            jiff::Timestamp::from_millisecond(n).ok()
        } else {
            jiff::Timestamp::from_second(n).ok()
        };
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_upstream_deepseek_projection_cache_fixture() {
        let path = Path::new("tests/fixtures/deepseek_session_cache.json");
        let res = DeepSeekAdapter.parse_path(path);
        assert_eq!(res.warnings.len(), 0);
        assert_eq!(res.events.len(), 1);
        assert_eq!(res.events[0].model, "deepseek-chat");
        assert_eq!(res.events[0].tokens.input, 1200);
        assert_eq!(res.events[0].tokens.cache_read, 4800);
        assert_eq!(res.events[0].tokens.cache_write, 300);
        assert_eq!(res.events[0].tokens.output, 650);
    }
}
