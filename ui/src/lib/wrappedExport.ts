import { fmtCostBreakdown, fmtTokens, tokenTotal } from './format';
import { providerSvgString } from './providerIcons';
import type { ModelSummary, UsageReport, WrappedSummary } from '../types/devday';

export type WrappedThemeId =
  | 'pop'
  | 'receipt'
  | 'boarding'
  | 'collector'
  | 'terminal'
  | 'obsidian'
  | 'swiss'
  | 'blueprint';

export type WrappedRatio = 'mobile' | 'square' | 'wide';

export interface WrappedThemeMeta {
  id: WrappedThemeId;
  name: string;
  swatch: string;
  tag: string;
}

export const WRAPPED_THEMES: WrappedThemeMeta[] = [
  { id: 'pop', name: 'Pop Collage', swatch: '#facc15', tag: 'Vibrant' },
  { id: 'receipt', name: 'Dev Receipt', swatch: '#e2e8f0', tag: 'Playful' },
  { id: 'boarding', name: 'Boarding Pass', swatch: '#2563eb', tag: 'Ticket' },
  { id: 'collector', name: 'Collector Card', swatch: '#0ea5e9', tag: 'Stat Card' },
  { id: 'terminal', name: 'Terminal', swatch: '#22c55e', tag: 'CLI' },
  { id: 'obsidian', name: 'Obsidian Bento', swatch: '#18181b', tag: 'Dark' },
  { id: 'swiss', name: 'Swiss Poster', swatch: '#1d4ed8', tag: 'Graphic' },
  { id: 'blueprint', name: 'Blueprint', swatch: '#0f2942', tag: 'Spec' },
];

export function computeMonthly12(report?: UsageReport): number[] {
  const out = new Array<number>(12).fill(0);
  if (!report) return out;
  for (const d of report.daily) {
    const m = Number(d.date.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) out[m] += tokenTotal(d.tokens);
  }
  return out;
}

export function getArchetypes(w: WrappedSummary): string[] {
  const badges: string[] = [];
  if (w.peak_hour != null) {
    if (w.peak_hour >= 22 || w.peak_hour <= 3) badges.push('Night Owl');
    else if (w.peak_hour >= 5 && w.peak_hour <= 9) badges.push('Early Bird');
    else badges.push('Deep Focus');
  }
  if (w.cache_hit_ratio >= 0.8) badges.push('Cache Master');
  if (w.by_harness.length >= 4) badges.push('Multi-Harness');
  else if (w.longest_streak >= 14) badges.push('Streak Builder');
  return badges.slice(0, 2);
}

export function getRarityTier(totalTokens: number): string {
  if (totalTokens >= 10e9) return 'MYTHIC · 10B+ CLUB';
  if (totalTokens >= 1e9) return 'LEGENDARY · 1B+ CLUB';
  if (totalTokens >= 100e6) return 'EPIC · 100M+ CLUB';
  return 'RARE · BUILDER';
}

function escXml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch),
  );
}

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function svgBarcode(x: number, y: number, w: number, h: number, fill: string): string {
  const bars: string[] = [];
  let cx = x;
  let i = 0;
  while (cx < x + w - 4) {
    const bw = ((i * 7 + 3) % 4) + 1.5;
    if (i % 2 === 0) {
      bars.push(`<rect x="${cx.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${h}" fill="${fill}"/>`);
    }
    cx += bw + 2.2;
    i += 1;
  }
  return bars.join('');
}

function svgSparkline(
  monthly: number[],
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  emptyFill: string,
): string {
  const max = Math.max(...monthly, 1);
  const gap = 5;
  const bw = (w - gap * 11) / 12;
  return monthly
    .map((v, idx) => {
      const bh = v > 0 ? Math.max(6, Math.round((v / max) * h)) : 4;
      const bx = x + idx * (bw + gap);
      const by = y + h - bh;
      return `<rect x="${bx.toFixed(1)}" y="${by}" width="${bw.toFixed(1)}" height="${bh}" rx="3" fill="${v > 0 ? fill : emptyFill}"/>`;
    })
    .join('');
}

