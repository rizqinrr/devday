use crate::adapters::jsonl::for_each_json_line;
use crate::adapters::{AdapterParseResult, HarnessAdapter, ParseWarning, project_basename};
use crate::config::AppConfig;
use crate::model::{CodeChurn, HarnessKind, TokenCounts, UsageEvent};
use directories::BaseDirs;
use std::fs;
use std::path::{Component, Path, PathBuf};

fn extract_tool_paths(val: &serde_json::Value) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    let Some(arr) = val.get("tool_calls").and_then(|v| v.as_array()) else {
        return paths;
    };
    for tc in arr {
        let Some(args) = tc.get("args") else { continue };
        for key in ["Path", "path", "Cwd", "cwd"] {
            if let Some(raw) = args.get(key).and_then(|v| v.as_str()) {
                if raw.contains("/.gemini/")
                    || raw.contains("\\.gemini\\")
                    || raw.starts_with("/tmp/")
                {
                    continue;
                }
                let p = Path::new(raw);
                if p.is_absolute() {
                    let dir = if key.eq_ignore_ascii_case("cwd") {
                        p.to_path_buf()
                    } else {
                        p.parent().unwrap_or(p).to_path_buf()
                    };
                    paths.push(dir);
                }
            }
        }
    }
    paths
}

fn common_project_name(dirs: &[PathBuf]) -> Option<String> {
    if dirs.is_empty() {
        return None;
    }
    let mut common: Vec<Component<'_>> = dirs[0].components().collect();
    for d in &dirs[1..] {
        let comps: Vec<Component<'_>> = d.components().collect();
        let shared = common
            .iter()
            .zip(comps.iter())
            .take_while(|(a, b)| a == b)
            .count();
        common.truncate(shared);
        if common.len() <= 1 {
            break;
        }
    }
    // Avoid picking overly generic roots like `/` or `C:\`
    let candidate = if common.len() > 2 {
        let mut pb = PathBuf::new();
        for c in common {
            pb.push(c.as_os_str());
        }
        pb
    } else {
        dirs[0].clone()
    };
    project_basename(&candidate.to_string_lossy())
}

pub struct AntigravityAdapter;

impl HarnessAdapter for AntigravityAdapter {
    fn kind(&self) -> HarnessKind {
        HarnessKind::Antigravity
    }

    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf> {
        let root = config
            .custom_log_paths
            .get("antigravity")
            .cloned()
            .or_else(|| {
                BaseDirs::new().map(|b| {
                    b.home_dir()
                        .join(".gemini")
                        .join("antigravity")
                        .join("brain")
                })
            });

        let Some(brain_dir) = root else {
            return Vec::new();
        };
        let Ok(entries) = fs::read_dir(brain_dir) else {
            return Vec::new();
        };

        let mut paths = Vec::new();
        for entry in entries.flatten() {
            let candidate = entry
                .path()
                .join(".system_generated")
                .join("logs")
                .join("transcript_full.jsonl");
            if candidate.is_file() {
                paths.push(candidate);
            }
        }
        paths
    }

    fn parse_path(&self, path: &Path) -> AdapterParseResult {
        let mut out = AdapterParseResult::default();
        let session_id = path
            .ancestors()
            .nth(3)
            .and_then(|p| p.file_name())
            .map(|s| s.to_string_lossy().into_owned());
        let mut last_model: Option<String> = None;
        let mut tool_dirs: Vec<PathBuf> = Vec::new();

        for_each_json_line(
            path,
            |_line_no, val| {
                if let Some(m) = val.get("model").and_then(|v| v.as_str())
                    && !m.is_empty()
                {
                    last_model = Some(m.to_string());
                }
                if tool_dirs.len() < 32 {
                    tool_dirs.extend(extract_tool_paths(&val));
                }

                let usage = val.get("usage");
                let input = usage
                    .and_then(|u| u.get("input_tokens"))
                    .or_else(|| val.get("input_tokens"))
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0);
                let output = usage
                    .and_then(|u| u.get("output_tokens"))
                    .or_else(|| val.get("output_tokens"))
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0);
                let cache_read = usage
                    .and_then(|u| u.get("cache_read_tokens"))
                    .or_else(|| val.get("cache_read_tokens"))
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0);
                let cache_write = usage
                    .and_then(|u| u.get("cache_write_tokens"))
                    .or_else(|| val.get("cache_write_tokens"))
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0);
                let reasoning = usage
                    .and_then(|u| u.get("reasoning_tokens"))
                    .or_else(|| val.get("reasoning_tokens"))
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0);

                let tokens = TokenCounts {
                    input,
                    output,
                    cache_read,
                    cache_write,
                    reasoning,
                };
                if tokens.is_zero() {
                    return;
                }

                let Some(ts) = val
                    .get("created_at")
                    .or_else(|| val.get("timestamp"))
                    .and_then(|v| v.as_str())
                    .and_then(|s| s.parse::<jiff::Timestamp>().ok())
                else {
                    return;
                };

                let model = val
                    .get("model")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
                    .or_else(|| last_model.clone())
                    .unwrap_or_else(|| "unknown".to_string());

                let step_id = val
                    .get("step_index")
                    .and_then(|v| v.as_u64())
                    .map(|idx| format!("{}:{idx}", session_id.as_deref().unwrap_or("session")));

                let tool_names: Vec<String> = val
                    .get("tool_calls")
                    .and_then(|v| v.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|tc| {
                                tc.get("name")
                                    .or_else(|| tc.get("function").and_then(|f| f.get("name")))
                                    .and_then(|v| v.as_str())
                                    .filter(|s| !s.is_empty())
                                    .map(str::to_string)
                            })
                            .collect()
                    })
                    .unwrap_or_default();

                out.events.push(UsageEvent {
                    harness: HarnessKind::Antigravity,
                    timestamp: ts,
                    model,
                    tokens,
                    native_cost: None,
                    request_id: step_id,
                    session_id: session_id.clone(),
                    tool_names,
                    code_churn: CodeChurn::default(),
                    local_project: None,
                });
            },
            |line, message| {
                out.warnings.push(ParseWarning {
                    harness: HarnessKind::Antigravity,
                    path: path.to_path_buf(),
                    line,
                    message,
                });
            },
        );

        let session_project = common_project_name(&tool_dirs);
        if let Some(proj) = session_project {
            for ev in &mut out.events {
                if ev.local_project.is_none() {
                    ev.local_project = Some(proj.clone());
                }
            }
        }

        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_antigravity_fixture_and_skips_corrupt_line() {
        let path = Path::new("tests/fixtures/antigravity_sample.jsonl");
        let res = AntigravityAdapter.parse_path(path);
        assert_eq!(res.events.len(), 2);
        assert_eq!(res.warnings.len(), 1);
        assert_eq!(res.events[0].model, "gemini-2.5-pro");
        assert_eq!(res.events[0].tokens.total(), 1950);
    }

    #[test]
    fn derives_common_project_basename_from_tool_dirs() {
        let dirs = vec![
            PathBuf::from("/workspace/devday/src/adapters"),
            PathBuf::from("/workspace/devday/ui/src"),
        ];
        assert_eq!(common_project_name(&dirs).as_deref(), Some("devday"));
    }
}
