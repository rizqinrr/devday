use crate::model::{CostTotals, UsageReport, WrappedSummary};
use std::collections::BTreeMap;
use std::io::IsTerminal;

const SPARK_BLOCKS: [char; 8] = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

struct Palette {
    color: bool,
}

impl Palette {
    fn detect() -> Self {
        let no_color = std::env::var_os("NO_COLOR").is_some();
        let is_tty = std::io::stdout().is_terminal();
        Self {
            color: is_tty && !no_color,
        }
    }

    fn bold(&self, s: &str) -> String {
        if self.color {
            format!("\x1b[1m{s}\x1b[0m")
        } else {
            s.to_string()
        }
    }

    fn dim(&self, s: &str) -> String {
        if self.color {
            format!("\x1b[2m{s}\x1b[0m")
        } else {
            s.to_string()
        }
    }

    fn accent(&self, s: &str) -> String {
        if self.color {
            format!("\x1b[34m{s}\x1b[0m")
        } else {
            s.to_string()
        }
    }
}

pub fn format_tokens(n: u64) -> String {
    if n >= 1_000_000_000 {
        format!("{:.2}B", n as f64 / 1_000_000_000.0)
    } else if n >= 1_000_000 {
        format!("{:.2}M", n as f64 / 1_000_000.0)
    } else if n >= 1_000 {
        format!("{:.1}K", n as f64 / 1_000.0)
    } else {
        n.to_string()
    }
}

pub fn format_duration_secs(secs: u64) -> String {
    let mins = secs / 60;
    let h = mins / 60;
    let m = mins % 60;
    if h > 0 {
        format!("{h}h {m:02}m")
    } else {
        format!("{m}m")
    }
}

pub fn format_cost(costs: &CostTotals) -> String {
    let mut parts = Vec::new();
    if costs.has_native_usd {
        parts.push(format!("${:.2} native", costs.native_usd));
    }
    if costs.has_native_credits {
        parts.push(format!("{:.2} cr native", costs.native_credits));
    }
    if costs.has_estimated_usd {
        parts.push(format!("${:.2} est", costs.estimated_usd));
    }
    if parts.is_empty() {
        "-".to_string()
    } else {
        parts.join(" | ")
    }
}

fn render_24h_sparkline(hourly: &[u64; 24]) -> String {
    let max_val = hourly.iter().copied().max().unwrap_or(0);
    if max_val == 0 {
        return "·".repeat(24);
    }
    hourly
        .iter()
        .map(|&v| {
            if v == 0 {
                '·'
            } else {
                let idx = ((v as f64 / max_val as f64) * 7.0).round() as usize;
                SPARK_BLOCKS[idx.min(7)]
            }
        })
        .collect()
}

