use crate::config::UserPricingConfig;
use crate::model::{CostMode, CostSource, EvaluatedCost, UsageEvent};
use rustc_hash::FxHashMap;
use serde::Deserialize;

const DEFAULT_PRICES_JSON: &str = include_str!("default_prices.json");

#[derive(Debug, Clone, Deserialize)]
pub struct ModelPrice {
    pub input_per_m: f64,
    pub output_per_m: f64,
    pub cache_read_per_m: Option<f64>,
    pub cache_write_per_m: Option<f64>,
    pub long_context_threshold: Option<u64>,
    pub long_context_input_per_m: Option<f64>,
    pub long_context_output_per_m: Option<f64>,
    pub multiplier: Option<f64>,
}

pub struct PricingEngine {
    prices: FxHashMap<String, ModelPrice>,
}

impl PricingEngine {
    pub fn load(overrides: &UserPricingConfig) -> Self {
        let mut prices: FxHashMap<String, ModelPrice> = serde_json::from_str::<
            std::collections::HashMap<String, ModelPrice>,
        >(DEFAULT_PRICES_JSON)
        .unwrap_or_default()
        .into_iter()
        .map(|(k, v)| (normalize_model_key(&k), v))
        .collect();

        for (name, ov) in &overrides.models {
            prices.insert(
                normalize_model_key(name),
                ModelPrice {
                    input_per_m: ov.input_per_m,
                    output_per_m: ov.output_per_m,
                    cache_read_per_m: ov.cache_read_per_m,
                    cache_write_per_m: ov.cache_write_per_m,
                    long_context_threshold: ov.long_context_threshold,
                    long_context_input_per_m: ov.long_context_input_per_m,
                    long_context_output_per_m: ov.long_context_output_per_m,
                    multiplier: ov.multiplier,
                },
            );
        }

        Self { prices }
    }

    pub fn lookup(&self, model: &str) -> Option<&ModelPrice> {
        let key = normalize_model_key(model);
        if let Some(exact) = self.prices.get(&key) {
            return Some(exact);
        }

        // Longest prefix match handles dated variants (e.g. claude-sonnet-4-20250514).
        self.prices
            .iter()
            .filter(|(prefix, _)| key.starts_with(prefix.as_str()))
            .max_by_key(|(prefix, _)| prefix.len())
            .map(|(_, price)| price)
    }

    pub fn estimate_usd(&self, event: &UsageEvent) -> Option<f64> {
        let price = self.lookup(&event.model)?;
        let tokens = &event.tokens;

        let total_input_context = tokens
            .input
            .saturating_add(tokens.cache_read)
            .saturating_add(tokens.cache_write);
        let is_long = price
            .long_context_threshold
            .is_some_and(|t| total_input_context > t);

        let input_rate = if is_long {
            price.long_context_input_per_m.unwrap_or(price.input_per_m)
        } else {
            price.input_per_m
        };
        let output_rate = if is_long {
            price
                .long_context_output_per_m
                .unwrap_or(price.output_per_m)
        } else {
            price.output_per_m
        };
        let cache_read_rate = price.cache_read_per_m.unwrap_or(input_rate);
        let cache_write_rate = price.cache_write_per_m.unwrap_or(input_rate);

        let base = (tokens.input as f64 * input_rate
            + (tokens.output.saturating_add(tokens.reasoning)) as f64 * output_rate
            + tokens.cache_read as f64 * cache_read_rate
            + tokens.cache_write as f64 * cache_write_rate)
            / 1_000_000.0;

        let mult = price.multiplier.unwrap_or(1.0);
        Some(base * mult)
    }