function svgTopModels(
  models: ModelSummary[],
  x: number,
  y: number,
  w: number,
  opts: {
    title: string;
    ink: string;
    muted: string;
    accent: string;
    border: string;
    iconOverride?: string;
    rowGap?: number;
  },
): string {
  const top5 = models.slice(0, 5);
  const rowGap = opts.rowGap ?? 32;
  const maxChars = w < 360 ? 22 : 28;
  const header = `<text x="${x}" y="${y}" fill="${opts.muted}" font-family="ui-monospace,monospace" font-size="11" font-weight="700">${escXml(opts.title)}</text>`;
  if (top5.length === 0) {
    return `${header}<text x="${x}" y="${y + 24}" fill="${opts.muted}" font-family="ui-monospace,monospace" font-size="12">No model data</text>`;
  }
  const rows = top5
    .map((m, idx) => {
      const ry = y + 26 + idx * rowGap;
      const icon = providerSvgString(m.model, x, ry - 12, 14, opts.iconOverride);
      const name = escXml(truncate(m.model, maxChars));
      const tok = escXml(fmtTokens(tokenTotal(m.tokens)));
      const line =
        idx < top5.length - 1
          ? `<line x1="${x}" y1="${ry + 10}" x2="${x + w}" y2="${ry + 10}" stroke="${opts.border}" stroke-opacity="0.5"/>`
          : '';
      return `${icon}
        <text x="${x + 22}" y="${ry}" fill="${opts.ink}" font-family="ui-monospace,monospace" font-size="13" font-weight="600">${name}</text>
        <text x="${x + w}" y="${ry}" text-anchor="end" fill="${opts.accent}" font-family="ui-monospace,monospace" font-size="13" font-weight="700">${tok}</text>
        ${line}`;
    })
    .join('');
  return `${header}${rows}`;
}

