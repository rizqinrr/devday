use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, project_basename};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, NativeCost, TokenCounts, UsageEvent};
use directories::BaseDirs;
use rusqlite::{Connection, OpenFlags};
use std::path::{Path, PathBuf};
use std::time::Duration;

pub struct OpenCodeAdapter;

impl OpenCodeAdapter {
    fn default_db_path() -> Option<PathBuf> {
        let base = BaseDirs::new()?;
        #[cfg(target_os = "macos")]
        {
            Some(
                base.home_dir()
                    .join("Library")
                    .join("Application Support")
                    .join("opencode")
                    .join("opencode.db"),
            )
        }
        #[cfg(not(target_os = "macos"))]
        {
            Some(base.data_local_dir().join("opencode").join("opencode.db"))
        }
    }
}

impl HarnessAdapter for OpenCodeAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::OpenCode
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let candidate = config
            .custom_log_paths
            .get("opencode")
            .cloned()
            .or_else(Self::default_db_path);

        match candidate {
            Some(p) if p.is_file() => vec![p],
            _ => Vec::new(),
        }
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
        let conn = match Connection::open_with_flags(path, flags) {
            Ok(c) => c,
            Err(err) => {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::OpenCode,
                    path: path.to_path_buf(),
                    line: 0,
                    message: format!("failed to open sqlite read-only: {err}"),
                });
                return out;
            }
        };

        let _ = conn.busy_timeout(Duration::from_millis(500));
        let _ = conn.execute_batch("PRAGMA query_only = ON;");

        if let Err(err) = query_session_v2(&conn, &mut out) {
            out.warnings.push(ParseWarning {
                harness: HarnessKind::OpenCode,
                path: path.to_path_buf(),
                line: 0,
                message: format!("sqlite query error: {err}"),
            });
        }

        out
    }
}

fn parse_model_field(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.starts_with('{')
        && let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed)
        && let Some(id) = val.get("id").and_then(|v| v.as_str())
        && !id.is_empty()
    {
        return id.to_string();
    }
    if trimmed.is_empty() {
        "unknown".to_string()
    } else {
        trimmed.to_string()
    }
}

fn query_session_v2(conn: &Connection, out: &mut AdapterParseResult) -> rusqlite::Result<()> {
    let sql = "
        SELECT
            id,
            COALESCE(model, 'unknown'),
            COALESCE(tokens_input, 0),
            COALESCE(tokens_output, 0),
            COALESCE(tokens_reasoning, 0),
            COALESCE(tokens_cache_read, 0),
            COALESCE(tokens_cache_write, 0),
            cost,
            time_created,
            directory,
            COALESCE(summary_additions, 0),
            COALESCE(summary_deletions, 0),
            COALESCE(summary_files, 0)
        FROM session_v2
    ";

    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], |row| {
        Ok((
            row.get::<_, Option<String>>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, i64>(2)?,
            row.get::<_, i64>(3)?,
            row.get::<_, i64>(4)?,
            row.get::<_, i64>(5)?,
            row.get::<_, i64>(6)?,
            row.get::<_, Option<f64>>(7)?,
            row.get::<_, i64>(8)?,
            row.get::<_, Option<String>>(9)?,
            row.get::<_, i64>(10)?,
            row.get::<_, i64>(11)?,
            row.get::<_, i64>(12)?,
        ))
    })?;

    for row in rows {
        let Ok((
            id,
            model_raw,
            input,
            output,
            reasoning,
            cache_read,
            cache_write,
            cost,
            time_created,
            directory,
            additions,
            deletions,
            files,
        )) = row
        else {
            continue;
        };

        let tokens = TokenCounts {
            input: input.max(0) as u64,
            output: output.max(0) as u64,
            reasoning: reasoning.max(0) as u64,
            cache_read: cache_read.max(0) as u64,
            cache_write: cache_write.max(0) as u64,
        };
        let native_cost = cost
            .filter(|&c| c > 0.0)
            .map(|amount| NativeCost::Usd { amount });
        if tokens.is_zero() && native_cost.is_none() {
            continue;
        }

        let ts = if time_created > 10_000_000_000 {
            jiff::Timestamp::from_millisecond(time_created)
        } else {
            jiff::Timestamp::from_second(time_created)
        };
        let Ok(timestamp) = ts else {
            continue;
        };

        let code_churn = CodeChurn {
            additions: additions.max(0) as u64,
            deletions: deletions.max(0) as u64,
            files: files.max(0) as u64,
        };

        out.events.push(UsageEvent {
            harness: HarnessKind::OpenCode,
            timestamp,
            model: parse_model_field(&model_raw),
            tokens,
            native_cost,
            request_id: id.clone(),
            session_id: id,
            tool_names: Vec::new(),
            code_churn,
            local_project: directory.as_deref().and_then(project_basename),
        });
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn queries_opencode_session_v2_schema_and_json_model() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "
            CREATE TABLE session_v2 (
                id TEXT PRIMARY KEY,
                model TEXT,
                tokens_input INTEGER,
                tokens_output INTEGER,
                tokens_reasoning INTEGER,
                tokens_cache_read INTEGER,
                tokens_cache_write INTEGER,
                cost REAL,
                time_created INTEGER,
                directory TEXT,
                summary_additions INTEGER,
                summary_deletions INTEGER,
                summary_files INTEGER
            );
            INSERT INTO session_v2 VALUES (
                's1',
                '{\"id\":\"glm-5.3-flash-free\",\"providerID\":\"opencode\"}',
                1000, 500, 200, 300, 50, 0.012, 1798761600000,
                '/home/user/devday', 120, 45, 4
            );
            INSERT INTO session_v2 VALUES (
                's2',
                'deepseek-chat',
                400, 100, 0, 0, 0, 0.0, 1798761600000,
                NULL, 0, 0, 0
            );
            ",
        )
        .unwrap();

        let mut out = AdapterParseResult::default();
        query_session_v2(&conn, &mut out).unwrap();
        assert_eq!(out.events.len(), 2);
        assert_eq!(out.events[0].model, "glm-5.3-flash-free");
        assert_eq!(out.events[0].tokens.total(), 2050);
        assert_eq!(
            out.events[0].native_cost,
            Some(NativeCost::Usd { amount: 0.012 })
        );
        assert_eq!(out.events[1].model, "deepseek-chat");
        assert_eq!(out.events[1].native_cost, None);
    }
}
