import { fmtCostBreakdown, fmtTokens, tokenTotal } from './format';
import type { UsageReport, WrappedSummary } from '../types/devday';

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

export function buildWrappedSvg(
  theme: WrappedThemeId,
  w: WrappedSummary,
  ratio: WrappedRatio,
  monthly12: number[],
): string {
  const [W, H] = ratio === 'mobile' ? [540, 960] : ratio === 'square' ? [720, 720] : [960, 540];
  const total = tokenTotal(w.tokens);
  const totalStr = fmtTokens(total);
  const cost = fmtCostBreakdown(w.costs);
  const topTool = w.top_tools[0] ? `${w.top_tools[0].tool} (${w.top_tools[0].calls})` : '-';
  const peak = w.peak_hour != null ? `${String(w.peak_hour).padStart(2, '0')}:00` : '-';
  const archetypes = getArchetypes(w).join(' · ') || 'Builder';
  const rarity = getRarityTier(total);

  if (theme === 'receipt') {
    const items = w.by_harness.slice(0, 4);
    const rowsSvg = items
      .map((h, i) => {
        const y = 395 + i * 32;
        return `<text x="58" y="${y}" fill="#09090b" font-family="ui-monospace,monospace" font-size="14">${i + 1}x ${escXml(h.harness.toUpperCase())}</text>
        <text x="${W - 58}" y="${y}" text-anchor="end" fill="#09090b" font-family="ui-monospace,monospace" font-size="14" font-weight="700">${escXml(fmtTokens(tokenTotal(h.tokens)))}</text>`;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <rect width="${W}" height="${H}" fill="#e2e8f0"/>
      <rect x="34" y="28" width="${W - 68}" height="${H - 56}" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
      <text x="${W / 2}" y="76" text-anchor="middle" fill="#09090b" font-family="ui-monospace,monospace" font-size="22" font-weight="800">DEVDAY RECEIPT</text>
      <text x="${W / 2}" y="100" text-anchor="middle" fill="#64748b" font-family="ui-monospace,monospace" font-size="12">YEAR ${w.year} · ${escXml(w.timezone)} · ZERO-PII</text>
      <line x1="56" y1="124" x2="${W - 56}" y2="124" stroke="#94a3b8" stroke-dasharray="6 5"/>
      <text x="58" y="156" fill="#64748b" font-family="ui-monospace,monospace" font-size="12">QTY  DESCRIPTION</text>
      <text x="${W - 58}" y="156" text-anchor="end" fill="#64748b" font-family="ui-monospace,monospace" font-size="12">TOKENS</text>
      <text x="58" y="198" fill="#09090b" font-family="ui-monospace,monospace" font-size="15" font-weight="700">TOTAL TOKENS</text>
      <text x="${W - 58}" y="204" text-anchor="end" fill="#2563eb" font-family="ui-monospace,monospace" font-size="34" font-weight="800">${escXml(totalStr)}</text>
      <text x="58" y="242" fill="#334155" font-family="ui-monospace,monospace" font-size="13">SESSIONS: ${w.sessions}   EVENTS: ${w.events}</text>
      <text x="58" y="268" fill="#334155" font-family="ui-monospace,monospace" font-size="13">ACTIVE DAYS: ${w.active_days}   STREAK: ${w.longest_streak}d   PEAK: ${peak}</text>
      <text x="58" y="294" fill="#334155" font-family="ui-monospace,monospace" font-size="13">CACHE HIT: ${(w.cache_hit_ratio * 100).toFixed(1)}%   VALUE: ${escXml(cost.primary)}</text>
      <text x="58" y="320" fill="#334155" font-family="ui-monospace,monospace" font-size="13">TOP MODEL: ${escXml(w.top_model ?? '-')}</text>
      <line x1="56" y1="346" x2="${W - 56}" y2="346" stroke="#94a3b8" stroke-dasharray="6 5"/>
      <text x="58" y="368" fill="#64748b" font-family="ui-monospace,monospace" font-size="11">HARNESS BREAKDOWN</text>
      ${rowsSvg}
      <line x1="56" y1="${H - 132}" x2="${W - 56}" y2="${H - 132}" stroke="#94a3b8" stroke-dasharray="6 5"/>
      ${svgBarcode(90, H - 114, W - 180, 44, '#09090b')}
      <text x="${W / 2}" y="${H - 48}" text-anchor="middle" fill="#64748b" font-family="ui-monospace,monospace" font-size="11">THANK YOU FOR SHIPPING · DEVDAY</text>
    </svg>`;
  }

  if (theme === 'pop') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <rect width="${W}" height="${H}" fill="#fef08a"/>
      <rect x="34" y="34" width="${W - 68}" height="${H - 68}" rx="20" fill="#09090b"/>
      <rect x="26" y="26" width="${W - 68}" height="${H - 68}" rx="20" fill="#ffffff" stroke="#09090b" stroke-width="3"/>
      <rect x="48" y="48" width="${W - 112}" height="96" rx="14" fill="#2563eb" stroke="#09090b" stroke-width="2.5"/>
      <text x="68" y="84" fill="#fef08a" font-family="ui-monospace,monospace" font-size="13" font-weight="800">DEVDAY WRAPPED · ${escXml(archetypes.toUpperCase())}</text>
      <text x="68" y="128" fill="#ffffff" font-family="system-ui,sans-serif" font-size="44" font-weight="900">${w.year}</text>
      <rect x="48" y="164" width="${W - 112}" height="122" rx="14" fill="#fde047" stroke="#09090b" stroke-width="2.5"/>
      <text x="68" y="194" fill="#09090b" font-family="ui-monospace,monospace" font-size="12" font-weight="700">TOTAL TOKENS SHIPPED</text>
      <text x="68" y="250" fill="#09090b" font-family="ui-monospace,monospace" font-size="52" font-weight="900">${escXml(totalStr)}</text>
      <text x="68" y="274" fill="#09090b" font-family="ui-monospace,monospace" font-size="13">${w.sessions} sess · ${(w.cache_hit_ratio * 100).toFixed(1)}% cache · ${escXml(cost.primary)}</text>
      <rect x="48" y="304" width="${Math.floor((W - 126) / 2)}" height="88" rx="14" fill="#fb7185" stroke="#09090b" stroke-width="2.5"/>
      <text x="64" y="334" fill="#09090b" font-family="ui-monospace,monospace" font-size="11" font-weight="700">ACTIVE / STREAK</text>
      <text x="64" y="370" fill="#09090b" font-family="ui-monospace,monospace" font-size="24" font-weight="900">${w.active_days}d / ${w.longest_streak}d</text>
      <rect x="${Math.floor(W / 2) + 2}" y="304" width="${Math.floor((W - 126) / 2)}" height="88" rx="14" fill="#93c5fd" stroke="#09090b" stroke-width="2.5"/>
      <text x="${Math.floor(W / 2) + 18}" y="334" fill="#09090b" font-family="ui-monospace,monospace" font-size="11" font-weight="700">TOP HARNESS</text>
      <text x="${Math.floor(W / 2) + 18}" y="370" fill="#09090b" font-family="ui-monospace,monospace" font-size="22" font-weight="900">${escXml(w.favorite_harness ?? '-')}</text>
      ${svgSparkline(monthly12, 48, H - 170, W - 112, 72, '#2563eb', '#e2e8f0')}
      <text x="48" y="${H - 64}" fill="#09090b" font-family="ui-monospace,monospace" font-size="12" font-weight="700">${escXml(w.top_model ?? '-')} · ${escXml(topTool)}</text>
    </svg>`;
  }

  const palette: Record<
    Exclude<WrappedThemeId, 'receipt' | 'pop'>,
    { bg: string; card: string; border: string; ink: string; muted: string; accent: string; subBar: string }
  > = {
    boarding: { bg: '#eff6ff', card: '#ffffff', border: '#bfdbfe', ink: '#09090b', muted: '#475569', accent: '#2563eb', subBar: '#dbeafe' },
    collector: { bg: '#0b1120', card: '#111827', border: '#38bdf8', ink: '#f8fafc', muted: '#94a3b8', accent: '#38bdf8', subBar: '#1e293b' },
    terminal: { bg: '#090d16', card: '#0f172a', border: '#1e293b', ink: '#e2e8f0', muted: '#94a3b8', accent: '#22c55e', subBar: '#1e293b' },
    obsidian: { bg: '#09090b', card: '#111318', border: '#27272a', ink: '#f8fafc', muted: '#94a3b8', accent: '#3b82f6', subBar: '#27272a' },
    swiss: { bg: '#1d4ed8', card: '#1d4ed8', border: '#60a5fa', ink: '#ffffff', muted: '#dbeafe', accent: '#ffffff', subBar: '#3b82f6' },
    blueprint: { bg: '#0f2942', card: '#0f2942', border: '#38bdf8', ink: '#e0f2fe', muted: '#7dd3fc', accent: '#38bdf8', subBar: '#1e3a5f' },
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

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="${p.bg}"/>
    <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="20" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="56" y="76" fill="${p.accent}" font-family="ui-monospace,monospace" font-size="13" font-weight="700">${escXml(headerTag)}</text>
    <text x="56" y="136" fill="${p.ink}" font-family="system-ui,sans-serif" font-size="56" font-weight="800">${w.year}</text>
    <text x="${W - 56}" y="128" text-anchor="end" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="13">${escXml(archetypes)}</text>
    <line x1="56" y1="160" x2="${W - 56}" y2="160" stroke="${p.border}"/>
    <text x="56" y="192" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="12">TOTAL TOKENS</text>
    <text x="56" y="244" fill="${p.ink}" font-family="ui-monospace,monospace" font-size="48" font-weight="800">${escXml(totalStr)}</text>
    <text x="56" y="272" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="13">${w.sessions} sessions · ${w.events} events · ${(w.cache_hit_ratio * 100).toFixed(1)}% cache · ${escXml(cost.primary)}</text>
    ${svgSparkline(monthly12, 56, 294, W - 112, 64, p.accent, p.subBar)}
    <text x="56" y="396" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">ACTIVE DAYS</text>
    <text x="56" y="424" fill="${p.ink}" font-family="ui-monospace,monospace" font-size="24" font-weight="700">${w.active_days}</text>
    <text x="${Math.round(W / 2)}" y="396" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">LONGEST STREAK</text>
    <text x="${Math.round(W / 2)}" y="424" fill="${p.ink}" font-family="ui-monospace,monospace" font-size="24" font-weight="700">${w.longest_streak} days</text>
    <text x="56" y="468" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">TOP HARNESS</text>
    <text x="56" y="494" fill="${p.accent}" font-family="ui-monospace,monospace" font-size="20" font-weight="700">${escXml(w.favorite_harness ?? '-')}</text>
    <text x="${Math.round(W / 2)}" y="468" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">PEAK HOUR</text>
    <text x="${Math.round(W / 2)}" y="494" fill="${p.ink}" font-family="ui-monospace,monospace" font-size="20" font-weight="700">${peak}</text>
    ${theme === 'boarding' ? svgBarcode(56, H - 118, W - 112, 36, '#09090b') : ''}
    <text x="56" y="${H - 52}" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">${escXml(w.top_model ?? '-')} · ${escXml(topTool)}</text>
    <text x="${W - 56}" y="${H - 52}" text-anchor="end" fill="${p.muted}" font-family="ui-monospace,monospace" font-size="11">devday · ${escXml(w.timezone)}</text>
  </svg>`;
}
