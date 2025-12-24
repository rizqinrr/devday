use crate::model::{CostTotals, UsageReport, WrappedSummary};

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

pub fn render_report(report: &UsageReport, by_model: bool, by_app: bool, as_json: bool) -> String {
    if as_json {
        return serde_json::to_string_pretty(report).unwrap_or_else(|_| "{}".to_string());
    }

    let mut out = String::new();
    out.push_str(&format!(
        "devday  {}  ({})\n",
        report.label, report.timezone
    ));
    out.push_str(&format!(
        "tokens  {:>10}  (in {} / out {} / cache_r {} / cache_w {} / reason {})\n",
        format_tokens(report.tokens.total()),
        format_tokens(report.tokens.input),
        format_tokens(report.tokens.output),
        format_tokens(report.tokens.cache_read),
        format_tokens(report.tokens.cache_write),
        format_tokens(report.tokens.reasoning),
    ));
    out.push_str(&format!("cost    {}\n", format_cost(&report.costs)));
    out.push_str(&format!("events  {}\n", report.events));

    if !report.by_harness.is_empty() {
        out.push_str("\nharness\n");
        for h in &report.by_harness {
            out.push_str(&format!(
                "  {:<14} {:>10}  {:>6} ev  {}\n",
                h.harness,
                format_tokens(h.tokens.total()),
                h.events,
                format_cost(&h.costs),
            ));
        }
    }

    if by_model && !report.by_model.is_empty() {
        out.push_str("\nmodel\n");
        for m in &report.by_model {
            out.push_str(&format!(
                "  {:<28} {:>10}  {:>6} ev  {}\n",
                m.model,
                format_tokens(m.tokens.total()),
                m.events,
                format_cost(&m.costs),
            ));
        }
    }

    if report.daily.len() > 1 {
        let max_tok = report
            .daily
            .iter()
            .map(|d| d.tokens.total())
            .max()
            .unwrap_or(1)
            .max(1);
        out.push_str("\ndaily\n");
        for d in &report.daily {
            let width = ((d.tokens.total() as f64 / max_tok as f64) * 20.0).round() as usize;
            let bar = "#".repeat(width.max(usize::from(d.tokens.total() > 0)));
            out.push_str(&format!(
                "  {}  {:>10}  {}\n",
                d.date,
                format_tokens(d.tokens.total()),
                bar
            ));
        }
    }

    if by_app && !report.by_app.is_empty() {
        out.push_str("\napps\n");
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
            "\nwarnings  {} skipped/malformed log lines\n",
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
        "tokens         {}\n",
        format_tokens(w.tokens.total())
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
