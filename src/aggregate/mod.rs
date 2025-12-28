use crate::model::{
    ActivityBucket, CodeChurn, CostMode, CostTotals, DailySummary, HarnessSummary, ModelSummary,
    ProjectSummary, TokenCounts, ToolSummary, UsageEvent, UsageReport, WrappedSummary,
};
use crate::pricing::PricingEngine;
use jiff::civil::Date;
use jiff::tz::TimeZone;
use rustc_hash::{FxHashMap, FxHashSet};
use std::cmp::Reverse;
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy)]
pub struct TimeRange {
    pub start: Option<Date>,
    pub end: Option<Date>,
}

impl TimeRange {
    pub fn all() -> Self {
        Self {
            start: None,
            end: None,
        }
    }

    pub fn single_day(date: Date) -> Self {
        Self {
            start: Some(date),
            end: Some(date),
        }
    }

    pub fn month(year: i16, month: i8) -> Self {
        let start = Date::new(year, month, 1).ok();
        let end = start.map(|d| d.last_of_month());
        Self { start, end }
    }

    pub fn year(year: i16) -> Self {
        let start = Date::new(year, 1, 1).ok();
        let end = Date::new(year, 12, 31).ok();
        Self { start, end }
    }

    pub fn contains(&self, date: Date) -> bool {
        if let Some(s) = self.start
            && date < s
        {
            return false;
        }
        if let Some(e) = self.end
            && date > e
        {
            return false;
        }
        true
    }
}

/// Deduplicates events using `(harness, request_id)` when available, falling back
/// to `(harness, timestamp_ms, model, token_counts)`.
pub fn deduplicate_events(events: Vec<UsageEvent>) -> Vec<UsageEvent> {
    let mut seen_req: FxHashSet<(String, String)> = FxHashSet::default();
    let mut seen_fallback: FxHashSet<(String, i64, String, TokenCounts)> = FxHashSet::default();
    let mut out = Vec::with_capacity(events.len());

    for ev in events {
        let harness_key = ev.harness.as_str().to_string();
        if let Some(req_id) = ev.request_id.as_deref().filter(|s| !s.is_empty()) {
            if seen_req.insert((harness_key, req_id.to_string())) {
                out.push(ev);
            }
        } else {
            let key = (
                harness_key,
                ev.timestamp.as_millisecond(),
                ev.model.clone(),
                ev.tokens,
            );
            if seen_fallback.insert(key) {
                out.push(ev);
            }
        }
    }

    out
}

#[derive(Default)]
struct BucketAcc {
    events: u64,
    sessions: FxHashSet<String>,
    tokens: TokenCounts,
    costs: CostTotals,
}

impl BucketAcc {
    fn add(&mut self, ev: &UsageEvent, cost: &crate::model::EvaluatedCost) {
        self.events = self.events.saturating_add(1);
        if let Some(sid) = ev.session_id.as_deref().filter(|s| !s.is_empty()) {
            self.sessions
                .insert(format!("{}:{sid}", ev.harness.as_str()));
        }
        self.tokens += ev.tokens;
        self.costs.add_evaluated(cost);
    }

    fn session_count(&self) -> u64 {
        if self.sessions.is_empty() && self.events > 0 {
            1
        } else {
            self.sessions.len() as u64
        }
    }
}

#[derive(Default)]
struct DayAcc {
    acc: BucketAcc,
    by_harness: FxHashMap<String, BucketAcc>,
    by_model: FxHashMap<String, BucketAcc>,
}

pub struct ReportRequest<'a> {
    pub label: &'a str,
    pub events: Vec<UsageEvent>,
    pub activity: Vec<ActivityBucket>,
    pub range: TimeRange,
    pub tz: &'a TimeZone,
    pub pricing: &'a PricingEngine,
    pub cost_mode: CostMode,
    pub warnings_count: usize,
}

