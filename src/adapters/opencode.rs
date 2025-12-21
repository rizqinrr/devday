use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning};
use crate::config::AppConfig;
use crate::model::{HarnessKind, NativeCost, TokenCounts, UsageEvent};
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
            return Some(
                base.home_dir()
                    .join("Library")
                    .join("Application Support")
                    .join("opencode")
                    .join("opencode.db"),
            );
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

        if let Err(err) = query_connection(&conn, path, &mut out) {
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

fn query_connection(
    conn: &Connection,
    path: &Path,
    out: &mut AdapterParseResult,
) -> rusqlite::Result<()> {
    let sql = "
        SELECT
            m.id,
            m.session_id,
            COALESCE(m.model, s.model, 'unknown'),
            COALESCE(m.tokens_input, 0),
            COALESCE(m.tokens_output, 0),
            COALESCE(m.tokens_reasoning, 0),
            COALESCE(m.tokens_cache_read, 0),
            COALESCE(m.tokens_cache_write, 0),
            m.cost,
            m.time_created
        FROM session_message m
        LEFT JOIN session_v2 s ON s.id = m.session_id
    ";

    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], |row| {
        let id: Option<String> = row.get(0)?;
        let session_id: Option<String> = row.get(1)?;
        let model: String = row.get(2)?;
        let input: i64 = row.get(3)?;
        let output: i64 = row.get(4)?;
        let reasoning: i64 = row.get(5)?;
        let cache_read: i64 = row.get(6)?;
        let cache_write: i64 = row.get(7)?;
        let cost: Option<f64> = row.get(8)?;
        let time_created: i64 = row.get(9)?;
        Ok((
            id,
            session_id,
            model,
            input,
            output,
            reasoning,
            cache_read,
            cache_write,
            cost,
            time_created,
        ))
    })?;

    for row in rows {
        let Ok((
            id,
            session_id,
            model,
            input,
            output,
            reasoning,
            cache_read,
            cache_write,
            cost,
            time_created,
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
        if tokens.is_zero() && cost.is_none() {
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

        out.events.push(UsageEvent {
            harness: HarnessKind::OpenCode,
            timestamp,
            model,
            tokens,
            native_cost: cost.map(|amount| NativeCost::Usd { amount }),
            session_id,
            request_id: id,
            source_file: Some(path.display().to_string()),
        });
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn queries_opencode_schema_in_memory() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "
            CREATE TABLE session_v2 (id TEXT PRIMARY KEY, model TEXT, directory TEXT);
            CREATE TABLE session_message (
                id TEXT PRIMARY KEY,
                session_id TEXT,
                model TEXT,
                tokens_input INTEGER,
                tokens_output INTEGER,
                tokens_reasoning INTEGER,
                tokens_cache_read INTEGER,
                tokens_cache_write INTEGER,
                cost REAL,
                time_created INTEGER
            );
            INSERT INTO session_v2 VALUES ('s1', 'deepseek-chat', '/secret/dir');
            INSERT INTO session_message VALUES ('m1', 's1', NULL, 1000, 500, 200, 300, 50, 0.012, 1798761600000);
            ",
        )
        .unwrap();

        let mut out = AdapterParseResult::default();
        query_connection(&conn, Path::new(":memory:"), &mut out).unwrap();
        assert_eq!(out.events.len(), 1);
        assert_eq!(out.events[0].model, "deepseek-chat");
        assert_eq!(out.events[0].tokens.total(), 2050);
        assert_eq!(out.events[0].native_cost, Some(NativeCost::Usd { amount: 0.012 }));
    }
}
