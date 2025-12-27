// Deterministic synthetic DashboardPayload generator (10B+ tokens across 2024-09 .. 2027-01).
// Completely isolated from user logs; emits no "demo" labels inside the payload.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1] : 'ui/public/seed-data.json';

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20270102);

const TIMEZONE = 'Asia/Jakarta';
const CURRENT_DATE = '2027-01-02';
const CURRENT_YEAR = 2027;
const START_YM = [2024, 9];
const END_YM = [2027, 1];

const HARNESS_META = [
  { name: 'antigravity', weight: 0.34, models: ['gemini-4-neon-high', 'gemini-4-hydrogen-medium', 'gemini-3.8-flash'] },
  { name: 'opencode', weight: 0.25, models: ['glm-5.3-flash', 'glm-5.2', 'deepseek-v4.1-flash', 'qwen-3-coder'] },
  { name: 'claude-code', weight: 0.19, models: ['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-4-6'] },
  { name: 'deepseek', weight: 0.11, models: ['deepseek-pro', 'deepseek-v4.1-flash', 'deepseek-reasoner'] },
  { name: 'codex', weight: 0.06, models: ['o4-mini', 'gpt-5.6'] },
  { name: 'kiro', weight: 0.05, models: ['claude-sonnet-4-6', 'claude-opus-5-5'] },
];

const MODEL_PRICE_PER_M = {
  'gemini-4-neon-high': 0.9,
  'gemini-4-hydrogen-medium': 0.35,
  'gemini-3.8-flash': 0.12,
  'glm-5.3-flash': 0.0,
  'glm-5.2': 0.18,
  'deepseek-v4.1-flash': 0.08,
  'deepseek-pro': 0.65,
  'deepseek-reasoner': 0.55,
  'qwen-3-coder': 0.22,
  'claude-fable-5-2': 12.0,
  'claude-opus-5-5': 10.0,
  'claude-sonnet-4-6': 2.8,
  'o4-mini': 1.1,
  'gpt-5.6': 4.5,
};

const TOOL_POOL = ['run_command', 'edit_file', 'read_file', 'write_file', 'search_web', 'list_files', 'grep_search'];
const PROJECT_POOL = ['devday', 'mobile', 'TahfidzKu', 'iqro', 'mumeera.id', 'infra-scripts', 'api-core'];
const APP_POOL = [
  ['code', 1.0],
  ['brave', 0.42],
  ['terminal', 0.36],
  ['obsidian', 0.14],
  ['figma', 0.09],
];

// Months with a short realistic break to exercise zero-gap continuity in All chart.
const GAP_MONTHS = new Set(['2025-03']);

function emptyTokens() {
  return { input: 0, output: 0, cache_read: 0, cache_write: 0, reasoning: 0 };
}
function addTokens(a, b) {
  a.input += b.input;
  a.output += b.output;
  a.cache_read += b.cache_read;
  a.cache_write += b.cache_write;
  a.reasoning += b.reasoning;
}
function tokTotal(t) {
  return t.input + t.output + t.cache_read + t.cache_write + t.reasoning;
}
function emptyCosts() {
  return {
    native_usd: 0,
    native_credits: 0,
    estimated_usd: 0,
    effective_usd: 0,
    has_native_usd: false,
    has_native_credits: false,
    has_estimated_usd: false,
  };
}
function mergeCosts(dst, src) {
  dst.native_usd += src.native_usd;
  dst.native_credits += src.native_credits;
  dst.estimated_usd += src.estimated_usd;
  dst.effective_usd += src.effective_usd;
  dst.has_native_usd ||= src.has_native_usd;
  dst.has_native_credits ||= src.has_native_credits;
  dst.has_estimated_usd ||= src.has_estimated_usd;
}
function cacheRatio(t) {
  const denom = t.input + t.cache_read;
  return denom === 0 ? 0 : t.cache_read / denom;
}

function monthsBetween([sy, sm], [ey, em]) {
  const list = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    list.push([y, m]);
    if (m === 12) {
      y += 1;
      m = 1;
    } else {
      m += 1;
    }
  }
  return list;
}

