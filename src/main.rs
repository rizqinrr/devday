mod adapters;
mod aggregate;
mod cli;
mod config;
mod dashboard;
mod error;
mod mcp;
mod model;
mod pricing;
mod reflect;
mod render;
mod service;
mod sync;
mod watcher;

use aggregate::TimeRange;
use clap::Parser;
use cli::{Cli, Commands, CostModeArg};
use config::{AppConfig, DevdayPaths};
use dashboard::{generate_dashboard_html, generate_wrapped_html, open_in_browser, write_html_file};
use error::DevdayError;
use model::{CostMode, HarnessKind};
use service::DevdayService;
use std::path::PathBuf;
use std::str::FromStr;

fn main() {
    if let Err(err) = run() {
        eprintln!("devday: {err}");
        std::process::exit(err.exit_code());
    }
}

fn run() -> Result<(), DevdayError> {
    let cli = Cli::parse();
    let paths = DevdayPaths::resolve();
    let cfg = AppConfig::load(&paths);
    let cost_mode = match cli.cost_mode {
        Some(CostModeArg::Auto) => CostMode::Auto,
        Some(CostModeArg::Calculate) => CostMode::Calculate,
        Some(CostModeArg::Display) => CostMode::Display,
        None => cfg.default_cost_mode,
    };
    let harness_filter = cli
        .harness
        .as_deref()
        .and_then(|s| HarnessKind::from_str(s).ok());

    if let Some(Commands::Mcp) = cli.command {
        return mcp::run_mcp_server(paths, cfg, cost_mode, cli.tz.as_deref())
            .map_err(DevdayError::Message);
    }

    let svc = DevdayService::new(paths, cfg, cost_mode, cli.tz.as_deref());
    let today = svc.today();
    let h = harness_filter.as_ref();

    match cli.command {
        None | Some(Commands::Today { date: None }) => {
            let report = svc.report(
                &format!("today {today}"),
                TimeRange::single_day(today),
                h,
                cli.verbose,
            );
            print!(
                "{}",
                render::cli::render_report(&report, cli.by_model, cli.by_app, cli.daily, cli.json)
            );
        }
        Some(Commands::Today { date: Some(raw) }) => {
            let date = DevdayService::parse_date(&raw)?;
            let report = svc.report(
                &format!("date {date}"),
                TimeRange::single_day(date),
                h,
                cli.verbose,
            );
            print!(
                "{}",
                render::cli::render_report(&report, cli.by_model, cli.by_app, cli.daily, cli.json)
            );
        }
        Some(Commands::Month { month }) => {
            let (year, m) = match month.as_deref() {
                Some(raw) => DevdayService::parse_year_month(raw)?,
                None => (today.year(), today.month()),
            };
            let report = svc.report(
                &format!("month {year}-{m:02}"),
                TimeRange::month(year, m),
                h,
                cli.verbose,
            );
            print!(
                "{}",
                render::cli::render_report(&report, cli.by_model, cli.by_app, cli.daily, cli.json)
            );
        }
        Some(Commands::Year { year }) => {
            let y = year.unwrap_or_else(|| today.year());
            let report = svc.report(&format!("year {y}"), TimeRange::year(y), h, cli.verbose);
            print!(
                "{}",
                render::cli::render_report(&report, cli.by_model, cli.by_app, cli.daily, cli.json)
            );
        }
        Some(Commands::All) => {
            let report = svc.report("all time", TimeRange::all(), h, cli.verbose);
            print!(
                "{}",
                render::cli::render_report(&report, cli.by_model, cli.by_app, cli.daily, cli.json)
            );
        }
        Some(Commands::Wrapped { year, html }) => {
            let y = year.unwrap_or_else(|| today.year());
            let wrapped = svc.wrapped(y, h, cli.verbose);
            if let Some(target) = html {
                let out_path = if target.is_empty() {
                    svc.paths.cache_dir.join(format!("wrapped-{y}.html"))
                } else {
                    PathBuf::from(target)
                };
                write_html_file(&out_path, &generate_wrapped_html(&wrapped)).map_err(|source| {
                    DevdayError::Io {
                        path: out_path.display().to_string(),
                        source,
                    }
                })?;
                println!("Wrote {}", out_path.display());
            } else {
                print!("{}", render::cli::render_wrapped(&wrapped, cli.json));
            }
        }
        Some(Commands::Dashboard {
            output,
            data,
            no_open,
            live,
            port,
            interval,
        }) => {
            if live {
                let verbose = cli.verbose;
                let data_path = data.clone();
                let harness = harness_filter;
                dashboard::live::serve_live_dashboard(port, interval, no_open, move || {
                    if let Some(ref p) = data_path {
                        dashboard::load_dashboard_payload(p)
                            .unwrap_or_else(|_| svc.dashboard_payload(harness.as_ref(), verbose))
                    } else {
                        svc.dashboard_payload(harness.as_ref(), verbose)
                    }
                })
                .map_err(|source| DevdayError::Io {
                    path: format!("127.0.0.1:{port}"),
                    source,
                })?;
            } else {
                let payload = match data {
                    Some(ref data_path) => dashboard::load_dashboard_payload(data_path)
                        .map_err(DevdayError::Message)?,
                    None => svc.dashboard_payload(h, cli.verbose),
                };
                let out_path = output.unwrap_or_else(|| svc.paths.cache_dir.join("dashboard.html"));
                write_html_file(&out_path, &generate_dashboard_html(&payload)).map_err(
                    |source| DevdayError::Io {
                        path: out_path.display().to_string(),
                        source,
                    },
                )?;
                println!("Wrote {}", out_path.display());
                if !no_open {
                    open_in_browser(&out_path);
                }
            }
        }
        Some(Commands::Watch {
            flush_interval,
            idle_secs,
        }) => {
            watcher::run_watch_loop(&svc.paths, &svc.config, flush_interval, idle_secs)
                .map_err(DevdayError::Message)?;
        }
        Some(Commands::Reflect { date }) => {
            let target = match date.as_deref() {
                Some(raw) => DevdayService::parse_date(raw)?,
                None => today,
            };
            reflect::run_interactive_reflect(&svc.paths, &svc.config, target).map_err(
                |source| DevdayError::Io {
                    path: svc.paths.reflections_dir.display().to_string(),
                    source,
                },
            )?;
        }
        Some(Commands::Export { public, output }) => {
            if !public {
                return Err(DevdayError::InvalidInput(
                    "pass --public to export Zero-PII snapshot".to_string(),
                ));
            }
            let payload = svc.public_payload(h, cli.verbose);
            let out_path = output.unwrap_or_else(|| PathBuf::from("devday-public.json"));
            sync::export::write_public_json(&out_path, &payload).map_err(|source| {
                DevdayError::Io {
                    path: out_path.display().to_string(),
                    source,
                }
            })?;
            println!(
                "Exported {} days (Zero-PII) to {}",
                payload.daily.len(),
                out_path.display()
            );
        }
        Some(Commands::Sync {
            init,
            endpoint,
            dry_run,
        }) => {
            if init {
                sync::client::init_credentials(&svc.paths, endpoint.as_deref())
                    .map_err(DevdayError::Message)?;
                return Ok(());
            }
            let payload = svc.public_payload(h, cli.verbose);
            let target = endpoint.as_deref().or(svc.config.sync.endpoint.as_deref());
            sync::client::run_sync(&svc.paths, payload, target, dry_run)
                .map_err(DevdayError::Message)?;
        }
        Some(Commands::Mcp) => unreachable!(),
    }
    Ok(())
}