pub fn render_report(
    report: &UsageReport,
    by_model: bool,
    by_app: bool,
    force_daily: bool,
    as_json: bool,
) -> String {
    if as_json {
        return serde_json::to_string_pretty(report).unwrap_or_else(|_| "{}".to_string());
    }

    let p = Palette::detect();
    let mut out = String::new();
    out.push_str(&format!(
        "{}  {}  {}\n",
        p.bold("devday"),
        report.label,
        p.dim(&format!("({})", report.timezone))
    ));
    out.push_str(&p.dim(&"─".repeat(72)));
    out.push('\n');

    let cache_pct = report.cache_hit_ratio * 100.0;
    out.push_str(&format!(
        "tokens    {:>10}   sessions {:<5}  events {:<7}  cache {:>4.1}%\n",
        p.bold(&format_tokens(report.tokens.total())),
        report.sessions,
        report.events,
        cache_pct,
    ));
    out.push_str(&format!(
        "breakdown in {} · out {} · cache_r {} · cache_w {} · reason {}\n",
        format_tokens(report.tokens.input),
        format_tokens(report.tokens.output),
        format_tokens(report.tokens.cache_read),
        format_tokens(report.tokens.cache_write),
        format_tokens(report.tokens.reasoning),
    ));
    out.push_str(&format!("cost      {}\n", format_cost(&report.costs)));
    if !report.code_churn.is_zero() {
        out.push_str(&format!(
            "churn     +{} / -{} lines ({} files)\n",
            report.code_churn.additions, report.code_churn.deletions, report.code_churn.files
        ));
    }

    // Build harness & optional model blocks; render side-by-side on wide terminals.
    let mut harness_lines = Vec::new();
    if !report.by_harness.is_empty() {
        harness_lines.push(p.bold("harness"));
        for h in &report.by_harness {
            harness_lines.push(format!(
                "  {:<12} {:>9}  {:>4} sess  {:>6} events  {}",
                h.harness,
                format_tokens(h.tokens.total()),
                h.sessions,
                h.events,
                format_cost(&h.costs),
            ));
        }
    }

    let mut model_lines = Vec::new();
    if by_model && !report.by_model.is_empty() {
        model_lines.push(p.bold("top models"));
        for m in report.by_model.iter().take(12) {
            model_lines.push(format!(
                "  {:<28} {:>9}  {:>6} events",
                truncate(&m.model, 28),
                format_tokens(m.tokens.total()),
                m.events,
            ));
        }
    }

    let term_cols = std::env::var("COLUMNS")
        .ok()
        .and_then(|v| v.parse::<usize>().ok())
        .unwrap_or(100);

    if !harness_lines.is_empty() && !model_lines.is_empty() && term_cols >= 112 {
        out.push('\n');
        let rows = harness_lines.len().max(model_lines.len());
        for i in 0..rows {
            let left = harness_lines.get(i).map(String::as_str).unwrap_or("");
            let right = model_lines.get(i).map(String::as_str).unwrap_or("");
            out.push_str(&format!("{left:<60}  {right}\n"));
        }
    } else {
        if !harness_lines.is_empty() {
            out.push('\n');
            for l in &harness_lines {
                out.push_str(l);
                out.push('\n');
            }
        }
        if !model_lines.is_empty() {
            out.push('\n');
            for l in &model_lines {
                out.push_str(l);
                out.push('\n');
            }
        }
    }

    // Time series: 24h sparkline for single day, daily for <= 31 days, monthly for > 31 days.
    if report.daily.len() <= 1 && report.events > 0 {
        out.push_str(&format!(
            "\n{}   {}  {}\n",
            p.bold("24h"),
            p.accent(&render_24h_sparkline(&report.hourly_tokens)),
            p.dim("00────────12────────23")
        ));
    } else if report.daily.len() > 31 && !force_daily {
        let mut monthly: BTreeMap<String, u64> = BTreeMap::new();
        for d in &report.daily {
            let ym = d.date.get(0..7).unwrap_or(&d.date).to_string();
            *monthly.entry(ym).or_default() += d.tokens.total();
        }
        let max_tok = monthly.values().copied().max().unwrap_or(1).max(1);
        out.push_str(&format!(
            "\n{} {}\n",
            p.bold("monthly"),
            p.dim("(pass --daily for day-by-day rows)")
        ));
        for (ym, tok) in monthly {
            let width = ((tok as f64 / max_tok as f64) * 24.0).round() as usize;
            let bar = "█".repeat(width.max(usize::from(tok > 0)));
            out.push_str(&format!(
                "  {}  {:>10}  {}\n",
                ym,
                format_tokens(tok),
                p.accent(&bar)
            ));
        }
    } else if report.daily.len() > 1 {
        let max_tok = report
            .daily
            .iter()
            .map(|d| d.tokens.total())
            .max()
            .unwrap_or(1)
            .max(1);
        out.push_str(&format!("\n{}\n", p.bold("daily")));
        for d in &report.daily {
            let width = ((d.tokens.total() as f64 / max_tok as f64) * 24.0).round() as usize;
            let bar = "█".repeat(width.max(usize::from(d.tokens.total() > 0)));
            out.push_str(&format!(
                "  {}  {:>10}  {}\n",
                d.date,
                format_tokens(d.tokens.total()),
                p.accent(&bar)
            ));
        }
    }

    if !report.top_tools.is_empty() {
        let inline: Vec<String> = report
            .top_tools
            .iter()
            .take(6)
            .map(|t| format!("{} ({})", t.tool, t.calls))
            .collect();
        out.push_str(&format!("\n{}  {}\n", p.bold("tools"), inline.join(" · ")));
    }

    if !report.by_project.is_empty() {
        let inline: Vec<String> = report
            .by_project
            .iter()
            .take(5)
            .map(|pr| format!("{} ({})", pr.project, format_tokens(pr.tokens.total())))
            .collect();
        out.push_str(&format!("{} {}\n", p.bold("projects"), inline.join(" · ")));
    }

    if by_app && !report.by_app.is_empty() {
        out.push_str(&format!("\n{}\n", p.bold("apps")));
        for a in &report.by_app {
            out.push_str(&format!(
                "  {:<20} {:>8}\n",
                a.app_name,
                format_duration_secs(a.duration_secs)
            ));
        }
    }

    if report.warnings_count > 0 {
        out.push_str(&format!(
            "\nwarnings  {} skipped/malformed log lines (run with -v for details)\n",
            report.warnings_count
        ));
    }

    out
}