function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const hourlyShape = [
  0.03, 0.02, 0.01, 0.01, 0.01, 0.02,
  0.03, 0.04, 0.06, 0.09, 0.11, 0.10,
  0.07, 0.08, 0.11, 0.12, 0.10, 0.07,
  0.06, 0.08, 0.10, 0.11, 0.09, 0.06,
];

const allDaily = [];
const allMonthly = [];
const monthList = monthsBetween(START_YM, END_YM);

monthList.forEach(([y, m], mIdx) => {
  const ym = `${y}-${String(m).padStart(2, '0')}`;
  const isGap = GAP_MONTHS.has(ym);
  const growth = 0.55 + (mIdx / monthList.length) * 1.45; // ramps smoothly across 2024->2027
  const maxDay = y === 2027 && m === 1 ? 2 : daysInMonth(y, m);

  const monthHarnessTokens = {};
  let monthTokens = 0;
  let monthEstUsd = 0;
  let monthCredits = 0;

  for (let d = 1; d <= maxDay; d++) {
    if (isGap) continue;
    const dateStr = `${ym}-${String(d).padStart(2, '0')}`;
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const isWeekend = dow === 0 || dow === 6;
    if (isWeekend && rand() < 0.25 && dateStr !== CURRENT_DATE) continue;
    if (!isWeekend && rand() < 0.08 && dateStr !== CURRENT_DATE) continue;

    // Target ~10.8B - 12.2B total across ~700 active days (~16M avg/day scaled by growth)
    const dayScale = (isWeekend ? 0.55 : 1.15) * growth * (0.55 + rand() * 0.95);
    const dayTarget = Math.round(14_000_000 * dayScale);

    const dayTokens = emptyTokens();
    const dayCosts = emptyCosts();
    const hRows = [];
    const mMap = new Map();
    let dayEvents = 0;

    for (const h of HARNESS_META) {
      if (h.name === 'antigravity' && y < 2025) continue;
      if (h.name === 'kiro' && y < 2025) continue;
      if (h.name === 'codex' && rand() < 0.45) continue;
      if (rand() < 0.12 && h.name !== 'opencode') continue;

      const hTok = Math.round(dayTarget * h.weight * (0.7 + rand() * 0.6));
      if (hTok <= 0) continue;

      const cacheRead = Math.round(hTok * (0.81 + rand() * 0.09));
      const input = Math.round(hTok * (0.11 + rand() * 0.04));
      const output = Math.round(hTok * 0.015);
      const cacheWrite = Math.round(hTok * 0.006);
      const reasoning = Math.round(hTok * (h.name === 'deepseek' ? 0.018 : 0.004));
      const t = { input, output, cache_read: cacheRead, cache_write: cacheWrite, reasoning };
      const tot = tokTotal(t);
      const sessions = Math.max(1, Math.round(1 + rand() * (h.name === 'opencode' ? 3 : 2)));
      const events = Math.max(sessions, Math.round(h.name === 'opencode' ? sessions : tot / (180_000 + rand() * 90_000)));

      const c = emptyCosts();
      const modelPick = h.models[Math.floor(rand() * h.models.length)];
      const rate = MODEL_PRICE_PER_M[modelPick] ?? 0.4;
      if (h.name === 'kiro') {
        const cr = +(0.6 + rand() * 3.8).toFixed(2);
        c.native_credits = cr;
        c.has_native_credits = true;
        monthCredits += cr;
      } else if (rate > 0) {
        const est = +(((input * rate + output * rate * 3.5 + cacheRead * rate * 0.1) / 1_000_000)).toFixed(4);
        c.estimated_usd = est;
        c.effective_usd = est;
        c.has_estimated_usd = true;
        monthEstUsd += est;
      }

      if (h.name === 'opencode' && rand() < 0.35) {
        c.native_usd = +(rand() * 0.14).toFixed(4);
        c.has_native_usd = true;
      }

      addTokens(dayTokens, t);
      mergeCosts(dayCosts, c);
      dayEvents += events;
      monthTokens += tot;
      monthHarnessTokens[h.name] = (monthHarnessTokens[h.name] || 0) + tot;

      hRows.push({ harness: h.name, sessions, events, tokens: t, costs: c });

      const prevM = mMap.get(modelPick) || { model: modelPick, events: 0, tokens: emptyTokens(), costs: emptyCosts() };
      prevM.events += events;
      addTokens(prevM.tokens, t);
      mergeCosts(prevM.costs, c);
      mMap.set(modelPick, prevM);
    }

    if (!hRows.length) continue;

    // App focus durations (seconds)
    const baseWorkMins = isWeekend ? 110 + rand() * 160 : 280 + rand() * 240;
    const byApp = APP_POOL.map(([appName, w]) => ({
      date: dateStr,
      app_name: appName,
      duration_secs: Math.round(baseWorkMins * w * (0.7 + rand() * 0.6) * 60),
    }));

    allDaily.push({
      date: dateStr,
      events: dayEvents,
      tokens: dayTokens,
      costs: dayCosts,
      by_harness: hRows.sort((a, b) => tokTotal(b.tokens) - tokTotal(a.tokens)),
      by_model: [...mMap.values()].sort((a, b) => tokTotal(b.tokens) - tokTotal(a.tokens)),
      by_app: byApp,
    });
  }

  allMonthly.push({
    month: ym,
    tokens: monthTokens,
    by_harness: monthHarnessTokens,
    estimated_usd: +monthEstUsd.toFixed(2),
    native_credits: +monthCredits.toFixed(2),
  });
});

