use crate::aggregate::TimeRange;
use crate::model::ActivityBucket;
use crate::watcher::normalize_app_name;
use jiff::civil::Date;
use rusqlite::{Connection, OpenFlags};
use std::collections::HashMap;
use std::path::Path;

/// Reads app-only durations from an ActivityWatch (`aw-server-rust`) SQLite file in read-only mode.
/// Window titles are intentionally discarded to uphold the Zero-PII contract.
pub fn read_activitywatch_sqlite(db_path: &Path, range: TimeRange) -> Vec<ActivityBucket> {
    if !db_path.is_file() {
        return Vec::new();
    }
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let Ok(conn) = Connection::open_with_flags(db_path, flags) else {
        return Vec::new();
    };
    read_from_conn(&conn, range)
}

fn read_from_conn(conn: &Connection, range: TimeRange) -> Vec<ActivityBucket> {
    let sql = "
        SELECT timestamp, duration, datastr
        FROM eventmodel
        WHERE datastr LIKE '%\"app\"%'
    ";
    let Ok(mut stmt) = conn.prepare(sql) else {
        return Vec::new();
    };
    let Ok(rows) = stmt.query_map([], |row| {
        Ok((
            row.get::<_, String>(0)?,
            row.get::<_, f64>(1)?,
            row.get::<_, String>(2)?,
        ))
    }) else {
        return Vec::new();
    };

    let mut agg: HashMap<(Date, String), u64> = HashMap::new();
    for row in rows.flatten() {
        let (ts_raw, duration, datastr) = row;
        let Ok(ts) = ts_raw.parse::<jiff::Timestamp>() else {
            continue;
        };
        let date = ts.to_zoned(jiff::tz::TimeZone::system()).date();
        if !range.contains(date) {
            continue;
        }
        let Ok(data) = serde_json::from_str::<serde_json::Value>(&datastr) else {
            continue;
        };
        let Some(app_raw) = data.get("app").and_then(|v| v.as_str()) else {
            continue;
        };
        let app = normalize_app_name(app_raw);
        let secs = duration.max(0.0).round() as u64;
        if secs > 0 {
            *agg.entry((date, app)).or_default() += secs;
        }
    }

    agg.into_iter()
        .map(|((date, app_name), duration_secs)| ActivityBucket {
            date: date.to_string(),
            app_name,
            duration_secs,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn discards_window_title_from_activitywatch_events() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE eventmodel (timestamp TEXT, duration REAL, datastr TEXT);
             INSERT INTO eventmodel VALUES (
                 '2027-01-01T10:00:00Z',
                 120.0,
                 '{\"app\":\"Code\",\"title\":\"secret-client-file.rs\"}'
             );",
        )
        .unwrap();

        let rows = read_from_conn(&conn, TimeRange::all());
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].app_name, "code");
        assert_eq!(rows[0].duration_secs, 120);
        let serialized = serde_json::to_string(&rows).unwrap();
        assert!(!serialized.contains("secret-client-file"));
    }
}
