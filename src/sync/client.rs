use crate::model::PublicPayload;
use std::io::{self, BufRead, Write};

pub fn preview_payload(payload: &PublicPayload, endpoint: &str) -> String {
    let days = payload.daily.len();
    let total_tokens: u64 = payload
        .daily
        .iter()
        .flat_map(|d| d.by_harness.iter())
        .map(|h| h.tokens)
        .sum();
    let total_est_usd: f64 = payload
        .daily
        .iter()
        .flat_map(|d| d.by_harness.iter())
        .map(|h| h.estimated_usd)
        .sum();
    let total_minutes: u64 = payload
        .daily
        .iter()
        .flat_map(|d| d.by_app.iter())
        .map(|a| a.minutes)
        .sum();

    format!(
        "sync preview\n  endpoint   {endpoint}\n  days       {days}\n  tokens     {total_tokens}\n  est usd    ${total_est_usd:.2}\n  app mins   {total_minutes}\n"
    )
}

pub fn confirm_upload(prompt: &str) -> bool {
    print!("{prompt} [y/N] ");
    let _ = io::stdout().flush();
    let stdin = io::stdin();
    let mut line = String::new();
    if stdin.lock().read_line(&mut line).is_err() {
        return false;
    }
    matches!(line.trim().to_ascii_lowercase().as_str(), "y" | "yes")
}

pub fn run_sync(payload: &PublicPayload, endpoint: Option<&str>, dry_run: bool) -> i32 {
    let target = endpoint.unwrap_or("https://devday.example/api/v1/sync");
    print!("{}", preview_payload(payload, target));

    if dry_run {
        println!(
            "\n{}",
            serde_json::to_string_pretty(payload).unwrap_or_default()
        );
        println!("dry-run: nothing was uploaded.");
        return 0;
    }

    if !confirm_upload("Upload this aggregate Zero-PII payload?") {
        println!("Cancelled. Nothing was uploaded.");
        return 0;
    }

    eprintln!(
        "devday sync: remote server endpoint is not configured yet (endpoint: {target}). Use `devday export --public` with web/index.html for offline drag-and-drop."
    );
    1
}
