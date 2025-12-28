use crate::adapters::{AdapterRegistry, ParseWarning};
use crate::aggregate::{ReportRequest, TimeRange, build_report, build_wrapped};
use crate::config::{AppConfig, DevdayPaths, UserPricingConfig, resolve_timezone};
use crate::dashboard::DashboardPayload;
use crate::error::DevdayError;
use crate::model::{
    ActivityBucket, CostMode, HarnessKind, PublicPayload, UsageEvent, UsageReport, WrappedSummary,
};
use crate::pricing::PricingEngine;
use crate::sync;
use crate::watcher;
use jiff::civil::Date;
use jiff::tz::TimeZone;

pub struct DevdayService {
    pub paths: DevdayPaths,
    pub config: AppConfig,
    pub pricing: PricingEngine,
    pub tz: TimeZone,
    pub cost_mode: CostMode,
    registry: AdapterRegistry,
}

impl DevdayService {
    pub fn new(
        paths: DevdayPaths,
        config: AppConfig,
        cost_mode: CostMode,
        tz_override: Option<&str>,
    ) -> Self {
        let user_pricing = UserPricingConfig::load(&paths);
        let pricing = PricingEngine::load(&user_pricing);
        let tz = resolve_timezone(tz_override.or(config.timezone.as_deref()));
        Self {
            paths,
            config,
            pricing,
            tz,
            cost_mode,
            registry: AdapterRegistry::default_v1(),
        }
    }

    pub fn today(&self) -> Date {
        jiff::Timestamp::now()
            .to_zoned_datetime(self.tz.clone())
            .date()
    }

    pub fn parse_date(raw: &str) -> Result<Date, DevdayError> {
        raw.parse::<Date>().map_err(|e| DevdayError::InvalidDate {
            raw: raw.to_string(),
            reason: e.to_string(),
        })
    }

    pub fn parse_year_month(raw: &str) -> Result<(i16, i8), DevdayError> {
        let (y, m) = raw
            .trim()
            .split_once('-')
            .ok_or_else(|| DevdayError::InvalidMonth(raw.to_string()))?;
        let year: i16 = y
            .parse()
            .map_err(|_| DevdayError::InvalidMonth(raw.to_string()))?;
        let month: i8 = m
            .parse()
            .map_err(|_| DevdayError::InvalidMonth(raw.to_string()))?;
        if (1..=12).contains(&month) {
            Ok((year, month))
        } else {
            Err(DevdayError::InvalidMonth(raw.to_string()))
        }
    }

    pub fn load_events(
        &self,
        harness_filter: Option<&HarnessKind>,
    ) -> (Vec<UsageEvent>, Vec<ParseWarning>) {
        let parsed = self
            .registry
            .load_all_events(&self.config, harness_filter, None);
        (parsed.events, parsed.warnings)
    }

    pub fn load_activity(&self, range: TimeRange) -> Vec<ActivityBucket> {
        let mut rows = watcher::storage::query_activity_range(&self.paths.activity_db(), range);
        if self.config.activitywatch.enabled {
            let api_url = self
                .config
                .activitywatch
                .url
                .as_deref()
                .unwrap_or("http://127.0.0.1:5600");
            let api_rows = watcher::activitywatch::read_activitywatch_api(api_url, range, &self.tz);
            if !api_rows.is_empty() {
                rows.extend(api_rows);
            } else if let Some(aw_db) = &self.config.activitywatch.db_path {
                rows.extend(watcher::activitywatch::read_activitywatch_sqlite(
                    aw_db, range, &self.tz,
                ));
            }
        }
        rows
    }

    pub fn report(
        &self,
        label: &str,
        range: TimeRange,
        harness_filter: Option<&HarnessKind>,
        verbose: bool,
    ) -> UsageReport {
        let (events, warnings) = self.load_events(harness_filter);
        if verbose {
            print_warnings(&warnings);
        }
        let activity = self.load_activity(range);
        build_report(ReportRequest {
            label,
            events,
            activity,
            range,
            tz: &self.tz,
            pricing: &self.pricing,
            cost_mode: self.cost_mode,
            warnings_count: warnings.len(),
        })
    }