pub fn compute_cache_hit_ratio(tokens: &TokenCounts) -> f64 {
    let denom = tokens.input.saturating_add(tokens.cache_read);
    if denom == 0 {
        0.0
    } else {
        tokens.cache_read as f64 / denom as f64
    }
}

pub fn build_report(req: ReportRequest<'_>) -> UsageReport {
    let ReportRequest {
        label,
        events,
        activity,
        range,
        tz,
        pricing,
        cost_mode,
        warnings_count,
    } = req;
    let deduped = deduplicate_events(events);

    let mut total = BucketAcc::default();
    let mut total_harness: FxHashMap<String, BucketAcc> = FxHashMap::default();
    let mut total_model: FxHashMap<String, BucketAcc> = FxHashMap::default();
    let mut total_project: FxHashMap<String, BucketAcc> = FxHashMap::default();
    let mut tool_counts: FxHashMap<String, u64> = FxHashMap::default();
    let mut code_churn = CodeChurn::default();
    let mut hourly_tokens = [0u64; 24];
    let mut days: BTreeMap<Date, DayAcc> = BTreeMap::new();

    for ev in &deduped {
        let zoned = ev.timestamp.to_zoned_datetime(tz.clone());
        let date = zoned.date();
        if !range.contains(date) {
            continue;
        }
        let hour = zoned.hour().clamp(0, 23) as usize;
        hourly_tokens[hour] = hourly_tokens[hour].saturating_add(ev.tokens.total());

        let cost = pricing.evaluate_event_cost(ev, cost_mode);
        let h_name = ev.harness.as_str().to_string();

        total.add(ev, &cost);
        total_harness
            .entry(h_name.clone())
            .or_default()
            .add(ev, &cost);
        total_model
            .entry(ev.model.clone())
            .or_default()
            .add(ev, &cost);
        code_churn += ev.code_churn;

        for tool in &ev.tool_names {
            *tool_counts.entry(tool.clone()).or_default() += 1;
        }
        if let Some(proj) = ev.local_project.as_deref().filter(|s| !s.is_empty()) {
            total_project
                .entry(proj.to_string())
                .or_default()
                .add(ev, &cost);
        }

        let day = days.entry(date).or_default();
        day.acc.add(ev, &cost);
        day.by_harness.entry(h_name).or_default().add(ev, &cost);
        day.by_model
            .entry(ev.model.clone())
            .or_default()
            .add(ev, &cost);
    }

    let mut activity_by_day: BTreeMap<String, Vec<ActivityBucket>> = BTreeMap::new();
    let mut total_apps: FxHashMap<String, u64> = FxHashMap::default();
    for bucket in activity {
        if let Ok(date) = bucket.date.parse::<Date>()
            && !range.contains(date)
        {
            continue;
        }
        *total_apps.entry(bucket.app_name.clone()).or_default() += bucket.duration_secs;
        activity_by_day
            .entry(bucket.date.clone())
            .or_default()
            .push(bucket);
    }

    let daily: Vec<DailySummary> = days
        .into_iter()
        .map(|(date, day)| {
            let date_str = date.to_string();
            let by_app = activity_by_day.remove(&date_str).unwrap_or_default();
            DailySummary {
                date: date_str,
                events: day.acc.events,
                tokens: day.acc.tokens,
                costs: day.acc.costs,
                by_harness: sorted_harness(day.by_harness),
                by_model: sorted_model(day.by_model),
                by_app,
            }
        })
        .collect();

    let mut by_app: Vec<ActivityBucket> = total_apps
        .into_iter()
        .map(|(app_name, duration_secs)| ActivityBucket {
            date: String::new(),
            app_name,
            duration_secs,
        })
        .collect();
    by_app.sort_by_key(|a| Reverse(a.duration_secs));

    let mut top_tools: Vec<ToolSummary> = tool_counts
        .into_iter()
        .map(|(tool, calls)| ToolSummary { tool, calls })
        .collect();
    top_tools.sort_by_key(|t| Reverse(t.calls));
    top_tools.truncate(15);

    let mut by_project: Vec<ProjectSummary> = total_project
        .into_iter()
        .map(|(project, acc)| ProjectSummary {
            project,
            sessions: acc.session_count(),
            events: acc.events,
            tokens: acc.tokens,
            costs: acc.costs,
        })
        .collect();
    by_project.sort_by_key(|p| Reverse(p.tokens.total()));

    let cache_hit_ratio = compute_cache_hit_ratio(&total.tokens);

    UsageReport {
        label: label.to_string(),
        timezone: tz.iana_name().unwrap_or("UTC").to_string(),
        cost_mode,
        start_date: range.start.map(|d| d.to_string()),
        end_date: range.end.map(|d| d.to_string()),
        sessions: total.session_count(),
        events: total.events,
        tokens: total.tokens,
        cache_hit_ratio,
        code_churn,
        hourly_tokens,
        costs: total.costs,
        by_harness: sorted_harness(total_harness),
        by_model: sorted_model(total_model),
        top_tools,
        by_project,
        daily,
        by_app,
        warnings_count,
    }
}