export function buildWrappedSvg(
  theme: WrappedThemeId,
  w: WrappedSummary,
  ratio: WrappedRatio,
  monthly12: number[],
): string {
  const [W, H] = ratio === 'mobile' ? [540, 960] : ratio === 'square' ? [720, 720] : [960, 540];
  const isWide = ratio === 'wide';
  const total = tokenTotal(w.tokens);
  const totalStr = fmtTokens(total);
  const cost = fmtCostBreakdown(w.costs);
  const peak = w.peak_hour != null ? `${String(w.peak_hour).padStart(2, '0')}:00` : '-';
  const archetypes = getArchetypes(w).join(' · ') || 'Builder';
  const rarity = getRarityTier(total);

  if (theme === 'receipt') {
    const modelsX = isWide ? 510 : 58;
    const modelsY = isWide ? 156 : 368;
    const modelsW = isWide ? W - 568 : W - 116;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <rect width="${W}" height="${H}" fill="#e2e8f0"/>
      <rect x="34" y="28" width="${W - 68}" height="${H - 56}" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
      <text x="${W / 2}" y="74" text-anchor="middle" fill="#09090b" font-family="ui-monospace,monospace" font-size="22" font-weight="800">DEVDAY RECEIPT</text>
      <text x="${W / 2}" y="98" text-anchor="middle" fill="#64748b" font-family="ui-monospace,monospace" font-size="12">YEAR ${w.year} · ${escXml(w.timezone)} · ZERO-PII</text>
      <line x1="56" y1="120" x2="${W - 56}" y2="120" stroke="#94a3b8" stroke-dasharray="6 5"/>
      <text x="58" y="156" fill="#64748b" font-family="ui-monospace,monospace" font-size="12">TOTAL TOKENS</text>
      <text x="58" y="204" fill="#2563eb" font-family="ui-monospace,monospace" font-size="40" font-weight="800">${escXml(totalStr)}</text>
      <text x="58" y="236" fill="#334155" font-family="ui-monospace,monospace" font-size="13">SESSIONS: ${w.sessions} · EVENTS: ${w.events}</text>
      <text x="58" y="262" fill="#334155" font-family="ui-monospace,monospace" font-size="13">ACTIVE: ${w.active_days}d · STREAK: ${w.longest_streak}d · PEAK: ${peak}</text>
      <text x="58" y="288" fill="#334155" font-family="ui-monospace,monospace" font-size="13">CACHE: ${(w.cache_hit_ratio * 100).toFixed(1)}% · VALUE: ${escXml(cost.primary)}</text>
      <text x="58" y="314" fill="#334155" font-family="ui-monospace,monospace" font-size="13">HARNESS: ${escXml(w.favorite_harness ?? '-')}</text>
      ${!isWide ? `<line x1="56" y1="340" x2="${W - 56}" y2="340" stroke="#94a3b8" stroke-dasharray="6 5"/>` : ''}
      ${svgTopModels(w.by_model, modelsX, modelsY, modelsW, {
        title: 'TOP 5 MODELS (ITEMIZED)',
        ink: '#09090b',
        muted: '#64748b',
        accent: '#09090b',
        border: '#cbd5e1',
        rowGap: isWide ? 34 : 38,
      })}
      <line x1="56" y1="${H - 126}" x2="${W - 56}" y2="${H - 126}" stroke="#94a3b8" stroke-dasharray="6 5"/>
      ${svgBarcode(90, H - 108, W - 180, 40, '#09090b')}
      <text x="${W / 2}" y="${H - 48}" text-anchor="middle" fill="#64748b" font-family="ui-monospace,monospace" font-size="11">THANK YOU FOR SHIPPING · DEVDAY</text>
    </svg>`;
  }

  if (theme === 'pop') {
    const modelsX = isWide ? 500 : 62;
    const modelsY = isWide ? 186 : 444;
    const modelsW = isWide ? W - 562 : W - 124;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <rect width="${W}" height="${H}" fill="#fef08a"/>
      <rect x="34" y="34" width="${W - 68}" height="${H - 68}" rx="20" fill="#09090b"/>
      <rect x="26" y="26" width="${W - 68}" height="${H - 68}" rx="20" fill="#ffffff" stroke="#09090b" stroke-width="3"/>
      <rect x="48" y="48" width="${W - 112}" height="90" rx="14" fill="#2563eb" stroke="#09090b" stroke-width="2.5"/>
      <text x="68" y="82" fill="#fef08a" font-family="ui-monospace,monospace" font-size="13" font-weight="800">DEVDAY WRAPPED · ${escXml(archetypes.toUpperCase())}</text>
      <text x="68" y="124" fill="#ffffff" font-family="system-ui,sans-serif" font-size="42" font-weight="900">${w.year}</text>
      <rect x="48" y="156" width="${isWide ? 420 : W - 112}" height="118" rx="14" fill="#fde047" stroke="#09090b" stroke-width="2.5"/>
      <text x="68" y="186" fill="#09090b" font-family="ui-monospace,monospace" font-size="12" font-weight="700">TOTAL TOKENS SHIPPED</text>
      <text x="68" y="238" fill="#09090b" font-family="ui-monospace,monospace" font-size="48" font-weight="900">${escXml(totalStr)}</text>
      <text x="68" y="262" fill="#09090b" font-family="ui-monospace,monospace" font-size="12">${w.sessions} sess · ${(w.cache_hit_ratio * 100).toFixed(1)}% cache · ${escXml(cost.primary)}</text>
      <rect x="48" y="290" width="${isWide ? 202 : Math.floor((W - 126) / 2)}" height="82" rx="14" fill="#fb7185" stroke="#09090b" stroke-width="2.5"/>
      <text x="64" y="318" fill="#09090b" font-family="ui-monospace,monospace" font-size="11" font-weight="700">ACTIVE / STREAK</text>
      <text x="64" y="352" fill="#09090b" font-family="ui-monospace,monospace" font-size="22" font-weight="900">${w.active_days}d / ${w.longest_streak}d</text>
      <rect x="${isWide ? 266 : Math.floor(W / 2) + 2}" y="290" width="${isWide ? 202 : Math.floor((W - 126) / 2)}" height="82" rx="14" fill="#93c5fd" stroke="#09090b" stroke-width="2.5"/>
      <text x="${isWide ? 282 : Math.floor(W / 2) + 18}" y="318" fill="#09090b" font-family="ui-monospace,monospace" font-size="11" font-weight="700">TOP HARNESS</text>
      <text x="${isWide ? 282 : Math.floor(W / 2) + 18}" y="352" fill="#09090b" font-family="ui-monospace,monospace" font-size="20" font-weight="900">${escXml(w.favorite_harness ?? '-')}</text>
      <rect x="${isWide ? 484 : 48}" y="${isWide ? 156 : 416}" width="${isWide ? W - 532 : W - 112}" height="${isWide ? 216 : 210}" rx="14" fill="#ffffff" stroke="#09090b" stroke-width="2.5"/>
      ${svgTopModels(w.by_model, modelsX, modelsY, modelsW, {
        title: 'TOP 5 MODELS',
        ink: '#09090b',
        muted: '#475569',
        accent: '#2563eb',
        border: '#e2e8f0',
        rowGap: 34,
      })}
      ${svgSparkline(monthly12, 48, H - 142, W - 112, 54, '#2563eb', '#e2e8f0')}
      <text x="48" y="${H - 58}" fill="#09090b" font-family="ui-monospace,monospace" font-size="12" font-weight="700">devday · zero-pii · peak ${peak}</text>
      <text x="${W - 64}" y="${H - 58}" text-anchor="end" fill="#09090b" font-family="ui-monospace,monospace" font-size="12" font-weight="700">${escXml(w.timezone)}</text>
    </svg>`;
  }

  const palette: Record<
    Exclude<WrappedThemeId, 'receipt' | 'pop'>,
    { bg: string; card: string; border: string; ink: string; muted: string; accent: string; subBar: string; iconOverride?: string }
  > = {
    boarding: { bg: '#eff6ff', card: '#ffffff', border: '#bfdbfe', ink: '#09090b', muted: '#475569', accent: '#2563eb', subBar: '#dbeafe' },
    collector: { bg: '#0b1120', card: '#111827', border: '#38bdf8', ink: '#f8fafc', muted: '#94a3b8', accent: '#38bdf8', subBar: '#1e293b' },
    terminal: { bg: '#090d16', card: '#0f172a', border: '#1e293b', ink: '#e2e8f0', muted: '#94a3b8', accent: '#22c55e', subBar: '#1e293b' },
    obsidian: { bg: '#09090b', card: '#111318', border: '#27272a', ink: '#f8fafc', muted: '#94a3b8', accent: '#3b82f6', subBar: '#27272a' },
    swiss: { bg: '#1d4ed8', card: '#1d4ed8', border: '#60a5fa', ink: '#ffffff', muted: '#dbeafe', accent: '#ffffff', subBar: '#3b82f6', iconOverride: '#ffffff' },
    blueprint: { bg: '#0f2942', card: '#0f2942', border: '#38bdf8', ink: '#e0f2fe', muted: '#7dd3fc', accent: '#38bdf8', subBar: '#1e3a5f', iconOverride: '#7dd3fc' },
  };
  const p = palette[theme];
  const headerTag =
    theme === 'collector'
      ? rarity
      : theme === 'boarding'
        ? `BOARDING PASS · ${w.year}-01 -> ${w.year}-12`
        : theme === 'terminal'
          ? `$ devday wrapped ${w.year}`
          : theme === 'blueprint'
            ? `SPEC SHEET // REV ${w.year}`
            : `DEVDAY · YEAR IN REVIEW`;

  const modelsX = isWide ? 506 : 56;
  const modelsY = isWide ? 186 : ratio === 'square' ? 430 : 492;
  const modelsW = isWide ? W - 562 : W - 112;
  const sparkW = isWide ? 410 : W - 112;
  const sparkY = isWide ? 364 : ratio === 'square' ? 344 : 292;
  const sparkH = isWide ? 54 : 56;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="20" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="56" y="74" fill="${p.accent}" font-family="ui-monospace,monospace" font-size="13" font-weight="700">${escXml(headerTag)}</text>
    <text x="56" y="130" fill="${p.ink}" font-family="system-ui,sans-serif" font-size="52" font-weight="800">${w.year}</text>
    <text x="${W - 56}" y="122" text-anchor="end" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="13">${escXml(archetypes)}</text>
    <line x1="56" y1="152" x2="${W - 56}" y2="152" stroke="${p.border}"/>
    <text x="56" y="184" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">TOTAL TOKENS</text>
    <text x="56" y="232" fill="${p.ink}" font-family="ui-monospace,monospace" font-size="44" font-weight="800">${escXml(totalStr)}</text>
    <text x="56" y="260" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="12">${w.sessions} sess · ${(w.cache_hit_ratio * 100).toFixed(1)}% cache · ${escXml(cost.primary)}</text>
    ${svgSparkline(monthly12, 56, sparkY, sparkW, sparkH, p.accent, p.subBar)}
    <text x="56" y="${isWide ? 298 : 386}" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">ACTIVE / STREAK</text>
    <text x="56" y="${isWide ? 324 : 412}" fill="${p.ink}" font-family="ui-monospace,monospace" font-size="20" font-weight="700">${w.active_days}d / ${w.longest_streak}d</text>
    <text x="${isWide ? 256 : Math.round(W / 2)}" y="${isWide ? 298 : 386}" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">HARNESS · PEAK</text>
    <text x="${isWide ? 256 : Math.round(W / 2)}" y="${isWide ? 324 : 412}" fill="${p.accent}" font-family="ui-monospace,monospace" font-size="19" font-weight="700">${escXml(w.favorite_harness ?? '-')} · ${peak}</text>
    ${svgTopModels(w.by_model, modelsX, modelsY, modelsW, {
      title: 'TOP 5 MODELS',
      ink: p.ink,
      muted: p.muted,
      accent: p.accent,
      border: p.border,
      iconOverride: p.iconOverride,
      rowGap: isWide ? 38 : ratio === 'square' ? 34 : 38,
    })}
    ${theme === 'boarding' && !isWide ? svgBarcode(56, H - 114, W - 112, 34, '#09090b') : ''}
    <text x="56" y="${H - 52}" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">devday · local-only · zero-pii</text>
    <text x="${W - 56}" y="${H - 52}" text-anchor="end" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">${escXml(w.timezone)}</text>
  </svg>`;
}
