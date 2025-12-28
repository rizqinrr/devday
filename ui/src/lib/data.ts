import type { DashboardPayload } from '../types/devday';

export async function loadDashboardPayload(): Promise<DashboardPayload> {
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
