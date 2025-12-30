import { useMemo, useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/primitives';
import { fmtCostBreakdown, fmtTokens, tokenTotal } from '../lib/format';
import { detectProvider } from '../lib/providerIcons';
import {
  buildWrappedSvg,
  computeMonthly12,
  getArchetypes,
  getRarityTier,
  WRAPPED_THEMES,
  type WrappedRatio,
  type WrappedThemeId,
} from '../lib/wrappedExport';
import type { DashboardPayload, ModelSummary, WrappedSummary } from '../types/devday';

const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function ProviderLogo({
  model,
  size = 14,
  overrideColor,
}: {
  model: string;
  size?: number;
  overrideColor?: string;
}) {
  const provider = detectProvider(model);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0"
      style={{ color: overrideColor ?? provider.color }}
      aria-label={provider.label}
      dangerouslySetInnerHTML={{ __html: provider.svgInner }}
    />
  );
}

function TopModelsList({
  models,
  textClass,
  mutedClass,
  tokenClass,
  dividerClass,
  barBgClass,
  barFillColor,
  iconOverride,
  compact = false,
}: {
  models: ModelSummary[];
  textClass: string;
  mutedClass: string;
  tokenClass: string;
  dividerClass: string;
  barBgClass?: string;
  barFillColor?: string;
  iconOverride?: string;
  compact?: boolean;
}) {
  const top5 = models.slice(0, 5);
  const maxVal = Math.max(...top5.map((m) => tokenTotal(m.tokens)), 1);

  if (top5.length === 0) {
    return <div className={`font-mono text-[11px] ${mutedClass}`}>No model usage</div>;
  }

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {top5.map((m, idx) => {
        const val = tokenTotal(m.tokens);
        const pct = Math.max(8, (val / maxVal) * 100);
        return (
          <div
            key={m.model}
            className={`pb-1.5 last:border-0 last:pb-0 ${dividerClass}`}
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[11.5px]">
              <div className={`flex min-w-0 items-center gap-2 ${textClass}`}>
                <span className={`w-3.5 shrink-0 text-[10px] ${mutedClass}`}>{idx + 1}</span>
                <ProviderLogo model={m.model} size={14} overrideColor={iconOverride} />
                <span className="truncate font-semibold">{m.model}</span>
              </div>
              <span className={`shrink-0 font-bold tabular-nums ${tokenClass}`}>
                {fmtTokens(val)}
              </span>
            </div>
            {barBgClass && barFillColor && (
              <div className={`mt-1 h-1 w-full overflow-hidden rounded-full ${barBgClass}`}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: barFillColor }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function MiniMonthlyBars({
  monthly,
  barColor,
  emptyColor,
  labelColor,
}: {
  monthly: number[];
  barColor: string;
  emptyColor: string;
  labelColor: string;
}) {
  const max = Math.max(...monthly, 1);
  return (
    <div className="grid grid-cols-12 items-end gap-1">
      {monthly.map((v, idx) => {
        const h = v > 0 ? Math.max(7, Math.round((v / max) * 38)) : 4;
        return (
          <div key={idx} className="flex flex-col items-center gap-1">
            <div className="flex h-[40px] w-full items-end">
              <div
                className="w-full rounded-t-xs"
                style={{ height: `${h}px`, backgroundColor: v > 0 ? barColor : emptyColor }}
              />
            </div>
            <span className="font-mono text-[10px]" style={{ color: labelColor }}>
              {MONTH_INITIALS[idx]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function BarcodeStrip({ color = '#09090b' }: { color?: string }) {
  const widths = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 1, 2, 1, 3, 2, 1, 2, 3, 1, 2, 4, 1, 2];
  return (
    <div className="flex h-8 w-full items-stretch justify-between gap-[2px] overflow-hidden">
      {widths.map((w, i) => (
        <span
          key={i}
          style={{
            flexGrow: w,
            backgroundColor: i % 2 === 0 ? color : 'transparent',
          }}
        />
      ))}
    </div>
  );
}

function WrappedCardContent({
  theme,
  w,
  ratio,
  monthly12,
}: {
  theme: WrappedThemeId;
  w: WrappedSummary;
  ratio: WrappedRatio;
  monthly12: number[];
}) {
  const total = tokenTotal(w.tokens);
  const totalStr = fmtTokens(total);
  const cost = fmtCostBreakdown(w.costs);
  const archetypes = getArchetypes(w);
  const rarity = getRarityTier(total);
  const peak = w.peak_hour != null ? `${String(w.peak_hour).padStart(2, '0')}:00` : '-';
  const isWide = ratio === 'wide';

  const sizeClass =
    ratio === 'mobile'
      ? 'w-[390px] min-h-[710px]'
      : ratio === 'square'
        ? 'w-[580px] min-h-[580px]'
        : 'w-full max-w-[840px] min-h-[470px]';

  // 1. POP COLLAGE (Neo-Brutalist Vibrant)
  if (theme === 'pop') {
    return (
      <article
        className={`flex flex-col justify-between rounded-2xl border-[3px] border-[#09090b] bg-[#fef08a] p-5 text-[#09090b] shadow-[6px_6px_0_#09090b] ${sizeClass}`}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between rounded-xl border-2 border-[#09090b] bg-[#2563eb] p-3.5 text-white shadow-[3px_3px_0_#09090b]">
            <div>
              <div className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#fef08a] uppercase">
                // devday wrapped
              </div>
              <div className="mt-0.5 text-[40px] leading-none font-black tracking-[-0.04em]">
                {w.year}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {archetypes.map((b, i) => (
                <span
                  key={b}
                  className={`rounded-full border-2 border-[#09090b] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#09090b] ${
                    i === 0 ? '-rotate-2 bg-[#fde047]' : 'rotate-2 bg-[#fb7185]'
                  }`}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>

          <div className={isWide ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
            <div className="space-y-2.5">
              <div className="rounded-xl border-2 border-[#09090b] bg-white p-3.5 shadow-[3px_3px_0_#09090b]">
                <div className="font-mono text-[11px] font-bold tracking-[0.06em] text-[#475569] uppercase">
                  Total Tokens Shipped
                </div>
                <div className="mt-0.5 font-mono text-[38px] leading-none font-black tracking-[-0.03em] tabular-nums">
                  {totalStr}
                </div>
                <div className="mt-1 font-mono text-[11px] font-medium text-[#334155]">
                  {w.sessions.toLocaleString()} sess · {(w.cache_hit_ratio * 100).toFixed(1)}% cache ·{' '}
                  {cost.primary}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border-2 border-[#09090b] bg-[#fb7185] p-2.5 shadow-[3px_3px_0_#09090b]">
                  <div className="font-mono text-[10px] font-bold uppercase">Active / Streak</div>
                  <div className="mt-0.5 font-mono text-[18px] font-black">
                    {w.active_days}d / {w.longest_streak}d
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#09090b] bg-[#93c5fd] p-2.5 shadow-[3px_3px_0_#09090b]">
                  <div className="font-mono text-[10px] font-bold uppercase">Harness · Peak</div>
                  <div className="mt-0.5 truncate font-mono text-[15px] font-black">
                    {w.favorite_harness ?? '-'} · {peak}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border-2 border-[#09090b] bg-white p-3 shadow-[3px_3px_0_#09090b]">
                <div className="mb-1.5 font-mono text-[10px] font-bold text-[#475569] uppercase">
                  12-Month Pulse
                </div>
                <MiniMonthlyBars
                  monthly={monthly12}
                  barColor="#2563eb"
                  emptyColor="#e2e8f0"
                  labelColor="#09090b"
                />
              </div>
            </div>

            <div className="rounded-xl border-2 border-[#09090b] bg-white p-3.5 shadow-[3px_3px_0_#09090b]">
              <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] font-bold uppercase">
                <span>Top 5 Models</span>
                <span className="text-[#2563eb]">Tokens</span>
              </div>
              <TopModelsList
                models={w.by_model}
                textClass="text-[#09090b]"
                mutedClass="text-[#64748b]"
                tokenClass="text-[#2563eb]"
                dividerClass="border-b border-[#e2e8f0]"
                barBgClass="bg-[#f1f5f9]"
                barFillColor="#2563eb"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between font-mono text-[11px] font-bold">
          <span>devday · zero-pii</span>
          <span>{w.timezone}</span>
        </div>
      </article>
    );
  }

  // 2. DEV RECEIPT (Thermal Paper Print)
  if (theme === 'receipt') {
    return (
      <article
        className={`flex flex-col justify-between rounded-xl border border-[#cbd5e1] bg-[#ffffff] p-6 font-mono text-[#09090b] shadow-[0_12px_32px_rgba(15,23,42,0.10)] ${sizeClass}`}
      >
        <div>
          <div className="text-center">
            <div className="text-[20px] font-black tracking-[0.06em]">DEVDAY STORE</div>
            <div className="mt-0.5 text-[11px] text-[#64748b]">
              ORDER #{w.year}-WRAPPED · {w.timezone} · ZERO-PII
            </div>
          </div>

          <div className="my-3.5 border-t border-dashed border-[#94a3b8]" />

          <div className={isWide ? 'grid grid-cols-2 gap-6' : 'space-y-3.5'}>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] font-bold text-[#475569]">TOTAL TOKENS</span>
                <span className="text-[30px] font-black tracking-[-0.03em] text-[#2563eb] tabular-nums">
                  {totalStr}
                </span>
              </div>
              <div className="mt-2 space-y-1 text-[11.5px]">
                <div className="flex justify-between">
                  <span className="text-[#475569]">EST. API VALUE</span>
                  <span className="font-bold">{cost.primary}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">SESSIONS / EVENTS</span>
                  <span className="font-semibold tabular-nums">
                    {w.sessions} / {w.events.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">ACTIVE / STREAK</span>
                  <span className="font-semibold tabular-nums">
                    {w.active_days}d / {w.longest_streak}d
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">CACHE HIT / PEAK</span>
                  <span className="font-semibold tabular-nums">
                    {(w.cache_hit_ratio * 100).toFixed(1)}% / {peak}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#475569]">TOP HARNESS</span>
                  <span className="font-semibold">{w.favorite_harness ?? '-'}</span>
                </div>
              </div>
            </div>

            <div className={isWide ? 'border-l border-dashed border-[#94a3b8] pl-5' : 'border-t border-dashed border-[#94a3b8] pt-3.5'}>
              <div className="mb-2 flex justify-between text-[11px] font-bold text-[#64748b]">
                <span>TOP 5 MODELS (ITEMIZED)</span>
                <span>TOKENS</span>
              </div>
              <TopModelsList
                models={w.by_model}
                textClass="text-[#09090b]"
                mutedClass="text-[#64748b]"
                tokenClass="text-[#09090b]"
                dividerClass="border-b border-dotted border-[#cbd5e1]"
                compact
              />
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <div className="border-t-2 border-dashed border-[#09090b] pt-3.5">
            <BarcodeStrip color="#09090b" />
          </div>
          <div className="text-center text-[11px] tracking-[0.12em] text-[#64748b]">
            *** THANK YOU FOR SHIPPING ***
          </div>
        </div>
      </article>
    );
  }

  // 3. BOARDING PASS (Airline Ticket with Tear Line)
  if (theme === 'boarding') {
    return (
      <article
        className={`flex flex-col justify-between overflow-hidden rounded-2xl border border-[#bfdbfe] bg-white text-[#09090b] shadow-[0_14px_34px_rgba(37,99,235,0.12)] ${sizeClass}`}
      >
        <div className="bg-[#2563eb] px-6 py-4 text-white">
          <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.1em] text-[#dbeafe] uppercase">
            <span>// devday air · boarding pass</span>
            <span>class: {archetypes[0] ?? 'builder'}</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <div className="font-mono text-[10px] text-[#bfdbfe]">DEPART</div>
              <div className="font-mono text-[24px] font-extrabold">{w.year}-01</div>
            </div>
            <div className="font-mono text-[16px] text-[#93c5fd]">✈ ———</div>
            <div className="text-right">
              <div className="font-mono text-[10px] text-[#bfdbfe]">ARRIVE</div>
              <div className="font-mono text-[24px] font-extrabold">{w.year}-12</div>
            </div>
          </div>
        </div>

        <div className={`flex-1 px-6 py-4 ${isWide ? 'grid grid-cols-2 gap-6' : 'space-y-4'}`}>
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[11px] font-semibold tracking-[0.06em] text-[#64748b] uppercase">
                  Total Distance (Tokens)
                </div>
                <div className="mt-0.5 font-mono text-[34px] leading-none font-extrabold text-[#1d4ed8] tabular-nums">
                  {totalStr}
                </div>
              </div>
              <div className="text-right font-mono text-[11px] text-[#475569]">
                <div>{w.sessions} sess</div>
                <div>{cost.primary}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#f8fafc] p-2.5">
                <div className="text-[10px] text-[#64748b]">GATE (HARNESS)</div>
                <div className="truncate font-mono text-[13px] font-bold">
                  {w.favorite_harness ?? '-'}
                </div>
              </div>
              <div className="rounded-xl bg-[#f8fafc] p-2.5">
                <div className="text-[10px] text-[#64748b]">ACTIVE / STREAK</div>
                <div className="font-mono text-[13px] font-bold">
                  {w.active_days}d / {w.longest_streak}d
                </div>
              </div>
            </div>

            <MiniMonthlyBars
              monthly={monthly12}
              barColor="#2563eb"
              emptyColor="#e2e8f0"
              labelColor="#64748b"
            />
          </div>

          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
            <div className="mb-2 flex justify-between font-mono text-[10.5px] font-bold text-[#64748b] uppercase">
              <span>Manifest · Top 5 Models</span>
              <span>Tokens</span>
            </div>
            <TopModelsList
              models={w.by_model}
              textClass="text-[#09090b]"
              mutedClass="text-[#64748b]"
              tokenClass="text-[#1d4ed8]"
              dividerClass="border-b border-[#e2e8f0]"
              compact
            />
          </div>
        </div>

        <div className="relative border-t-2 border-dashed border-[#cbd5e1] bg-[#f8fafc] px-6 py-3.5">
          <span className="absolute -top-3 -left-3 h-6 w-6 rounded-full border border-[#bfdbfe] bg-[var(--bg)]" />
          <span className="absolute -top-3 -right-3 h-6 w-6 rounded-full border border-[#bfdbfe] bg-[var(--bg)]" />
          <BarcodeStrip color="#0f172a" />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#64748b]">
            <span>peak {peak} · cache {(w.cache_hit_ratio * 100).toFixed(1)}%</span>
            <span>{w.timezone}</span>
          </div>
        </div>
      </article>
    );
  }

  // 4. COLLECTOR / STAT CARD (TCG / RPG Vibe)
  if (theme === 'collector') {
    const cachePct = Math.round(w.cache_hit_ratio * 100);
    const activePct = Math.min(100, Math.round((w.active_days / 365) * 100));
    return (
      <article
        className={`flex flex-col justify-between rounded-2xl border-2 border-[#38bdf8] bg-[#0b1120] p-5 text-[#f8fafc] shadow-[0_16px_40px_rgba(2,132,199,0.28)] ${sizeClass}`}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#1e3a5f] bg-[#111c33] px-3.5 py-2">
            <span className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#38bdf8]">
              {rarity}
            </span>
            <span className="font-mono text-[12px] font-bold text-[#f8fafc]">#{w.year}</span>
          </div>

          <div className={isWide ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
            <div className="space-y-3">
              <div className="rounded-xl border border-[#1e3a5f] bg-[#0f172a] p-3.5">
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="text-[11px] tracking-[0.06em] text-[#94a3b8] uppercase">
                      Power Output
                    </div>
                    <div className="font-mono text-[34px] leading-tight font-black text-[#38bdf8] tabular-nums">
                      {totalStr}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-[#94a3b8]">
                    <div className="font-semibold text-[#f8fafc]">{w.favorite_harness ?? '-'}</div>
                    <div>{cost.primary}</div>
                  </div>
                </div>
                <div className="mt-2.5">
                  <MiniMonthlyBars
                    monthly={monthly12}
                    barColor="#38bdf8"
                    emptyColor="#1e293b"
                    labelColor="#94a3b8"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[#1e293b] bg-[#111827] p-3 font-mono text-[11px]">
                {[
                  { lbl: 'CACHE EFFICIENCY', val: `${cachePct}%`, pct: cachePct },
                  { lbl: 'CONSISTENCY', val: `${w.active_days}d · ${w.longest_streak}d streak`, pct: activePct },
                ].map((s) => (
                  <div key={s.lbl}>
                    <div className="mb-1 flex justify-between text-[#cbd5e1]">
                      <span>{s.lbl}</span>
                      <span className="font-bold text-[#38bdf8]">{s.val}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1e293b]">
                      <div className="h-full rounded-full bg-[#38bdf8]" style={{ width: `${s.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#1e3a5f] bg-[#111827] p-3.5">
              <div className="mb-2.5 flex justify-between font-mono text-[11px] font-bold text-[#7dd3fc] uppercase">
                <span>Loadout · Top 5 Models</span>
                <span>Power</span>
              </div>
              <TopModelsList
                models={w.by_model}
                textClass="text-[#f8fafc]"
                mutedClass="text-[#94a3b8]"
                tokenClass="text-[#38bdf8]"
                dividerClass="border-b border-[#1e293b]"
                barBgClass="bg-[#1e293b]"
                barFillColor="#38bdf8"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex justify-between border-t border-[#1e293b] pt-2.5 font-mono text-[11px] text-[#94a3b8]">
          <span>{archetypes.join(' · ') || 'Builder'} · peak {peak}</span>
          <span>devday · zero-pii</span>
        </div>
      </article>
    );
  }

  // 5. TERMINAL / NEOFETCH
  if (theme === 'terminal') {
    return (
      <article
        className={`flex flex-col justify-between overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0b0f17] font-mono text-[#e2e8f0] shadow-[0_16px_40px_rgba(0,0,0,0.35)] ${sizeClass}`}
      >
        <div className="flex items-center justify-between border-b border-[#1e293b] bg-[#111827] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" />
          </div>
          <span className="text-[11px] text-[#94a3b8]">devday — zsh</span>
          <span className="text-[11px] text-[#64748b]">{w.year}</span>
        </div>

        <div className="flex-1 space-y-3 p-5 text-[12px]">
          <div className="text-[#22c55e]">
            $ <span className="text-[#f8fafc]">devday wrapped {w.year} --top-models 5</span>
          </div>

          <div className={isWide ? 'grid grid-cols-2 gap-4' : 'space-y-3'}>
            <div className="space-y-3">
              <div className="rounded-xl border border-[#1e293b] bg-[#0f172a] p-3.5">
                <div className="text-[11px] text-[#38bdf8]">// total_tokens</div>
                <div className="mt-0.5 text-[34px] leading-none font-bold text-[#f8fafc] tabular-nums">
                  {totalStr}
                </div>
                <div className="mt-2.5">
                  <MiniMonthlyBars
                    monthly={monthly12}
                    barColor="#22c55e"
                    emptyColor="#1e293b"
                    labelColor="#64748b"
                  />
                </div>
              </div>

              <div className="space-y-1 text-[11.5px]">
                {[
                  ['sessions', `${w.sessions.toLocaleString()} (${(w.cache_hit_ratio * 100).toFixed(1)}% cache)`],
                  ['est_value', cost.primary],
                  ['active', `${w.active_days}d · streak ${w.longest_streak}d · peak ${peak}`],
                  ['harness', w.favorite_harness ?? '-'],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <span className="w-20 shrink-0 text-[#38bdf8]">{k}</span>
                    <span className="text-[#64748b]">:</span>
                    <span className="truncate text-[#f8fafc]">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#1e293b] bg-[#0f172a] p-3.5">
              <div className="mb-2 text-[11px] text-[#22c55e]">// top_5_models</div>
              <TopModelsList
                models={w.by_model}
                textClass="text-[#f8fafc]"
                mutedClass="text-[#64748b]"
                tokenClass="text-[#22c55e]"
                dividerClass="border-b border-[#1e293b]"
                compact
              />
            </div>
          </div>
        </div>

        <div className="flex justify-between border-t border-[#1e293b] px-5 py-2.5 text-[11px] text-[#64748b]">
          <span>devday · local-only · zero-pii</span>
          <span>{w.timezone}</span>
        </div>
      </article>
    );
  }

  // 6. SWISS POSTER (Cobalt Blue Bold Graphic)
  if (theme === 'swiss') {
    return (
      <article
        className={`flex flex-col justify-between rounded-2xl bg-[#1d4ed8] p-6 text-white shadow-[0_18px_40px_rgba(29,78,216,0.32)] ${sizeClass}`}
      >
        <div>
          <div className="flex items-center justify-between border-b border-white/30 pb-2.5 font-mono text-[11px] tracking-[0.1em] uppercase">
            <span>// devday</span>
            <span>{archetypes.join(' / ') || 'YEAR IN REVIEW'}</span>
          </div>

          <div className={`mt-4 ${isWide ? 'grid grid-cols-2 gap-6' : 'space-y-4'}`}>
            <div>
              <div className="flex items-end justify-between gap-2">
                <div className="text-[64px] leading-[0.88] font-black tracking-[-0.05em]">
                  {w.year}
                </div>
                <div className="text-right font-mono text-[11px] text-[#dbeafe]">
                  <div>{w.active_days} ACTIVE DAYS</div>
                  <div>{w.longest_streak}D STREAK · {peak}</div>
                </div>
              </div>

              <div className="mt-4 border-y border-white/30 py-3">
                <div className="font-mono text-[11px] tracking-[0.08em] text-[#bfdbfe] uppercase">
                  Total Tokens
                </div>
                <div className="mt-0.5 font-mono text-[40px] leading-none font-black tabular-nums">
                  {totalStr}
                </div>
                <div className="mt-1.5 font-mono text-[11.5px] text-[#dbeafe]">
                  {w.sessions.toLocaleString()} sess · {(w.cache_hit_ratio * 100).toFixed(1)}% cache ·{' '}
                  {cost.primary}
                </div>
              </div>

              <div className="mt-3">
                <MiniMonthlyBars
                  monthly={monthly12}
                  barColor="#ffffff"
                  emptyColor="rgba(255,255,255,0.22)"
                  labelColor="#dbeafe"
                />
              </div>
            </div>

            <div className={isWide ? 'border-l border-white/25 pl-5' : 'border-t border-white/25 pt-3.5'}>
              <div className="mb-2.5 flex justify-between font-mono text-[11px] font-bold text-[#bfdbfe] uppercase">
                <span>Top 5 Models</span>
                <span>Tokens</span>
              </div>
              <TopModelsList
                models={w.by_model}
                textClass="text-white"
                mutedClass="text-[#bfdbfe]"
                tokenClass="text-white"
                dividerClass="border-b border-white/20"
                iconOverride="#ffffff"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-between border-t border-white/30 pt-2.5 font-mono text-[11px] text-[#dbeafe]">
          <span>LOCAL-ONLY · ZERO-PII</span>
          <span>{w.timezone}</span>
        </div>
      </article>
    );
  }

  // 7. BLUEPRINT SPEC (Engineering Sheet)
  if (theme === 'blueprint') {
    return (
      <article
        className={`relative flex flex-col justify-between rounded-2xl border-2 border-[#38bdf8]/60 bg-[#0f2942] p-5 font-mono text-[#e0f2fe] shadow-[0_16px_40px_rgba(15,41,66,0.38)] ${sizeClass}`}
        style={{
          backgroundImage:
            'linear-gradient(rgba(56,189,248,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.09) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div>
          <div className="flex items-center justify-between border-b border-[#38bdf8]/40 pb-2 text-[11px] text-[#7dd3fc]">
            <span>SPEC SHEET // DEVDAY-{w.year}</span>
            <span>SCALE 1:1</span>
          </div>

          <div className={`mt-4 ${isWide ? 'grid grid-cols-2 gap-4' : 'space-y-3.5'}`}>
            <div className="space-y-3">
              <div>
                <div className="text-[11px] text-[#7dd3fc]">PRIMARY METRIC [TOKENS]</div>
                <div className="mt-0.5 text-[40px] leading-none font-bold text-white tabular-nums">
                  {totalStr}
                </div>
                <div className="mt-1 text-[11px] text-[#bae6fd]">
                  SESS={w.sessions} · CACHE={(w.cache_hit_ratio * 100).toFixed(1)}% · VAL=
                  {cost.primary}
                </div>
              </div>

              <div className="border border-[#38bdf8]/40 bg-[#0c2238]/70 p-3">
                <div className="mb-1.5 text-[10px] text-[#7dd3fc]">FIG 1. MONTHLY DISTRIBUTION</div>
                <MiniMonthlyBars
                  monthly={monthly12}
                  barColor="#38bdf8"
                  emptyColor="rgba(56,189,248,0.2)"
                  labelColor="#7dd3fc"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="border border-[#38bdf8]/35 p-2">
                  <div className="text-[10px] text-[#7dd3fc]">ACTIVE / STREAK</div>
                  <div className="font-bold text-white">
                    {w.active_days}d / {w.longest_streak}d
                  </div>
                </div>
                <div className="border border-[#38bdf8]/35 p-2">
                  <div className="text-[10px] text-[#7dd3fc]">HARNESS · PEAK</div>
                  <div className="truncate font-bold text-white">
                    {w.favorite_harness ?? '-'} · {peak}
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-[#38bdf8]/40 bg-[#0c2238]/70 p-3">
              <div className="mb-2 text-[10px] text-[#7dd3fc]">FIG 2. TOP 5 MODELS [TOKENS]</div>
              <TopModelsList
                models={w.by_model}
                textClass="text-white"
                mutedClass="text-[#7dd3fc]"
                tokenClass="text-[#38bdf8]"
                dividerClass="border-b border-[#38bdf8]/25"
                iconOverride="#7dd3fc"
                compact
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 border border-[#38bdf8]/50 bg-[#0c2238] text-[10px]">
          <div className="border-r border-[#38bdf8]/40 p-2">
            <div className="text-[#7dd3fc]">PROJECT</div>
            <div className="font-bold text-white">DEVDAY</div>
          </div>
          <div className="border-r border-[#38bdf8]/40 p-2">
            <div className="text-[#7dd3fc]">PRIVACY</div>
            <div className="font-bold text-white">ZERO-PII</div>
          </div>
          <div className="p-2">
            <div className="text-[#7dd3fc]">TZ / REV</div>
            <div className="truncate font-bold text-white">
              {w.timezone} · {w.year}
            </div>
          </div>
        </div>
      </article>
    );
  }

  // 8. OBSIDIAN BENTO (Dark Modern)
  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border border-[#27272a] bg-[#09090b] p-5 text-[#f8fafc] shadow-[0_18px_40px_rgba(0,0,0,0.38)] ${sizeClass}`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#3b82f6] uppercase">
              // devday wrapped
            </div>
            <div className="text-[36px] leading-none font-extrabold tracking-[-0.04em]">
              {w.year}
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-1.5">
            {archetypes.map((b) => (
              <span
                key={b}
                className="rounded-full border border-[#27272a] bg-[#18181b] px-2.5 py-0.5 font-mono text-[11px] text-[#93c5fd]"
              >
                {b}
              </span>
            ))}
          </div>
        </div>

        <div className={isWide ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
          <div className="space-y-2.5">
            <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3.5">
              <div className="text-[11px] font-medium text-[#94a3b8]">Total Tokens</div>
              <div className="mt-0.5 font-mono text-[36px] leading-none font-bold tracking-[-0.03em] tabular-nums">
                {totalStr}
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#94a3b8]">
                {w.sessions.toLocaleString()} sess · {(w.cache_hit_ratio * 100).toFixed(1)}% cache ·{' '}
                {cost.primary}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#27272a] bg-[#111318] p-2.5">
                <div className="text-[10.5px] text-[#94a3b8]">Active / Streak</div>
                <div className="mt-0.5 font-mono text-[16px] font-bold">
                  {w.active_days}d / {w.longest_streak}d
                </div>
              </div>
              <div className="rounded-xl border border-[#27272a] bg-[#111318] p-2.5">
                <div className="text-[10.5px] text-[#94a3b8]">Harness · Peak</div>
                <div className="mt-0.5 truncate font-mono text-[14px] font-bold text-[#60a5fa]">
                  {w.favorite_harness ?? '-'} · {peak}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3">
              <div className="mb-1.5 font-mono text-[10.5px] text-[#94a3b8]">Monthly Rhythm</div>
              <MiniMonthlyBars
                monthly={monthly12}
                barColor="#3b82f6"
                emptyColor="#27272a"
                labelColor="#71717a"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#27272a] bg-[#111318] p-3.5">
            <div className="mb-2.5 flex justify-between font-mono text-[11px] text-[#94a3b8]">
              <span>Top 5 Models</span>
              <span>Tokens</span>
            </div>
            <TopModelsList
              models={w.by_model}
              textClass="text-[#f8fafc]"
              mutedClass="text-[#71717a]"
              tokenClass="text-[#60a5fa]"
              dividerClass="border-b border-[#27272a]"
              barBgClass="bg-[#1c1f26]"
              barFillColor="#3b82f6"
            />
          </div>
        </div>
      </div>

      <div className="mt-3 flex justify-between border-t border-[#27272a] pt-2.5 font-mono text-[11px] text-[#71717a]">
        <span>devday · local-only · zero-pii</span>
        <span>{w.timezone}</span>
      </div>
    </article>
  );
}

export function WrappedView({ payload }: { payload: DashboardPayload }) {
  const years = useMemo(
    () => Object.keys(payload.wrapped_by_year).sort().reverse(),
    [payload.wrapped_by_year],
  );
  const [year, setYear] = useState(years[0] ?? String(payload.current_year));
  const [ratio, setRatio] = useState<WrappedRatio>('mobile');
  const [theme, setTheme] = useState<WrappedThemeId>('pop');

  const w = payload.wrapped_by_year[year];
  const monthly12 = useMemo(() => computeMonthly12(payload.by_year[year]), [payload.by_year, year]);

  if (!w) return null;

  function downloadSvg() {
    const svg = buildWrappedSvg(theme, w, ratio, monthly12);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devday-wrapped-${w.year}-${theme}-${ratio}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadPng() {
    const svg = buildWrappedSvg(theme, w, ratio, monthly12);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0);
      }
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `devday-wrapped-${w.year}-${theme}-${ratio}.png`;
      a.click();
    };
    img.src = url;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" /> Wrapped Studio
            </span>
            <select
              aria-label="Wrapped year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[12px] text-[var(--ink)]"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <Button active={ratio === 'mobile'} onClick={() => setRatio('mobile')}>
              Mobile 9:16
            </Button>
            <Button active={ratio === 'square'} onClick={() => setRatio('square')}>
              Square 1:1
            </Button>
            <Button active={ratio === 'wide'} onClick={() => setRatio('wide')}>
              Desktop 16:9
            </Button>
          </div>
          <div className="flex gap-2">
            <Button onClick={downloadSvg} className="inline-flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> SVG
            </Button>
            <Button active onClick={downloadPng} className="inline-flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> PNG
            </Button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
          {WRAPPED_THEMES.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: t.swatch }}
                />
                <span>{t.name}</span>
                <span className="font-mono text-[11px] text-[var(--muted)]">{t.tag}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center py-2">
        <WrappedCardContent theme={theme} w={w} ratio={ratio} monthly12={monthly12} />
      </div>
    </div>
  );
}