pub fn build_wrapped(
    year: i16,
    events: Vec<UsageEvent>,
    activity: Vec<ActivityBucket>,
    tz: &TimeZone,
    pricing: &PricingEngine,
    cost_mode: CostMode,
) -> WrappedSummary {
    let range = TimeRange::year(year);
    let deduped = deduplicate_events(events);

    let mut active_dates: Vec<Date> = Vec::new();
    let mut seen_dates: FxHashSet<Date> = FxHashSet::default();

    for ev in &deduped {
        let zoned = ev.timestamp.to_zoned_datetime(tz.clone());
        let date = zoned.date();
        if range.contains(date) && seen_dates.insert(date) {
            active_dates.push(date);
        }
    }

    let report = build_report(ReportRequest {
        label: &format!("wrapped {year}"),
        events: deduped,
        activity,
        range,
        tz,
        pricing,
        cost_mode,
        warnings_count: 0,
    });

    let (busiest_day, busiest_day_tokens) = report
        .daily
        .iter()
        .max_by_key(|d| d.tokens.total())
        .map(|d| (Some(d.date.clone()), d.tokens.total()))
        .unwrap_or((None, 0));

    let peak_hour = report
        .hourly_tokens
        .iter()
        .enumerate()
        .filter(|&(_, &v)| v > 0)
        .max_by_key(|&(_, &v)| v)
        .map(|(h, _)| h as u8);

    active_dates.sort();
    let longest_streak = compute_longest_streak(&active_dates);

    let favorite_harness = report.by_harness.first().map(|h| h.harness.clone());
    let top_model = report.by_model.first().map(|m| m.model.clone());
    let top_apps = report.by_app.into_iter().take(5).collect();

    WrappedSummary {
        year,
        timezone: report.timezone,
        sessions: report.sessions,
        events: report.events,
        active_days: active_dates.len() as u32,
        longest_streak,
        busiest_day,
        busiest_day_tokens,
        peak_hour,
        favorite_harness,
        top_model,
        cache_hit_ratio: report.cache_hit_ratio,
        code_churn: report.code_churn,
        tokens: report.tokens,
        costs: report.costs,
        by_harness: report.by_harness,
        by_model: report.by_model,
        top_tools: report.top_tools,
        top_apps,
    }
}

fn compute_longest_streak(sorted_dates: &[Date]) -> u32 {
    if sorted_dates.is_empty() {
        return 0;
    }
    let mut best = 1u32;
    let mut cur = 1u32;
    for pair in sorted_dates.windows(2) {
        if let Ok(next) = pair[0].tomorrow() {
            if next == pair[1] {
                cur += 1;
                best = best.max(cur);
            } else {
                cur = 1;
            }
        } else {
            cur = 1;
        }
    }
    best
}