    pub fn report_by_range_name(
        &self,
        range_name: &str,
        harness_filter: Option<&HarnessKind>,
    ) -> Result<UsageReport, DevdayError> {
        let today = self.today();
        let (label, range) = match range_name.trim().to_ascii_lowercase().as_str() {
            "today" => (format!("today {today}"), TimeRange::single_day(today)),
            "month" => (
                format!("month {}-{:02}", today.year(), today.month()),
                TimeRange::month(today.year(), today.month()),
            ),
            "year" => (
                format!("year {}", today.year()),
                TimeRange::year(today.year()),
            ),
            "all" => ("all time".to_string(), TimeRange::all()),
            other => return Err(DevdayError::InvalidRange(other.to_string())),
        };
        Ok(self.report(&label, range, harness_filter, false))
    }

    pub fn wrapped(
        &self,
        year: i16,
        harness_filter: Option<&HarnessKind>,
        verbose: bool,
    ) -> WrappedSummary {
        let (events, warnings) = self.load_events(harness_filter);
        if verbose {
            print_warnings(&warnings);
        }
        let activity = self.load_activity(TimeRange::year(year));
        build_wrapped(
            year,
            events,
            activity,
            &self.tz,
            &self.pricing,
            self.cost_mode,
        )
    }

    pub fn dashboard_payload(
        &self,
        harness_filter: Option<&HarnessKind>,
        verbose: bool,
    ) -> DashboardPayload {
        let today = self.today();
        let (events, warnings) = self.load_events(harness_filter);
        if verbose {
            print_warnings(&warnings);
        }
        let warnings_count = warnings.len();
        let all_activity = self.load_activity(TimeRange::all());

        let mk =
            |label: String, range: TimeRange, evs: Vec<UsageEvent>, act: Vec<ActivityBucket>| {
                build_report(ReportRequest {
                    label: &label,
                    events: evs,
                    activity: act,
                    range,
                    tz: &self.tz,
                    pricing: &self.pricing,
                    cost_mode: self.cost_mode,
                    warnings_count,
                })
            };

        let all_report = mk(
            "all time".to_string(),
            TimeRange::all(),
            events.clone(),
            all_activity.clone(),
        );

        let current_year = today.year();
        let mut years: std::collections::BTreeSet<i16> = std::collections::BTreeSet::new();
        years.insert(current_year);
        for d in &all_report.daily {
            if let Some(y) = d.date.get(0..4).and_then(|s| s.parse::<i16>().ok()) {
                years.insert(y);
            }
        }

        let mut by_year = std::collections::BTreeMap::new();
        let mut wrapped_by_year = std::collections::BTreeMap::new();
        for y in &years {
            by_year.insert(
                *y,
                mk(
                    format!("year {y}"),
                    TimeRange::year(*y),
                    events.clone(),
                    all_activity.clone(),
                ),
            );
            wrapped_by_year.insert(
                *y,
                build_wrapped(
                    *y,
                    events.clone(),
                    all_activity.clone(),
                    &self.tz,
                    &self.pricing,
                    self.cost_mode,
                ),
            );
        }

        // Only months in the current year (with active data or the current month itself).
        let mut current_year_months: std::collections::BTreeSet<i8> =
            std::collections::BTreeSet::new();
        current_year_months.insert(today.month());
        let year_prefix = format!("{current_year}-");
        for d in &all_report.daily {
            if d.date.starts_with(&year_prefix)
                && let Some(m) = d.date.get(5..7).and_then(|s| s.parse::<i8>().ok())
                && (1..=12).contains(&m)
            {
                current_year_months.insert(m);
            }
        }
        let mut by_month_current_year = std::collections::BTreeMap::new();
        for m in current_year_months {
            let key = format!("{current_year}-{m:02}");
            by_month_current_year.insert(
                key.clone(),
                mk(
                    format!("month {key}"),
                    TimeRange::month(current_year, m),
                    events.clone(),
                    all_activity.clone(),
                ),
            );
        }

        let all_monthly = build_all_monthly(&all_report.daily, (current_year, today.month()));

        DashboardPayload {
            current_year,
            today: mk(
                format!("today {today}"),
                TimeRange::single_day(today),
                events,
                all_activity,
            ),
            by_month_current_year,
            by_year,
            all: all_report,
            all_monthly,
            wrapped_by_year,
        }
    }

