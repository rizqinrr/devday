use crate::dashboard::{DashboardPayload, generate_dashboard_html, open_url_in_browser};
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

struct LiveCache {
    json: String,
    html: String,
    last_refresh: Instant,
    ttl: Duration,
}

impl LiveCache {
    fn new(initial: &DashboardPayload, interval_secs: u64) -> Self {
        let json = serde_json::to_string(initial).unwrap_or_else(|_| "{}".to_string());
        let html = inject_live_flag(&generate_dashboard_html(initial), interval_secs);
        Self {
            json,
            html,
            last_refresh: Instant::now(),
            ttl: Duration::from_secs(interval_secs.max(3)),
        }
    }

    fn get_json<F>(&mut self, force: bool, loader: &F) -> String
    where
        F: Fn() -> DashboardPayload,
    {
        if force || self.last_refresh.elapsed() >= self.ttl {
            let payload = loader();
            self.json = serde_json::to_string(&payload).unwrap_or_else(|_| "{}".to_string());
            self.last_refresh = Instant::now();
        }
        self.json.clone()
    }
}

pub fn inject_live_flag(html: &str, interval_secs: u64) -> String {
    let ms = interval_secs.max(3) * 1000;
    let snippet = format!("<script>window.__DEVDAY_LIVE__={{intervalMs:{ms}}};</script></head>");
    html.replacen("</head>", &snippet, 1)
}

fn bind_port(start_port: u16) -> std::io::Result<(TcpListener, u16)> {
    for offset in 0..=10u16 {
        let port = start_port.saturating_add(offset);
        if let Ok(listener) = TcpListener::bind(("127.0.0.1", port)) {
            return Ok((listener, port));
        }
    }
    TcpListener::bind(("127.0.0.1", 0)).map(|l| {
        let p = l.local_addr().map(|a| a.port()).unwrap_or(start_port);
        (l, p)
    })
}

fn parse_request_target(stream: &TcpStream) -> Option<String> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
    let mut reader = BufReader::new(stream);
    let mut line = String::new();
    if reader.read_line(&mut line).ok()? == 0 {
        return None;
    }
    let mut parts = line.split_whitespace();
    let method = parts.next()?;
    if method != "GET" && method != "HEAD" {
        return None;
    }
    parts.next().map(str::to_string)
}

fn write_http_response(stream: &mut TcpStream, status: &str, content_type: &str, body: &str) {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    let _ = stream.write_all(body.as_bytes());
    let _ = stream.flush();
}

pub fn serve_live_dashboard<F>(
    port: u16,
    interval_secs: u64,
    no_open: bool,
    loader: F,
) -> std::io::Result<()>
where
    F: Fn() -> DashboardPayload + Send + Sync + 'static,
{
    let initial = loader();
    let cache = Arc::new(Mutex::new(LiveCache::new(&initial, interval_secs)));
    let loader = Arc::new(loader);
    let (listener, actual_port) = bind_port(port)?;
    let url = format!("http://127.0.0.1:{actual_port}");

    println!(
        "devday live dashboard running at {url} (auto-refresh every {}s, Ctrl+C to stop)",
        interval_secs.max(3)
    );
    if !no_open {
        open_url_in_browser(&url);
    }

    for incoming in listener.incoming() {
        let Ok(mut stream) = incoming else { continue };
        let cache = Arc::clone(&cache);
        let loader = Arc::clone(&loader);
        thread::spawn(move || {
            let Some(target) = parse_request_target(&stream) else {
                write_http_response(&mut stream, "404 Not Found", "text/plain", "Not Found");
                return;
            };
            let path = target.split('?').next().unwrap_or("/");
            if path == "/" || path == "/index.html" {
                let html = cache
                    .lock()
                    .map(|c| c.html.clone())
                    .unwrap_or_else(|e| e.into_inner().html.clone());
                write_http_response(&mut stream, "200 OK", "text/html; charset=utf-8", &html);
            } else if path == "/api/data" {
                let force = target.contains("force=1");
                let json = match cache.lock() {
                    Ok(mut c) => c.get_json(force, loader.as_ref()),
                    Err(e) => e.into_inner().get_json(force, loader.as_ref()),
                };
                write_http_response(&mut stream, "200 OK", "application/json", &json);
            } else {
                write_http_response(&mut stream, "404 Not Found", "text/plain", "Not Found");
            }
        });
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{CodeChurn, CostMode, CostTotals, TokenCounts, UsageReport};
    use std::collections::BTreeMap;
    use std::sync::atomic::{AtomicUsize, Ordering};

    fn empty_payload() -> DashboardPayload {
        let report = UsageReport {
            label: "test".to_string(),
            timezone: "UTC".to_string(),
            cost_mode: CostMode::Auto,
            start_date: None,
            end_date: None,
            sessions: 0,
            events: 0,
            tokens: TokenCounts::default(),
            cache_hit_ratio: 0.0,
            code_churn: CodeChurn::default(),
            hourly_tokens: [0; 24],
            costs: CostTotals::default(),
            by_harness: Vec::new(),
            by_model: Vec::new(),
            top_tools: Vec::new(),
            by_project: Vec::new(),
            daily: Vec::new(),
            by_app: Vec::new(),
            warnings_count: 0,
        };
        DashboardPayload {
            current_year: 2027,
            today: report.clone(),
            by_month_current_year: BTreeMap::new(),
            by_year: BTreeMap::new(),
            all: report,
            all_monthly: Vec::new(),
            wrapped_by_year: BTreeMap::new(),
        }
    }

    #[test]
    fn live_cache_reuses_within_ttl_unless_forced() {
        let calls = AtomicUsize::new(0);
        let loader = || {
            calls.fetch_add(1, Ordering::SeqCst);
            empty_payload()
        };
        let mut cache = LiveCache::new(&empty_payload(), 60);
        let _ = cache.get_json(false, &loader);
        assert_eq!(calls.load(Ordering::SeqCst), 0);
        let _ = cache.get_json(true, &loader);
        assert_eq!(calls.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn inject_live_flag_adds_config_before_head_close() {
        let out = inject_live_flag(
            "<html><head><title>x</title></head><body></body></html>",
            15,
        );
        assert!(out.contains("window.__DEVDAY_LIVE__={intervalMs:15000};"));
    }
}