fn sorted_harness(map: FxHashMap<String, BucketAcc>) -> Vec<HarnessSummary> {
    let mut list: Vec<HarnessSummary> = map
        .into_iter()
        .map(|(harness, acc)| HarnessSummary {
            harness,
            sessions: acc.session_count(),
            events: acc.events,
            tokens: acc.tokens,
            costs: acc.costs,
        })
        .collect();
    list.sort_by_key(|a| Reverse(a.tokens.total()));
    list
}

fn sorted_model(map: FxHashMap<String, BucketAcc>) -> Vec<ModelSummary> {
    let mut list: Vec<ModelSummary> = map
        .into_iter()
        .map(|(model, acc)| ModelSummary {
            model,
            events: acc.events,
            tokens: acc.tokens,
            costs: acc.costs,
        })
        .collect();
    list.sort_by_key(|a| Reverse(a.tokens.total()));
    list
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::UserPricingConfig;
    use crate::model::HarnessKind;

    fn mk_event(ts: &str, model: &str, req: Option<&str>, input: u64) -> UsageEvent {
        UsageEvent {
            harness: HarnessKind::ClaudeCode,
            timestamp: ts.parse().unwrap(),
            model: model.to_string(),
            tokens: TokenCounts {
                input,
                output: 100,
                cache_read: 0,
                cache_write: 0,
                reasoning: 0,
            },
            native_cost: None,
            request_id: req.map(str::to_string),
            session_id: Some("sess-1".to_string()),
            tool_names: vec!["read_file".to_string()],
            code_churn: CodeChurn::default(),
            local_project: Some("devday".to_string()),
        }
    }

    #[test]
    fn deduplicates_and_respects_wib_timezone_boundary() {
        let tz = TimeZone::fixed(jiff::tz::Offset::from_seconds(7 * 3600).unwrap());
        let pricing = PricingEngine::load(&UserPricingConfig::default());
        let events = vec![
            mk_event("2027-01-01T17:15:00Z", "claude-sonnet-4", Some("r1"), 500),
            mk_event("2027-01-01T17:15:00Z", "claude-sonnet-4", Some("r1"), 500),
            mk_event("2027-01-01T03:00:00Z", "claude-opus-4", Some("r2"), 800),
        ];

        let report = build_report(ReportRequest {
            label: "year 2027",
            events,
            activity: Vec::new(),
            range: TimeRange::year(2027),
            tz: &tz,
            pricing: &pricing,
            cost_mode: CostMode::Auto,
            warnings_count: 0,
        });
        assert_eq!(report.events, 2);
        assert_eq!(report.sessions, 1);
        assert_eq!(report.top_tools[0].tool, "read_file");
        assert_eq!(report.top_tools[0].calls, 2);
        assert_eq!(report.by_project[0].project, "devday");
        assert_eq!(report.daily.len(), 2);
        assert_eq!(report.daily[0].date, "2027-01-01");
        assert_eq!(report.daily[1].date, "2027-01-02");
    }

    #[test]
    fn computes_longest_streak_and_peak_hour() {
        let tz = TimeZone::fixed(jiff::tz::Offset::from_seconds(0).unwrap());
        let pricing = PricingEngine::load(&UserPricingConfig::default());
        let events = vec![
            mk_event("2027-01-01T10:00:00Z", "claude-sonnet-4", Some("a"), 100),
            mk_event("2027-01-02T10:00:00Z", "claude-sonnet-4", Some("b"), 200),
            mk_event("2027-01-03T14:00:00Z", "claude-sonnet-4", Some("c"), 5000),
            mk_event("2027-01-05T10:00:00Z", "claude-sonnet-4", Some("d"), 100),
        ];

        let w = build_wrapped(2027, events, Vec::new(), &tz, &pricing, CostMode::Auto);
        assert_eq!(w.active_days, 4);
        assert_eq!(w.longest_streak, 3);
        assert_eq!(w.peak_hour, Some(14));
        assert_eq!(w.busiest_day.as_deref(), Some("2027-01-03"));
    }
}
