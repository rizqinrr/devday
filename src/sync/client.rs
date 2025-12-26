use crate::config::DevdayPaths;
use crate::model::PublicPayload;
use crate::sync::credentials::{
    DEFAULT_SYNC_ENDPOINT, SyncCredentials, generate_sync_key, load_credentials, save_credentials,
    validate_handle,
};
use std::io::{self, BufRead, Write};
use std::time::Duration;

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
        "sync preview\n  endpoint   {endpoint}\n  handle     {}\n  days       {days}\n  tokens     {total_tokens}\n  est usd    ${total_est_usd:.2}\n  app mins   {total_minutes}\n",
        payload.handle.as_deref().unwrap_or("(anonymous)"),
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

pub fn init_credentials(
    paths: &DevdayPaths,
    endpoint_override: Option<&str>,
) -> Result<(), String> {
    let stdin = io::stdin();
    let mut handle_in = String::new();
    print!("Choose anonymous @handle (3-24 chars [a-z0-9_-]): ");
    let _ = io::stdout().flush();
    stdin
        .lock()
        .read_line(&mut handle_in)
        .map_err(|e| format!("failed to read handle: {e}"))?;
    let handle = validate_handle(&handle_in)?;

    let mut name_in = String::new();
    print!("Optional display name (Enter to skip): ");
    let _ = io::stdout().flush();
    stdin
        .lock()
        .read_line(&mut name_in)
        .map_err(|e| format!("failed to read display name: {e}"))?;
    let display_name = {
        let t = name_in.trim();
        if t.is_empty() {
            None
        } else {
            Some(t.to_string())
        }
    };

    let endpoint = endpoint_override
        .unwrap_or(DEFAULT_SYNC_ENDPOINT)
        .to_string();
    let sync_key = generate_sync_key()?;
    let creds = SyncCredentials {
        handle: handle.clone(),
        display_name,
        sync_key,
        endpoint: endpoint.clone(),
    };
    save_credentials(paths, &creds).map_err(|e| format!("failed to save sync.toml: {e}"))?;
    println!(
        "Initialized @{handle} -> {} (keep this file private, mode 0600 on Unix).",
        paths.sync_file().display()
    );
    println!("Endpoint: {endpoint}");
    Ok(())
}

pub fn run_sync(
    paths: &DevdayPaths,
    mut payload: PublicPayload,
    endpoint_override: Option<&str>,
    dry_run: bool,
) -> Result<(), String> {
    let creds = load_credentials(paths);
    if payload.handle.is_none()
        && let Some(c) = &creds
    {
        payload.handle = Some(c.handle.clone());
    }
    if payload.display_name.is_none()
        && let Some(c) = &creds
    {
        payload.display_name = c.display_name.clone();
    }

    let target = endpoint_override
        .or_else(|| creds.as_ref().map(|c| c.endpoint.as_str()))
        .unwrap_or(DEFAULT_SYNC_ENDPOINT)
        .to_string();

    print!("{}", preview_payload(&payload, &target));

    if dry_run {
        println!(
            "\n{}",
            serde_json::to_string_pretty(&payload).unwrap_or_default()
        );
        println!("dry-run: nothing was uploaded.");
        return Ok(());
    }

    let Some(creds) = creds else {
        return Err("no sync credentials found; run `devday sync --init` first".to_string());
    };

    if !confirm_upload("Upload this aggregate Zero-PII payload?") {
        println!("Cancelled. Nothing was uploaded.");
        return Ok(());
    }

    let agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(10)))
        .build()
        .new_agent();

    let mut resp = agent
        .post(&target)
        .header("Authorization", &format!("Bearer {}", creds.sync_key))
        .send_json(&payload)
        .map_err(|e| format!("upload failed: {e}"))?;

    let body = resp
        .body_mut()
        .read_json::<serde_json::Value>()
        .unwrap_or_else(|_| serde_json::json!({}));
    if let Some(profile_url) = body.get("profile_url").and_then(|v| v.as_str()) {
        println!("Synced. Public profile: {profile_url}");
    } else {
        println!("Synced successfully.");
    }
    Ok(())
}