    pub fn public_payload(
        &self,
        harness_filter: Option<&HarnessKind>,
        verbose: bool,
    ) -> PublicPayload {
        let today = self.today();
        let report = self.report("all time", TimeRange::all(), harness_filter, verbose);
        sync::export::build_public_payload(
            &report,
            &today.to_string(),
            self.config.sync.handle.clone(),
            self.config.sync.display_name.clone(),
        )
    }
}

fn print_warnings(warnings: &[ParseWarning]) {
    for w in warnings {
        eprintln!(
            "devday: warning [{}] {}:{}: {}",
            w.harness,
            w.path.display(),
            w.line,
            w.message
        );
    }
}

/// Builds a continuous chronological monthly series from the earliest active month
/// through `end_ym`, filling inactive gap months with zero.
pub fn build_all_monthly(
    daily: &[crate::model::DailySummary],
    end_ym: (i16, i8),
) -> Vec<crate::model::MonthlyPoint> {
    let mut map: std::collections::BTreeMap<(i16, i8), crate::model::MonthlyPoint> =
        std::collections::BTreeMap::new();
    let mut min_ym = end_ym;

    for d in daily {
        let (Some(y), Some(m)) = (
            d.date.get(0..4).and_then(|s| s.parse::<i16>().ok()),
            d.date.get(5..7).and_then(|s| s.parse::<i8>().ok()),
        ) else {
            continue;
        };
        if !(1..=12).contains(&m) {
            continue;
        }
        if (y, m) < min_ym {
            min_ym = (y, m);
        }
        let key = format!("{y}-{m:02}");
        let entry = map
            .entry((y, m))
            .or_insert_with(|| crate::model::MonthlyPoint {
                month: key,
                tokens: 0,
                by_harness: std::collections::BTreeMap::new(),
                estimated_usd: 0.0,
                native_credits: 0.0,
            });
        entry.tokens = entry.tokens.saturating_add(d.tokens.total());
        entry.estimated_usd += d.costs.estimated_usd;
        entry.native_credits += d.costs.native_credits;
        for h in &d.by_harness {
            *entry.by_harness.entry(h.harness.clone()).or_default() += h.tokens.total();
        }
    }

    let mut out = Vec::new();
    let (mut y, mut m) = min_ym;
    let end = if end_ym >= min_ym { end_ym } else { min_ym };
    while (y, m) <= end {
        let point = map
            .remove(&(y, m))
            .unwrap_or_else(|| crate::model::MonthlyPoint {
                month: format!("{y}-{m:02}"),
                tokens: 0,
                by_harness: std::collections::BTreeMap::new(),
                estimated_usd: 0.0,
                native_credits: 0.0,
            });
        out.push(point);
        if m == 12 {
            y += 1;
            m = 1;
        } else {
            m += 1;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{CostTotals, DailySummary, TokenCounts};

    fn mk_day(date: &str, tokens: u64) -> DailySummary {
        DailySummary {
            date: date.to_string(),
            events: 1,
            tokens: TokenCounts {
                input: tokens,
                ..TokenCounts::default()
            },
            costs: CostTotals::default(),
            by_harness: Vec::new(),
            by_model: Vec::new(),
            by_app: Vec::new(),
        }
    }

    #[test]
    fn all_monthly_fills_inactive_gap_months() {
        let days = vec![mk_day("2025-11-10", 100), mk_day("2026-02-05", 300)];
        let series = build_all_monthly(&days, (2026, 2));
        let labels: Vec<&str> = series.iter().map(|p| p.month.as_str()).collect();
        assert_eq!(labels, vec!["2025-11", "2025-12", "2026-01", "2026-02"]);
        assert_eq!(series[1].tokens, 0);
        assert_eq!(series[2].tokens, 0);
        assert_eq!(series[3].tokens, 300);
    }
}