    pub fn evaluate_event_cost(&self, event: &UsageEvent, mode: CostMode) -> EvaluatedCost {
        let native_usd = event.native_cost.and_then(|c| c.usd());
        let native_credits = event.native_cost.and_then(|c| c.total_credits());
        let estimated_usd = self.estimate_usd(event);

        let (effective_usd, source) = match mode {
            CostMode::Auto => {
                if let Some(usd) = native_usd {
                    (Some(usd), CostSource::Native)
                } else if native_credits.is_some() {
                    (None, CostSource::Native)
                } else if let Some(est) = estimated_usd {
                    (Some(est), CostSource::Estimated)
                } else {
                    (None, CostSource::Unavailable)
                }
            }
            CostMode::Calculate => {
                if let Some(est) = estimated_usd {
                    (Some(est), CostSource::Estimated)
                } else {
                    (None, CostSource::Unavailable)
                }
            }
            CostMode::Display => {
                if let Some(usd) = native_usd {
                    (Some(usd), CostSource::Native)
                } else if native_credits.is_some() {
                    (None, CostSource::Native)
                } else {
                    (None, CostSource::Unavailable)
                }
            }
        };

        EvaluatedCost {
            native_usd,
            native_credits,
            estimated_usd,
            effective_usd,
            source,
        }
    }
}

fn normalize_model_key(raw: &str) -> String {
    let lower = raw.trim().to_ascii_lowercase();
    let stripped = lower
        .rsplit_once('/')
        .map(|(_, tail)| tail)
        .unwrap_or(lower.as_str());
    stripped.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::ModelPriceOverride;
    use crate::model::{CodeChurn, HarnessKind, NativeCost, TokenCounts};

    fn sample_event(
        model: &str,
        tokens: TokenCounts,
        native_cost: Option<NativeCost>,
    ) -> UsageEvent {
        UsageEvent {
            harness: HarnessKind::ClaudeCode,
            timestamp: jiff::Timestamp::UNIX_EPOCH,
            model: model.to_string(),
            tokens,
            native_cost,
            request_id: None,
            session_id: None,
            tool_names: Vec::new(),
            code_churn: CodeChurn::default(),
            local_project: None,
        }
    }

    #[test]
    fn calculates_standard_and_cache_tokens() {
        let engine = PricingEngine::load(&UserPricingConfig::default());
        let ev = sample_event(
            "anthropic/claude-sonnet-4-20250514",
            TokenCounts {
                input: 100_000,
                output: 10_000,
                cache_read: 50_000,
                cache_write: 10_000,
                reasoning: 0,
            },
            None,
        );
        let usd = engine.estimate_usd(&ev).unwrap();
        // 0.30 + 0.15 + 0.015 + 0.0375 = 0.5025 (total input context 160k <= 200k)
        assert!((usd - 0.5025).abs() < 1e-6);
    }

    #[test]
    fn applies_long_context_tier() {
        let engine = PricingEngine::load(&UserPricingConfig::default());
        let ev = sample_event(
            "claude-sonnet-4",
            TokenCounts {
                input: 250_000,
                output: 100_000,
                cache_read: 0,
                cache_write: 0,
                reasoning: 0,
            },
            None,
        );
        let usd = engine.estimate_usd(&ev).unwrap();
        // Long context: 0.25 * 6.0 + 0.1 * 22.5 = 1.5 + 2.25 = 3.75
        assert!((usd - 3.75).abs() < 1e-6);
    }

    #[test]
    fn respects_cost_modes_and_overrides() {
        let mut overrides = UserPricingConfig::default();
        overrides.models.insert(
            "custom-model".to_string(),
            ModelPriceOverride {
                input_per_m: 10.0,
                output_per_m: 20.0,
                cache_read_per_m: None,
                cache_write_per_m: None,
                long_context_threshold: None,
                long_context_input_per_m: None,
                long_context_output_per_m: None,
                multiplier: None,
            },
        );
        let engine = PricingEngine::load(&overrides);
        let ev = sample_event(
            "custom-model",
            TokenCounts {
                input: 1_000_000,
                output: 500_000,
                cache_read: 0,
                cache_write: 0,
                reasoning: 0,
            },
            Some(NativeCost::Usd { amount: 4.0 }),
        );

        let auto = engine.evaluate_event_cost(&ev, CostMode::Auto);
        assert_eq!(auto.source, CostSource::Native);
        assert_eq!(auto.effective_usd, Some(4.0));

        let calc = engine.evaluate_event_cost(&ev, CostMode::Calculate);
        assert_eq!(calc.source, CostSource::Estimated);
        assert!((calc.effective_usd.unwrap() - 20.0).abs() < 1e-6);

        let disp = engine.evaluate_event_cost(&ev, CostMode::Display);
        assert_eq!(disp.source, CostSource::Native);
        assert_eq!(disp.effective_usd, Some(4.0));
    }
}
