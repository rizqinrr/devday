pub mod antigravity;
pub mod claude_code;
pub mod codex;
pub mod copilot;
pub mod cursor;
pub mod deepseek;
pub mod gemini_cli;
pub mod jsonl;
pub mod kiro;
pub mod opencode;
pub mod pi;

use crate::config::AppConfig;
use crate::model::{HarnessKind, UsageEvent};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::thread;

#[derive(Debug, Clone)]
pub struct ParseWarning {
    pub harness: HarnessKind,
    pub path: PathBuf,
    pub line: usize,
    pub message: String,
}

#[derive(Debug, Default)]
pub struct AdapterParseResult {
    pub events: Vec<UsageEvent>,
    pub warnings: Vec<ParseWarning>,
}

pub trait HarnessAdapter: Send + Sync {
    fn kind(&self) -> HarnessKind;
    fn discover_paths(&self, config: &AppConfig) -> Vec<PathBuf>;
    fn parse_path(&self, path: &Path) -> AdapterParseResult;
}

pub struct AdapterRegistry {
    adapters: Vec<Arc<dyn HarnessAdapter>>,
}

impl AdapterRegistry {
    pub fn default_v1() -> Self {
        Self {
            adapters: vec![
                Arc::new(antigravity::AntigravityAdapter),
                Arc::new(claude_code::ClaudeCodeAdapter),
                Arc::new(opencode::OpenCodeAdapter),
                Arc::new(kiro::KiroAdapter),
                Arc::new(codex::CodexAdapter),
                Arc::new(deepseek::DeepSeekAdapter),
                Arc::new(gemini_cli::GeminiCliAdapter),
                Arc::new(copilot::CopilotAdapter),
                Arc::new(pi::PiAdapter),
                Arc::new(cursor::CursorAdapter),
            ],
        }
    }

    pub fn load_all_events(
        &self,
        config: &AppConfig,
        harness_filter: Option<&HarnessKind>,
        modified_since: Option<std::time::SystemTime>,
    ) -> AdapterParseResult {
        let mut jobs: Vec<(Arc<dyn HarnessAdapter>, PathBuf, u64)> = Vec::new();

        for adapter in &self.adapters {
            if let Some(filter) = harness_filter
                && &adapter.kind() != filter
            {
                continue;
            }
            for path in adapter.discover_paths(config) {
                let Ok(meta) = fs::metadata(&path) else {
                    continue;
                };
                if !meta.is_file() {
                    continue;
                }
                if let (Some(since), Ok(mtime)) = (modified_since, meta.modified())
                    && mtime < since
                {
                    continue;
                }
                jobs.push((Arc::clone(adapter), path, meta.len()));
            }
        }

        if jobs.is_empty() {
            return AdapterParseResult::default();
        }

        let workers = thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(2)
            .min(jobs.len())
            .max(1);

        let chunks = chunk_by_size(&jobs, workers);
        let mut merged = AdapterParseResult::default();

        thread::scope(|scope| {
            let handles: Vec<_> = chunks
                .into_iter()
                .map(|chunk| {
                    scope.spawn(move || {
                        let mut local = AdapterParseResult::default();
                        for (adapter, path) in chunk {
                            let res = adapter.parse_path(&path);
                            local.events.extend(res.events);
                            local.warnings.extend(res.warnings);
                        }
                        local
                    })
                })
                .collect();

            for handle in handles {
                if let Ok(part) = handle.join() {
                    merged.events.extend(part.events);
                    merged.warnings.extend(part.warnings);
                }
            }
        });

        merged
    }
}

/// Balances work across threads by file size using greedy largest-first assignment.
pub fn chunk_by_size(
    jobs: &[(Arc<dyn HarnessAdapter>, PathBuf, u64)],
    workers: usize,
) -> Vec<Vec<(Arc<dyn HarnessAdapter>, PathBuf)>> {
    let workers = workers.max(1);
    let mut indices: Vec<usize> = (0..jobs.len()).collect();
    indices.sort_by(|&a, &b| jobs[b].2.cmp(&jobs[a].2));

    let mut loads = vec![0u64; workers];
    let mut buckets: Vec<Vec<(Arc<dyn HarnessAdapter>, PathBuf)>> =
        (0..workers).map(|_| Vec::new()).collect();

    for idx in indices {
        let (target_worker, _) = loads
            .iter()
            .enumerate()
            .min_by_key(|(_, load)| *load)
            .unwrap_or((0, &0));
        loads[target_worker] = loads[target_worker].saturating_add(jobs[idx].2);
        buckets[target_worker].push((Arc::clone(&jobs[idx].0), jobs[idx].1.clone()));
    }

    buckets.into_iter().filter(|b| !b.is_empty()).collect()
}

pub fn project_basename(raw_path: &str) -> Option<String> {
    let trimmed = raw_path.trim().trim_end_matches(['/', '\\']);
    if trimmed.is_empty() {
        return None;
    }
    let name = trimmed.rsplit(['/', '\\']).next()?.trim();
    if name.is_empty() {
        None
    } else {
        Some(name.to_string())
    }
}

pub fn walk_files_matching<F>(root: &Path, predicate: &F, out: &mut Vec<PathBuf>)
where
    F: Fn(&Path) -> bool,
{
    let Ok(entries) = fs::read_dir(root) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if file_type.is_dir() {
            walk_files_matching(&path, predicate, out);
        } else if file_type.is_file() && predicate(&path) {
            out.push(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct DummyAdapter;

    impl HarnessAdapter for DummyAdapter {
        fn kind(&self) -> HarnessKind {
            HarnessKind::Custom("dummy".to_string())
        }
        fn discover_paths(&self, _config: &AppConfig) -> Vec<PathBuf> {
            Vec::new()
        }
        fn parse_path(&self, _path: &Path) -> AdapterParseResult {
            AdapterParseResult::default()
        }
    }

    #[test]
    fn chunk_by_size_balances_skewed_work() {
        let adapter: Arc<dyn HarnessAdapter> = Arc::new(DummyAdapter);
        let jobs = vec![
            (Arc::clone(&adapter), PathBuf::from("big.jsonl"), 1000),
            (Arc::clone(&adapter), PathBuf::from("s1.jsonl"), 200),
            (Arc::clone(&adapter), PathBuf::from("s2.jsonl"), 200),
            (Arc::clone(&adapter), PathBuf::from("s3.jsonl"), 200),
            (Arc::clone(&adapter), PathBuf::from("s4.jsonl"), 200),
        ];
        let chunks = chunk_by_size(&jobs, 2);
        assert_eq!(chunks.len(), 2);
        let total: usize = chunks.iter().map(|c| c.len()).sum();
        assert_eq!(total, 5);
    }
}
