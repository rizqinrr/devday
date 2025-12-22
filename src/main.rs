mod adapters;
mod aggregate;
mod cli;
mod config;
mod dashboard;
mod mcp;
mod model;
mod pricing;
mod reflect;
mod render;

use adapters::AdapterRegistry;
use aggregate::{build_report, build_wrapped, TimeRange};
use clap::Parser;
use cli::{Cli, Commands, CostModeArg};
use config::{resolve_timezone, AppConfig, DevdayPaths, UserPricingConfig};
use dashboard::{
    generate_dashboard_html, generate_wrapped_html, open_in_browser, write_html_file,
    DashboardPayload,
};
use jiff::civil::Date;
use model::{CostMode, HarnessKind};
use pricing::PricingEngine;
use std::path::PathBuf;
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
        Some(Commands::Wrapped { year, html }) => {
            let y = year.unwrap_or_else(|| today.year());
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let wrapped = build_wrapped(y, parsed.events, Vec::new(), &tz, &pricing, cost_mode);
            if let Some(target) = html {
                let out_path = if target.is_empty() {
                    paths.cache_dir.join(format!("wrapped-{y}.html"))
                } else {
                    PathBuf::from(target)
                };
                let doc = generate_wrapped_html(&wrapped);
                if let Err(err) = write_html_file(&out_path, &doc) {
                    eprintln!("devday: failed to write {}: {err}", out_path.display());
                    std::process::exit(1);
                }
                println!("Wrote {}", out_path.display());
            } else {
                print!("{}", render::cli::render_wrapped(&wrapped, cli.json));
            }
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
        Some(Commands::Dashboard { output, no_open }) => {
            let parsed = registry.load_all_events(&cfg, harness_filter.as_ref(), None);
            let warnings = parsed.warnings.len();
            let payload = DashboardPayload {
                today: build_report(
                    &format!("today {today}"),
                    parsed.events.clone(),
                    Vec::new(),
                    TimeRange::single_day(today),
                    &tz,
                    &pricing,
                    cost_mode,
                    warnings,
                ),
                month: build_report(
                    &format!("month {}-{:02}", today.year(), today.month()),
                    parsed.events.clone(),
                    Vec::new(),
                    TimeRange::month(today.year(), today.month()),
                    &tz,
                    &pricing,
                    cost_mode,
                    warnings,
                ),
                year: build_report(
                    &format!("year {}", today.year()),
                    parsed.events.clone(),
                    Vec::new(),
                    TimeRange::year(today.year()),
                    &tz,
                    &pricing,
                    cost_mode,
                    warnings,
                ),
                all: build_report(
                    "all time",
                    parsed.events,
                    Vec::new(),
                    TimeRange::all(),
                    &tz,
                    &pricing,
                    cost_mode,
                    warnings,
                ),
            };
            let out_path = output.unwrap_or_else(|| paths.cache_dir.join("dashboard.html"));
            let doc = generate_dashboard_html(&payload);
            if let Err(err) = write_html_file(&out_path, &doc) {
                eprintln!("devday: failed to write {}: {err}", out_path.display());
                std::process::exit(1);
            }
            println!("Wrote {}", out_path.display());
            if !no_open {
                open_in_browser(&out_path);
            }
        }
        Some(Commands::Mcp) => {
            mcp::run_mcp_server(paths, cfg, cost_mode);
        }
        Some(Commands::Reflect { date }) => {
            let target = match date.as_deref() {
                Some(raw) => raw.parse::<Date>().unwrap_or_else(|e| {
                    eprintln!("devday: invalid date '{raw}': {e}");
                    std::process::exit(2);
                }),
                None => today,
            };
            if let Err(err) = reflect::run_interactive_reflect(&paths, &cfg, target) {
                eprintln!("devday: reflect error: {err}");
                std::process::exit(1);
            }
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
