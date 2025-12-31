use clap::{Parser, Subcommand, ValueEnum};
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub enum CostModeArg {
    Auto,
    Calculate,
    Display,
}

#[derive(Debug, Parser)]
#[command(
    name = "devday",
    version,
    about = "Read-only developer daily timeline for multi-harness AI usage and app activity"
)]
pub struct Cli {
    /// Filter results to a single harness (antigravity, claude-code, opencode, kiro, codex, deepseek, gemini-cli, copilot, pi, cursor).
    #[arg(long, global = true)]
    pub harness: Option<String>,

    /// Cost calculation mode: auto (native then estimate), calculate, or display (native only).
    #[arg(long, global = true, value_enum)]
    pub cost_mode: Option<CostModeArg>,

    /// Show breakdown by AI model.
    #[arg(long, global = true)]
    pub by_model: bool,

    /// Show breakdown by focused application.
    #[arg(long, global = true)]
    pub by_app: bool,

    /// Show daily rows even when range exceeds 31 days (default switches to monthly).
    #[arg(long, global = true)]
    pub daily: bool,

    /// Emit structured JSON output.
    #[arg(long, global = true)]
    pub json: bool,

    /// Timezone override (e.g. Asia/Jakarta or +07:00). Defaults to OS timezone.
    #[arg(long, global = true)]
    pub tz: Option<String>,

    /// Print detailed parser warnings to stderr.
    #[arg(long, short = 'v', global = true)]
    pub verbose: bool,

    #[command(subcommand)]
    pub command: Option<Commands>,
}

#[derive(Debug, Subcommand)]
pub enum Commands {
    /// Summary for today (or a specific date).
    Today {
        /// Date in YYYY-MM-DD format.
        #[arg(long)]
        date: Option<String>,
    },
    /// Summary for a month (YYYY-MM).
    Month {
        /// Optional month in YYYY-MM format.
        month: Option<String>,
    },
    /// Summary for a full year.
    Year {
        /// Optional year (YYYY).
        year: Option<i16>,
    },
    /// 1-Year Wrapped summary card (CLI or static HTML).
    Wrapped {
        /// Optional year (YYYY).
        year: Option<i16>,
        /// Write a static HTML card. Optionally specify an output path.
        #[arg(long, num_args = 0..=1, default_missing_value = "")]
        html: Option<String>,
    },
    /// Lifetime summary across all discovered logs.
    All,
    /// Generate a single-file offline HTML dashboard (or serve --live realtime mode).
    Dashboard {
        /// Output HTML file path.
        #[arg(long)]
        output: Option<PathBuf>,
        /// Load a pre-built DashboardPayload JSON file instead of scanning local logs.
        #[arg(long)]
        data: Option<PathBuf>,
        /// Do not open the dashboard automatically in the browser.
        #[arg(long)]
        no_open: bool,
        /// Run a local HTTP server with realtime auto-refresh.
        #[arg(long)]
        live: bool,
        /// Port for --live local server (default: 4173).
        #[arg(long, default_value_t = 4173)]
        port: u16,
        /// Seconds between automatic refreshes in --live mode (default: 15).
        #[arg(long, default_value_t = 15)]
        interval: u64,
    },
    /// Run the lightweight app activity watcher (RAM buffered, periodic SQLite flush).
    Watch {
        /// Seconds between SQLite flushes (default: 300).
        #[arg(long)]
        flush_interval: Option<u64>,
        /// Idle threshold in seconds before pausing tracking (default: 300).
        #[arg(long)]
        idle_secs: Option<u64>,
    },
    /// Run the MCP stdio server.
    Mcp,
    /// View or write an optional daily reflection in Markdown.
    Reflect {
        /// Date in YYYY-MM-DD format.
        #[arg(long)]
        date: Option<String>,
    },
    /// Export an anonymized Zero-PII JSON snapshot.
    Export {
        /// Export public aggregate payload.
        #[arg(long)]
        public: bool,
        /// Output file path (default: devday-public.json).
        #[arg(long)]
        output: Option<PathBuf>,
    },
    /// Upload aggregate stats to the public web dashboard with preview and confirmation.
    Sync {
        /// Initialize an anonymous local @handle and random sync key (saved with mode 0600 on Unix).
        #[arg(long)]
        init: bool,
        /// Override target sync endpoint URL.
        #[arg(long)]
        endpoint: Option<String>,
        /// Print payload preview without sending any HTTP request.
        #[arg(long)]
        dry_run: bool,
    },
}