function buildReportFromDays(label, days, startDate = null, endDate = null) {
  const tokens = emptyTokens();
  const costs = emptyCosts();
  const hMap = new Map();
  const mMap = new Map();
  const aMap = new Map();
  let sessions = 0;
  let events = 0;

  for (const d of days) {
    addTokens(tokens, d.tokens);
    mergeCosts(costs, d.costs);
    events += d.events;
    for (const h of d.by_harness) {
      sessions += h.sessions;
      const cur = hMap.get(h.harness) || { harness: h.harness, sessions: 0, events: 0, tokens: emptyTokens(), costs: emptyCosts() };
      cur.sessions += h.sessions;
      cur.events += h.events;
      addTokens(cur.tokens, h.tokens);
      mergeCosts(cur.costs, h.costs);
      hMap.set(h.harness, cur);
    }
    for (const m of d.by_model) {
      const cur = mMap.get(m.model) || { model: m.model, events: 0, tokens: emptyTokens(), costs: emptyCosts() };
      cur.events += m.events;
      addTokens(cur.tokens, m.tokens);
      mergeCosts(cur.costs, m.costs);
      mMap.set(m.model, cur);
    }
    for (const a of d.by_app) {
      aMap.set(a.app_name, (aMap.get(a.app_name) || 0) + a.duration_secs);
    }
  }

  const totalTok = tokTotal(tokens);
  const hourlyTokens = hourlyShape.map((w) => Math.round(totalTok * (w / hourlyShape.reduce((a, b) => a + b, 0))));
  const topTools = TOOL_POOL.map((tool, i) => ({
    tool,
    calls: Math.max(0, Math.round((events * (0.45 - i * 0.055)) * (0.85 + rand() * 0.3))),
  })).filter((x) => x.calls > 0).sort((a, b) => b.calls - a.calls);

  const byProject = PROJECT_POOL.map((project, i) => {
    const share = [0.28, 0.21, 0.16, 0.13, 0.1, 0.07, 0.05][i] || 0.03;
    const pTok = {
      input: Math.round(tokens.input * share),
      output: Math.round(tokens.output * share),
      cache_read: Math.round(tokens.cache_read * share),
      cache_write: Math.round(tokens.cache_write * share),
      reasoning: Math.round(tokens.reasoning * share),
    };
    return {
      project,
      sessions: Math.max(1, Math.round(sessions * share)),
      events: Math.max(1, Math.round(events * share)),
      tokens: pTok,
      costs: emptyCosts(),
    };
  }).sort((a, b) => tokTotal(b.tokens) - tokTotal(a.tokens));

  const codeChurn = {
    additions: Math.round(days.length * 420 * (0.85 + rand() * 0.3)),
    deletions: Math.round(days.length * 210 * (0.85 + rand() * 0.3)),
    files: Math.round(days.length * 9 * (0.85 + rand() * 0.3)),
  };

  return {
    label,
    timezone: TIMEZONE,
    cost_mode: 'auto',
    start_date: startDate,
    end_date: endDate,
    sessions,
    events,
    tokens,
    cache_hit_ratio: cacheRatio(tokens),
    code_churn: codeChurn,
    hourly_tokens: hourlyTokens,
    costs,
    by_harness: [...hMap.values()].sort((a, b) => tokTotal(b.tokens) - tokTotal(a.tokens)),
    by_model: [...mMap.values()].sort((a, b) => tokTotal(b.tokens) - tokTotal(a.tokens)),
    top_tools: topTools,
    by_project: byProject,
    daily: days,
    by_app: [...aMap.entries()]
      .map(([app_name, duration_secs]) => ({ date: '', app_name, duration_secs }))
      .sort((a, b) => b.duration_secs - a.duration_secs),
    warnings_count: 0,
  };
}

