use crate::config::{AppConfig, DevdayPaths};
use jiff::civil::Date;
use std::fs;
use std::io::{self, Read};
use std::path::PathBuf;

#[derive(Debug, Clone)]
pub struct ReflectionPaths {
    pub local_file: PathBuf,
    pub obsidian_file: Option<PathBuf>,
}

pub fn save_reflection(
    paths: &DevdayPaths,
    config: &AppConfig,
    date: Date,
    content: &str,
) -> io::Result<ReflectionPaths> {
    let trimmed = content.trim();
    if trimmed.is_empty() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "reflection content cannot be empty",
        ));
    }

    fs::create_dir_all(&paths.reflections_dir)?;
    let local_file = paths.reflections_dir.join(format!("{date}.md"));
    let body = format!("# {date}\n\n{trimmed}\n");
    fs::write(&local_file, body)?;

    let obsidian_file = if let Some(obs_dir) = &config.obsidian_daily_dir {
        fs::create_dir_all(obs_dir)?;
        let obs_path = obs_dir.join(format!("{date}.md"));
        let existing = fs::read_to_string(&obs_path).unwrap_or_default();
        let updated = upsert_obsidian_section(&existing, trimmed);
        fs::write(&obs_path, updated)?;
        Some(obs_path)
    } else {
        None
    };

    Ok(ReflectionPaths {
        local_file,
        obsidian_file,
    })
}

pub fn read_reflection(paths: &DevdayPaths, date: Date) -> Option<String> {
    let file = paths.reflections_dir.join(format!("{date}.md"));
    fs::read_to_string(file).ok()
}

pub fn run_interactive_reflect(
    paths: &DevdayPaths,
    config: &AppConfig,
    date: Date,
) -> io::Result<()> {
    if let Some(existing) = read_reflection(paths, date) {
        println!("Existing reflection for {date}:\n\n{existing}\n---");
    }
    println!("Write a short reflection for {date} (end with EOF / Ctrl+D, leave empty to skip):");
    let mut input = String::new();
    io::stdin().read_to_string(&mut input)?;
    if input.trim().is_empty() {
        println!("Skipped. Read-only devday logs remain unaffected.");
        return Ok(());
    }
    let saved = save_reflection(paths, config, date, &input)?;
    println!("Saved reflection to {}", saved.local_file.display());
    if let Some(obs) = saved.obsidian_file {
        println!("Mirrored to Obsidian note {}", obs.display());
    }
    Ok(())
}

/// Appends or replaces the `## Devday Reflection` section without disturbing other user notes.
fn upsert_obsidian_section(existing: &str, content: &str) -> String {
    const HEADING: &str = "## Devday Reflection";
    let block = format!("{HEADING}\n\n{content}\n");

    if let Some(start) = existing.find(HEADING) {
        let after_heading = &existing[start + HEADING.len()..];
        let next_section = after_heading
            .find("\n## ")
            .map(|rel| start + HEADING.len() + rel + 1);
        let mut out = String::new();
        out.push_str(&existing[..start]);
        out.push_str(&block);
        if let Some(rest_idx) = next_section {
            out.push('\n');
            out.push_str(&existing[rest_idx..]);
        }
        return out;
    }

    if existing.trim().is_empty() {
        block
    } else {
        format!("{}\n\n{block}", existing.trim_end())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mirrors_to_obsidian_without_overwriting_existing_notes() {
        let original = "# Daily Note\n\n- Morning standup\n";
        let updated = upsert_obsidian_section(original, "Finished Phase 1.");
        assert!(updated.contains("# Daily Note"));
        assert!(updated.contains("- Morning standup"));
        assert!(updated.contains("## Devday Reflection"));
        assert!(updated.contains("Finished Phase 1."));

        let replaced = upsert_obsidian_section(&updated, "Finished Phase 2.");
        assert!(replaced.contains("- Morning standup"));
        assert!(!replaced.contains("Finished Phase 1."));
        assert!(replaced.contains("Finished Phase 2."));
    }
}
