import type { DashboardPayload } from '../types/devday';

declare global {
  interface Window {
    __DEVDAY_LIVE__?: {
      intervalMs?: number;
    };
  }
}

export function getLiveConfig(): { enabled: boolean; intervalMs: number } {
  const cfg = typeof window !== 'undefined' ? window.__DEVDAY_LIVE__ : undefined;
  if (cfg) {
    return { enabled: true, intervalMs: Math.max(3000, cfg.intervalMs ?? 15000) };
  }
  return { enabled: false, intervalMs: 15000 };
}

export async function loadDashboardPayload(force = false): Promise<DashboardPayload> {
  if (getLiveConfig().enabled) {
    const res = await fetch(force ? '/api/data?force=1' : '/api/data', { cache: 'no-store' });
    if (res.ok) {
      return (await res.json()) as DashboardPayload;
    }
  }

  const el = document.getElementById('devday-data');
  const raw = el?.textContent?.trim() ?? '';

  if (raw && raw !== '__DEVDAY_DATA__' && raw.startsWith('{')) {
    return JSON.parse(raw) as DashboardPayload;
  }

  const res = await fetch('/seed-data.json');
  if (!res.ok) {
    throw new Error(`Failed to load dashboard data (${res.status})`);
  }
  return (await res.json()) as DashboardPayload;
}