function longestStreak(days) {
  let best = 0;
  let cur = 0;
  let prev = null;
  for (const d of days) {
    const dt = Date.parse(`${d.date}T00:00:00Z`);
    if (prev !== null && dt - prev === 86_400_000) cur += 1;
    else cur = 1;
    if (cur > best) best = cur;
    prev = dt;
  }
  return best;
}

function buildWrapped(year, report) {
  let busiestDay = null;
  let busiestTokens = 0;
  for (const d of report.daily) {
    const t = tokTotal(d.tokens);
    if (t > busiestTokens) {
      busiestTokens = t;
      busiestDay = d.date;
    }
  }
  let peakHour = null;
  let peakVal = 0;
  report.hourly_tokens.forEach((v, h) => {
    if (v > peakVal) {
      peakVal = v;
      peakHour = h;
    }
  });
  return {
    year,
    timezone: TIMEZONE,
    sessions: report.sessions,
    events: report.events,
    active_days: report.daily.length,
    longest_streak: longestStreak(report.daily),
    busiest_day: busiestDay,
    busiest_day_tokens: busiestTokens,
    peak_hour: peakHour,
    favorite_harness: report.by_harness[0]?.harness ?? null,
    top_model: report.by_model[0]?.model ?? null,
    cache_hit_ratio: report.cache_hit_ratio,
    code_churn: report.code_churn,
    tokens: report.tokens,
    costs: report.costs,
    by_harness: report.by_harness,
    by_model: report.by_model,
    top_tools: report.top_tools,
    top_apps: report.by_app.slice(0, 5),
  };
}

const years = [...new Set([CURRENT_YEAR, ...allDaily.map((d) => Number(d.date.slice(0, 4)))])].sort((a, b) => a - b);
const byYear = {};
const wrappedByYear = {};
for (const y of years) {
  const days = allDaily.filter((d) => d.date.startsWith(`${y}-`));
  const rep = buildReportFromDays(`year ${y}`, days, `${y}-01-01`, `${y}-12-31`);
  byYear[String(y)] = rep;
  wrappedByYear[String(y)] = buildWrapped(y, rep);
}

const byMonthCurrentYear = {};
const curPrefix = `${CURRENT_YEAR}-`;
const curMonths = [...new Set([`${CURRENT_YEAR}-01`, ...allDaily.filter((d) => d.date.startsWith(curPrefix)).map((d) => d.date.slice(0, 7))])].sort();
for (const ym of curMonths) {
  const days = allDaily.filter((d) => d.date.startsWith(`${ym}-`));
  byMonthCurrentYear[ym] = buildReportFromDays(`month ${ym}`, days, `${ym}-01`, `${ym}-31`);
}

const todayDays = allDaily.filter((d) => d.date === CURRENT_DATE);
const allReport = buildReportFromDays('all time', allDaily, allDaily[0]?.date ?? null, CURRENT_DATE);

const payload = {
  current_year: CURRENT_YEAR,
  today: buildReportFromDays(`today ${CURRENT_DATE}`, todayDays, CURRENT_DATE, CURRENT_DATE),
  by_month_current_year: byMonthCurrentYear,
  by_year: byYear,
  all: allReport,
  all_monthly: allMonthly,
  wrapped_by_year: wrappedByYear,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(payload));
const totalB = (tokTotal(allReport.tokens) / 1e9).toFixed(2);
console.log(`Generated ${outPath}: ${totalB}B tokens, ${allDaily.length} active days, ${years.length} years (${years.join(', ')})`);
