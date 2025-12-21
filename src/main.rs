mod adapters;
mod aggregate;
mod cli;
mod config;
mod model;
mod pricing;
mod render;

use adapters::AdapterRegistry;
use aggregate::{build_report, build_wrapped, TimeRange};
use clap::Parser;
use cli::{Cli, Commands, CostModeArg};
use config::{resolve_timezone, AppConfig, DevdayPaths, UserPricingConfig};
use jiff::civil::Date;
use model::{CostMode, HarnessKind};
use pricing::PricingEngine;
use std::str::FromStr;

fn main() {
    let cli = Cli::parse();
    let paths = DevdayPaths::resolve();
    let cfg = AppConfig::load(&paths);
    let user_pricing = UserPricingConfig::load(&paths);
    let pricing = PricingEngine::load(&user_pricing);
    let tz = resolve_timezone(cli.tz.as_deref().or(cfg.timezone.as_deref()));
    let cost_mode = match cli.cost_mode {
        Some(CostModeArg::Auto) => CostMode::Auto,
        Some(CostModeArg::Calculate) => CostMode::Calculate,
        Some(CostModeArg::Display) => CostMode::Display,
        None => cfg.default_cost_mode,
    };
    let harness_filter = cli
        .harness
        .as_deref()
        .map(|s| HarnessKind::from_str(s).unwrap());

    let today = jiff::Timestamp::now().to_zoned(tz.clone()).date();
    let registry = AdapterRegistry::default_v1();

    match cli.command {
        None | Some(Commands::Today { date: None }) => {
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let report = build_report(
                &format!("today {today}"),
                parsed.events,
                Vec::new(),
                TimeRange::single_day(today),
                &tz,
                &pricing,
                cost_mode,
                parsed.warnings.len(),
            );
            print!("{}", render::cli::render_report(&report, cli.by_model, cli.by_app, cli.json));
        }
        Some(Commands::Today { date: Some(raw) }) => {
            let date = raw.parse::<Date>().unwrap_or_else(|e| {
                eprintln!("devday: invalid date '{raw}': {e}");
                std::process::exit(2);
            });
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let report = build_report(
                &format!("date {date}"),
                parsed.events,
                Vec::new(),
                TimeRange::single_day(date),
                &tz,
                &pricing,
                cost_mode,
                parsed.warnings.len(),
            );
            print!("{}", render::cli::render_report(&report, cli.by_model, cli.by_app, cli.json));
        }
        Some(Commands::Month { month }) => {
            let (year, m) = match month.as_deref() {
                Some(raw) => parse_year_month(raw).unwrap_or_else(|| {
                    eprintln!("devday: invalid month '{raw}' (expected YYYY-MM)");
                    std::process::exit(2);
                }),
                None => (today.year(), today.month()),
            };
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let report = build_report(
                &format!("month {year}-{m:02}"),
                parsed.events,
                Vec::new(),
                TimeRange::month(year, m),
                &tz,
                &pricing,
                cost_mode,
                parsed.warnings.len(),
            );
            print!("{}", render::cli::render_report(&report, cli.by_model, cli.by_app, cli.json));
        }
        Some(Commands::Year { year }) => {
            let y = year.unwrap_or_else(|| today.year());
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let report = build_report(
                &format!("year {y}"),
                parsed.events,
                Vec::new(),
                TimeRange::year(y),
                &tz,
                &pricing,
                cost_mode,
                parsed.warnings.len(),
            );
            print!("{}", render::cli::render_report(&report, cli.by_model, cli.by_app, cli.json));
        }
        Some(Commands::Wrapped { year, html: _ }) => {
            let y = year.unwrap_or_else(|| today.year());
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let wrapped = build_wrapped(y, parsed.events, Vec::new(), &tz, &pricing, cost_mode);
            print!("{}", render::cli::render_wrapped(&wrapped, cli.json));
        }
        Some(Commands::All) => {
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let report = build_report(
                "all time",
                parsed.events,
                Vec::new(),
                TimeRange::all(),
                &tz,
                &pricing,
                cost_mode,
                parsed.warnings.len(),
            );
            print!("{}", render::cli::render_report(&report, cli.by_model, cli.by_app, cli.json));
        }
        Some(other) => {
            eprintln!("devday: command {other:?} is scheduled for the next phase");
            std::process::exit(1);
        }
    }
}

fn parse_year_month(raw: &str) -> Option<(i16, i8)> {
    let (y, m) = raw.trim().split_once('-')?;
    let year: i16 = y.parse().ok()?;
    let month: i8 = m.parse().ok()?;
    if (1..=12).contains(&month) {
        Some((year, month))
    } else {
        None
    }
}
