use crate::model::{
    PublicAppStat, PublicDailyStat, PublicHarnessStat, PublicModelStat, PublicPayload, UsageReport,
};
use std::fs;
use std::io;
use std::path::Path;

/// Builds a strictly allowlisted Zero-PII public payload from an aggregated `UsageReport`.
pub fn build_public_payload(
    report: &UsageReport,
    generated_at: &str,
    handle: Option<String>,
    display_name: Option<String>,
) -> PublicPayload {
    let daily = report
        .daily
        .iter()
        .map(|d| PublicDailyStat {
            date: d.date.clone(),
            by_harness: d
                .by_harness
                .iter()
                .map(|h| PublicHarnessStat {
                    harness: h.harness.clone(),
                    tokens: h.tokens.total(),
                    native_credits: h.costs.native_credits,
                    estimated_usd: h.costs.estimated_usd,
                })
                .collect(),
            by_model: d
                .by_model
                .iter()
                .map(|m| PublicModelStat {
                    model: m.model.clone(),
                    tokens: m.tokens.total(),
                })
                .collect(),
            by_app: d
                .by_app
                .iter()
                .map(|a| PublicAppStat {
                    app: a.app_name.clone(),
                    minutes: a.duration_secs / 60,
                })
                .collect(),
        })
        .collect();

    PublicPayload {
        schema_version: 1,
        generated_at: generated_at.to_string(),
        handle,
        display_name,
        daily,
    }
}

pub fn write_public_json(path: &Path, payload: &PublicPayload) -> io::Result<()> {
    if let Some(parent) = path.parent()
        && !parent.as_os_str().is_empty()
    {
        fs::create_dir_all(parent)?;
    }
    let json = serde_json::to_string_pretty(payload)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
    fs::write(path, json)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{
        ActivityBucket, CodeChurn, CostMode, CostTotals, DailySummary, HarnessSummary,
        ProjectSummary, TokenCounts,
    };

    #[test]
    fn zero_pii_audit_excludes_paths_and_prompts() {
        let report = UsageReport {
            label: "/home/secret/client-repo".to_string(),
            timezone: "UTC".to_string(),
            cost_mode: CostMode::Auto,
            start_date: None,
            end_date: None,
            sessions: 1,
            events: 1,
            tokens: TokenCounts {
                input: 1000,
                output: 500,
                cache_read: 0,
                cache_write: 0,
                reasoning: 0,
            },
            cache_hit_ratio: 0.0,
            code_churn: CodeChurn::default(),
            hourly_tokens: [0; 24],
            costs: CostTotals::default(),
            by_harness: Vec::new(),
            by_model: Vec::new(),
            top_tools: Vec::new(),
            by_project: vec![ProjectSummary {
                project: "secret-client-project".to_string(),
                sessions: 1,
                events: 1,
                tokens: TokenCounts::default(),
                costs: CostTotals::default(),
            }],
            daily: vec![DailySummary {
                date: "2027-01-01".to_string(),
                events: 1,
                tokens: TokenCounts::default(),
                costs: CostTotals::default(),
                by_harness: vec![HarnessSummary {
                    harness: "claude-code".to_string(),
                    sessions: 1,
                    events: 1,
                    tokens: TokenCounts {
                        input: 1000,
                        output: 500,
                        cache_read: 0,
                        cache_write: 0,
                        reasoning: 0,
                    },
                    costs: CostTotals::default(),
                }],
                by_model: Vec::new(),
                by_app: vec![ActivityBucket {
                    date: "2027-01-01".to_string(),
                    app_name: "code".to_string(),
                    duration_secs: 3600,
                }],
            }],
            by_app: Vec::new(),
            warnings_count: 0,
        };

        let payload = build_public_payload(&report, "2027-01-01", Some("dev".into()), None);
        let json = serde_json::to_string(&payload).unwrap();
        assert!(!json.contains("secret"));
        assert!(!json.contains("client-repo"));
        assert!(!json.contains("secret-client-project"));
        assert!(json.contains("\"schema_version\":1"));
        assert!(json.contains("\"minutes\":60"));
    }
}
