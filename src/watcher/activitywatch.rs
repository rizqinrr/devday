use crate::aggregate::TimeRange;
use crate::model::ActivityBucket;
use crate::watcher::normalize_app_name;
use jiff::civil::Date;
use jiff::tz::TimeZone;
use rusqlite::{Connection, OpenFlags};
use std::collections::HashMap;
use std::path::Path;
use std::time::Duration;

/// Reads app-only durations from an ActivityWatch (`aw-server-rust`) SQLite file in read-only mode.
/// Window titles are intentionally discarded to uphold the Zero-PII contract.
pub fn read_activitywatch_sqlite(
    db_path: &Path,
    range: TimeRange,
    tz: &TimeZone,
) -> Vec<ActivityBucket> {
    if !db_path.is_file() {
        return Vec::new();
    }
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let Ok(conn) = Connection::open_with_flags(db_path, flags) else {
        return Vec::new();
    };
    read_from_conn(&conn, range, tz)
}

/// Reads app-only durations from a running ActivityWatch local REST API (`http://127.0.0.1:5600`).
/// Uses a tight 500 ms timeout and strictly discards `data.title` (Zero-PII).
pub fn read_activitywatch_api(
    base_url: &str,
    range: TimeRange,
    tz: &TimeZone,
) -> Vec<ActivityBucket> {
    let base = base_url.trim_end_matches('/');
    let agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_millis(500)))
        .build()
        .new_agent();

    let buckets_url = format!("{base}/api/0/buckets/");
    let Ok(mut resp) = agent.get(&buckets_url).call() else {
        return Vec::new();
    };
    let Ok(buckets_json) = resp.body_mut().read_json::<serde_json::Value>() else {
        return Vec::new();
    };
    let Some(buckets_map) = buckets_json.as_object() else {
        return Vec::new();
    };

    let mut agg: HashMap<(Date, String), u64> = HashMap::new();
    for (bucket_id, meta) in buckets_map {
        let btype = meta.get("type").and_then(|v| v.as_str()).unwrap_or("");
        if btype != "currentwindow" {
            continue;
        }
        let events_url = format!("{base}/api/0/buckets/{bucket_id}/events");
        let Ok(mut ev_resp) = agent.get(&events_url).call() else {
            continue;
        };
        let Ok(events_json) = ev_resp.body_mut().read_json::<serde_json::Value>() else {
            continue;
        };
        collect_api_events(&events_json, range, tz, &mut agg);
    }

    agg.into_iter()
        .map(|((date, app_name), duration_secs)| ActivityBucket {
            date: date.to_string(),
            app_name,
            duration_secs,
        })
        .collect()
}

fn collect_api_events(
    events_json: &serde_json::Value,
    range: TimeRange,
    tz: &TimeZone,
    agg: &mut HashMap<(Date, String), u64>,
) {
    let Some(events) = events_json.as_array() else {
        return;
    };
    for ev in events {
        let Some(ts_raw) = ev.get("timestamp").and_then(|v| v.as_str()) else {
            continue;
        };
        let Ok(ts) = ts_raw.parse::<jiff::Timestamp>() else {
            continue;
        };
        let date = ts.to_zoned_datetime(tz.clone()).date();
        if !range.contains(date) {
            continue;
        }
        let Some(app_raw) = ev
            .get("data")
            .and_then(|d| d.get("app"))
            .and_then(|v| v.as_str())
        else {
            continue;
        };
        let secs = ev
            .get("duration")
            .and_then(|v| v.as_f64())
            .unwrap_or(0.0)
            .max(0.0)
            .round() as u64;
        if secs > 0 {
            *agg.entry((date, normalize_app_name(app_raw))).or_default() += secs;
        }
    }
}

fn read_from_conn(conn: &Connection, range: TimeRange, tz: &TimeZone) -> Vec<ActivityBucket> {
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
        let date = ts.to_zoned_datetime(tz.clone()).date();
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

        let tz = TimeZone::fixed(jiff::tz::Offset::from_seconds(0).unwrap());
        let rows = read_from_conn(&conn, TimeRange::all(), &tz);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].app_name, "code");
        assert_eq!(rows[0].duration_secs, 120);
        let serialized = serde_json::to_string(&rows).unwrap();
        assert!(!serialized.contains("secret-client-file"));
    }

    #[test]
    fn discards_window_title_from_api_events() {
        let sample = serde_json::json!([
            {
                "timestamp": "2027-01-01T10:00:00Z",
                "duration": 95.4,
                "data": { "app": "Brave-Browser", "title": "Secret Bank Tab" }
            }
        ]);
        let tz = TimeZone::fixed(jiff::tz::Offset::from_seconds(0).unwrap());
        let mut agg = HashMap::new();
        collect_api_events(&sample, TimeRange::all(), &tz, &mut agg);
        let d = Date::new(2027, 1, 1).unwrap();
        assert_eq!(agg.get(&(d, "brave".to_string())).copied(), Some(95));
    }
}