pub fn render_wrapped(w: &WrappedSummary, as_json: bool) -> String {
    if as_json {
        return serde_json::to_string_pretty(w).unwrap_or_else(|_| "{}".to_string());
    }

    let mut out = String::new();
    out.push_str(&format!("devday wrapped {}  ({})\n", w.year, w.timezone));
    out.push_str(&format!(
        "tokens         {} (cache hit {:.1}%)\n",
        format_tokens(w.tokens.total()),
        w.cache_hit_ratio * 100.0
    ));
    out.push_str(&format!(
        "sessions       {} ({} events)\n",
        w.sessions, w.events
    ));
    out.push_str(&format!("cost           {}\n", format_cost(&w.costs)));
    out.push_str(&format!("active days    {}\n", w.active_days));
    out.push_str(&format!("longest streak {} days\n", w.longest_streak));
    if let Some(day) = &w.busiest_day {
        out.push_str(&format!(
            "busiest day    {} ({})\n",
            day,
            format_tokens(w.busiest_day_tokens)
        ));
    }
    if let Some(hour) = w.peak_hour {
        out.push_str(&format!("peak hour      {:02}:00\n", hour));
    }
    if let Some(h) = &w.favorite_harness {
        out.push_str(&format!("top harness    {}\n", h));
    }
    if let Some(m) = &w.top_model {
        out.push_str(&format!("top model      {}\n", m));
    }
    if !w.top_tools.is_empty() {
        out.push_str(&format!(
            "top tool       {} ({} calls)\n",
            w.top_tools[0].tool, w.top_tools[0].calls
        ));
    }
    if !w.code_churn.is_zero() {
        out.push_str(&format!(
            "code churn     +{} / -{} lines ({} files)\n",
            w.code_churn.additions, w.code_churn.deletions, w.code_churn.files
        ));
    }
    if !w.top_apps.is_empty() {
        out.push_str("\ntop apps\n");
        for a in &w.top_apps {
            out.push_str(&format!(
                "  {:<20} {:>8}\n",
                a.app_name,
                format_duration_secs(a.duration_secs)
            ));
        }
    }
    out
}

fn truncate(s: &str, max_chars: usize) -> String {
    if s.chars().count() <= max_chars {
        s.to_string()
    } else {
        let mut out: String = s.chars().take(max_chars.saturating_sub(1)).collect();
        out.push('…');
        out
    }
}
