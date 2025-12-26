use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, walk_files_matching};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, TokenCounts, UsageEvent};
use directories::BaseDirs;
use rusqlite::{Connection, OpenFlags};
use std::path::{Path, PathBuf};
use std::time::Duration;

/// Read-only adapter for Cursor chat store SQLite databases (`~/.cursor/chats/*/*/store.db`).
/// Extracts only aggregate token counts and model metadata; prompt blobs are ignored.
pub struct CursorAdapter;

impl CursorAdapter {
    fn base_dir(config: &AppConfig) -> Option<PathBuf> {
        config
            .custom_log_paths
            .get("cursor")
            .cloned()
            .or_else(|| BaseDirs::new().map(|b| b.home_dir().join(".cursor").join("chats")))
    }
}

impl HarnessAdapter for CursorAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::Cursor
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let Some(root) = Self::base_dir(config) else {
            return Vec::new();
        };
        let mut paths = Vec::new();
        walk_files_matching(
            &root,
            &|p| p.file_name().and_then(|n| n.to_str()) == Some("store.db"),
            &mut paths,
        );
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
        let conn = match Connection::open_with_flags(path, flags) {
            Ok(c) => c,
            Err(err) => {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::Cursor,
                    path: path.to_path_buf(),
                    line: 0,
                    message: format!("failed to open cursor store read-only: {err}"),
                });
                return out;
            }
        };
        let _ = conn.busy_timeout(Duration::from_millis(500));
        let _ = conn.execute_batch("PRAGMA query_only = ON;");

        if let Err(err) = query_meta(&conn, path, &mut out) {
            out.warnings.push(ParseWarning {
                harness: HarnessKind::Cursor,
                path: path.to_path_buf(),
                line: 0,
                message: format!("cursor sqlite schema mismatch: {err}"),
            });
        }
        out
    }
}

fn query_meta(
    conn: &Connection,
    path: &Path,
    out: &mut AdapterParseResult,
) -> rusqlite::Result<()> {
    let mut stmt = conn.prepare("SELECT value FROM meta WHERE key = 'usage' OR key = '0'")?;
    let rows = stmt.query_map([], |row| row.get::<_, String>(0))?;
    for (idx, row) in rows.enumerate() {
        let Ok(raw) = row else { continue };
        let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) else {
            continue;
        };
        let usage = val.get("usage").unwrap_or(&val);
        let tokens = TokenCounts {
            input: usage
                .get("inputTokens")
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
                .and_then(|v| v.as_u64())
                .unwrap_or(0),
            cache_write: usage
                .get("cacheWriteTokens")
                .and_then(|v| v.as_u64())
                .unwrap_or(0),
            reasoning: 0,
        };
        if tokens.is_zero() {
            continue;
        }
        let ts = val
            .get("createdAt")
            .and_then(|v| v.as_i64())
            .and_then(|ms| {
                if ms > 10_000_000_000 {
                    jiff::Timestamp::from_millisecond(ms).ok()
                } else {
                    jiff::Timestamp::from_second(ms).ok()
                }
            })
            .unwrap_or(jiff::Timestamp::UNIX_EPOCH);
        let model = val
            .get("model")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .unwrap_or("cursor-default")
            .to_string();
        let req_id = path
            .parent()
            .and_then(|p| p.file_name())
            .map(|s| format!("cursor:{}:{idx}", s.to_string_lossy()));

        let session_id = path
            .parent()
            .and_then(|p| p.file_name())
            .map(|s| s.to_string_lossy().into_owned());
        out.events.push(UsageEvent {
            harness: HarnessKind::Cursor,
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
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn queries_cursor_meta_table_in_memory() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
             INSERT INTO meta VALUES ('usage', '{\"model\":\"claude-sonnet-4\",\"createdAt\":1798761600000,\"usage\":{\"inputTokens\":900,\"outputTokens\":200,\"cacheReadTokens\":100}}');",
        )
        .unwrap();
        let mut out = AdapterParseResult::default();
        query_meta(&conn, Path::new("/tmp/s1/store.db"), &mut out).unwrap();
        assert_eq!(out.events.len(), 1);
        assert_eq!(out.events[0].tokens.total(), 1200);
        assert_eq!(out.events[0].model, "claude-sonnet-4");
    }
}
