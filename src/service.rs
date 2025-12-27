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
        jiff::Timestamp::now().to_zoned(self.tz.clone()).date()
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

        let mut years: std::collections::BTreeSet<i16> = std::collections::BTreeSet::new();
        years.insert(today.year());
        for d in &all_report.daily {
            if let Some(y) = d.date.get(0..4).and_then(|s| s.parse::<i16>().ok()) {
                years.insert(y);
            }
        }
        let mut wrapped_by_year = std::collections::BTreeMap::new();
        for y in years {
            wrapped_by_year.insert(
                y,
                build_wrapped(
                    y,
                    events.clone(),
                    all_activity.clone(),
                    &self.tz,
                    &self.pricing,
                    self.cost_mode,
                ),
            );
        }

        DashboardPayload {
            today: mk(
                format!("today {today}"),
                TimeRange::single_day(today),
                events.clone(),
                all_activity.clone(),
            ),
            month: mk(
                format!("month {}-{:02}", today.year(), today.month()),
                TimeRange::month(today.year(), today.month()),
                events.clone(),
                all_activity.clone(),
            ),
            year: mk(
                format!("year {}", today.year()),
                TimeRange::year(today.year()),
                events,
                all_activity,
            ),
            all: all_report,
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
