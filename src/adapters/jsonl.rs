use std::fs::File;
use std::io::{BufRead, BufReader};
use std::path::Path;

/// Reads a JSONL file line by line without loading the whole file into memory.
///
/// Blank lines are skipped. Malformed lines invoke `on_warning(line_number, message)`
/// and never abort scanning the remaining lines.
pub fn for_each_json_line<F, W>(path: &Path, mut on_value: F, mut on_warning: W)
where
    F: FnMut(usize, serde_json::Value),
    W: FnMut(usize, String),
{
    let file = match File::open(path) {
        Ok(f) => f,
        Err(err) => {
            on_warning(0, format!("failed to open {}: {err}", path.display()));
            return;
        }
    };

    let reader = BufReader::new(file);
    for (idx, line_res) in reader.lines().enumerate() {
        let line_no = idx + 1;
        let line = match line_res {
            Ok(l) => l,
            Err(err) => {
                on_warning(line_no, format!("read error: {err}"));
                continue;
            }
        };
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        match serde_json::from_str::<serde_json::Value>(trimmed) {
            Ok(value) => on_value(line_no, value),
            Err(err) => on_warning(line_no, format!("invalid json: {err}")),
        }
    }
}
