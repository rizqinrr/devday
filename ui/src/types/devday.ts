export interface TokenCounts {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
  reasoning: number;
}

export interface CostTotals {
  native_usd: number;
  native_credits: number;
  estimated_usd: number;
  effective_usd: number;
  has_native_usd: boolean;
  has_native_credits: boolean;
  has_estimated_usd: boolean;
}

export interface CodeChurn {
  additions: number;
  deletions: number;
  files: number;
}

export interface HarnessSummary {
  harness: string;
  sessions: number;
  events: number;
  tokens: TokenCounts;
  costs: CostTotals;
}

export interface ModelSummary {
  model: string;
  events: number;
  tokens: TokenCounts;
  costs: CostTotals;
}

export interface ToolSummary {
  tool: string;
  calls: number;
}

export interface ProjectSummary {
  project: string;
  sessions: number;
  events: number;
  tokens: TokenCounts;
  costs: CostTotals;
}

export interface ActivityBucket {
  date: string;
  app_name: string;
  duration_secs: number;
}

export interface DailySummary {
  date: string;
  events: number;
  tokens: TokenCounts;
  costs: CostTotals;
  by_harness: HarnessSummary[];
  by_model: ModelSummary[];
  by_app: ActivityBucket[];
}

export interface MonthlyPoint {
  month: string;
  tokens: number;
  by_harness: Record<string, number>;
  estimated_usd: number;
  native_credits: number;
}

export interface UsageReport {
  label: string;
  timezone: string;
  cost_mode: string;
  start_date: string | null;
  end_date: string | null;
  sessions: number;
  events: number;
  tokens: TokenCounts;
  cache_hit_ratio: number;
  code_churn: CodeChurn;
  hourly_tokens: number[];
  costs: CostTotals;
  by_harness: HarnessSummary[];
  by_model: ModelSummary[];
  top_tools: ToolSummary[];
  by_project: ProjectSummary[];
  daily: DailySummary[];
  by_app: ActivityBucket[];
  warnings_count: number;
}

export interface WrappedSummary {
  year: number;
  timezone: string;
  sessions: number;
  events: number;
  active_days: number;
  longest_streak: number;
  busiest_day: string | null;
  busiest_day_tokens: number;
  peak_hour: number | null;
  favorite_harness: string | null;
  top_model: string | null;
  cache_hit_ratio: number;
  code_churn: CodeChurn;
  tokens: TokenCounts;
  costs: CostTotals;
  by_harness: HarnessSummary[];
  by_model: ModelSummary[];
  top_tools: ToolSummary[];
  top_apps: ActivityBucket[];
}

export interface DashboardPayload {
  current_year: number;
  today: UsageReport;
  by_month_current_year: Record<string, UsageReport>;
  by_year: Record<string, UsageReport>;
  all: UsageReport;
  all_monthly: MonthlyPoint[];
  wrapped_by_year: Record<string, WrappedSummary>;
}
