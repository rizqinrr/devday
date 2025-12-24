use crate::aggregate::TimeRange;
use crate::model::ActivityBucket;
use jiff::civil::Date;
use rusqlite::{Connection, OpenFlags, params};
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::time::Duration;

pub fn open_rw(path: &Path) -> rusqlite::Result<Connection> {
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let conn = Connection::open(path)?;
    let _ = conn.busy_timeout(Duration::from_millis(500));
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        CREATE TABLE IF NOT EXISTS daily_app_activity (
            date TEXT NOT NULL,
            app_name TEXT NOT NULL,
            duration_secs INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY (date, app_name)
        );
        ",
    )?;
    Ok(conn)
}

pub fn flush_buckets(
    conn: &Connection,
    buckets: &HashMap<(Date, String), u64>,
    now_unix: i64,
) -> rusqlite::Result<usize> {
    if buckets.is_empty() {
        return Ok(0);
    }
    let tx = conn.unchecked_transaction()?;
    let mut written = 0usize;
    {
        let mut stmt = tx.prepare(
            "
            INSERT INTO daily_app_activity (date, app_name, duration_secs, updated_at)
            VALUES (?1, ?2, ?3, ?4)
            ON CONFLICT(date, app_name) DO UPDATE SET
                duration_secs = duration_secs + excluded.duration_secs,
                updated_at = excluded.updated_at
            ",
        )?;
        for ((date, app_name), secs) in buckets {
            if *secs == 0 {
                continue;
            }
            stmt.execute(params![date.to_string(), app_name, *secs as i64, now_unix])?;
            written += 1;
        }
    }
    tx.commit()?;
    Ok(written)
}

/// Reads activity buckets in strictly read-only mode. Returns empty if DB does not exist.
pub fn query_activity_range(path: &Path, range: TimeRange) -> Vec<ActivityBucket> {
    if !path.is_file() {
        return Vec::new();
    }
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let Ok(conn) = Connection::open_with_flags(path, flags) else {
        return Vec::new();
    };
    let _ = conn.busy_timeout(Duration::from_millis(500));
    query_from_conn(&conn, range)
}

pub fn query_from_conn(conn: &Connection, range: TimeRange) -> Vec<ActivityBucket> {
    let Ok(mut stmt) = conn
        .prepare("SELECT date, app_name, duration_secs FROM daily_app_activity ORDER BY date ASC")
    else {
        return Vec::new();
    };
    let Ok(rows) = stmt.query_map([], |row| {
        Ok(ActivityBucket {
            date: row.get(0)?,
            app_name: row.get(1)?,
            duration_secs: row.get::<_, i64>(2)?.max(0) as u64,
        })
    }) else {
        return Vec::new();
    };

    rows.flatten()
        .filter(|b| {
            b.date
                .parse::<Date>()
                .map(|d| range.contains(d))
                .unwrap_or(false)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flushes_and_accumulates_buckets_in_memory() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE daily_app_activity (
                date TEXT NOT NULL,
                app_name TEXT NOT NULL,
                duration_secs INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                PRIMARY KEY (date, app_name)
            );",
        )
        .unwrap();

        let d1 = Date::new(2027, 1, 1).unwrap();
        let mut batch1 = HashMap::new();
        batch1.insert((d1, "code".to_string()), 120);
        flush_buckets(&conn, &batch1, 1000).unwrap();

        let mut batch2 = HashMap::new();
        batch2.insert((d1, "code".to_string()), 60);
        batch2.insert((d1, "brave".to_string()), 30);
        flush_buckets(&conn, &batch2, 1060).unwrap();

        let rows = query_from_conn(&conn, TimeRange::single_day(d1));
        assert_eq!(rows.len(), 2);
        let code = rows.iter().find(|r| r.app_name == "code").unwrap();
        assert_eq!(code.duration_secs, 180);
    }
}
