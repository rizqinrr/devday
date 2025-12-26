import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY_BYTES = 512 * 1024;
const ALLOWED_TOP_KEYS = new Set([
  'schema_version',
  'generated_at',
  'handle',
  'display_name',
  'daily',
]);
const ALLOWED_DAILY_KEYS = new Set(['date', 'by_harness', 'by_model', 'by_app']);
const ALLOWED_HARNESS_KEYS = new Set(['harness', 'tokens', 'native_credits', 'estimated_usd']);
const ALLOWED_MODEL_KEYS = new Set(['model', 'tokens']);
const ALLOWED_APP_KEYS = new Set(['app', 'minutes']);
const HANDLE_RE = /^[a-z0-9_-]{3,24}$/;

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function escXml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);
}

function fmtTokens(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function fmtMinutes(m) {
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${String(rem).padStart(2, '0')}m` : `${rem}m`;
}

function assertOnlyKeys(obj, allowed, label) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error(`${label} must be an object`);
  }
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      throw new Error(`Rejected unknown ${label} field: ${key}`);
    }
  }
}

export function validatePublicPayload(payload) {
  assertOnlyKeys(payload, ALLOWED_TOP_KEYS, 'payload');
  if (payload.schema_version !== 1) {
    throw new Error('Unsupported schema_version (expected 1)');
  }
  if (typeof payload.handle !== 'string' || !HANDLE_RE.test(payload.handle)) {
    throw new Error('Invalid or missing handle');
  }
  if (!Array.isArray(payload.daily)) {
    throw new Error('daily must be an array');
  }
  for (const d of payload.daily) {
    assertOnlyKeys(d, ALLOWED_DAILY_KEYS, 'daily');
    if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) {
      throw new Error('Invalid daily date');
    }
    for (const h of d.by_harness || []) {
      assertOnlyKeys(h, ALLOWED_HARNESS_KEYS, 'by_harness');
    }
    for (const m of d.by_model || []) {
      assertOnlyKeys(m, ALLOWED_MODEL_KEYS, 'by_model');
    }
    for (const a of d.by_app || []) {
      assertOnlyKeys(a, ALLOWED_APP_KEYS, 'by_app');
    }
  }
}

export function summarizeProfile(profile, yearFilter = null) {
  let tokens = 0;
  let estUsd = 0;
  let credits = 0;
  let minutes = 0;
  const hMap = new Map();
  const mMap = new Map();
  const aMap = new Map();
  const days = [];

  for (const d of profile.daily || []) {
    if (yearFilter && !d.date.startsWith(`${yearFilter}-`)) continue;
    days.push(d);
    for (const h of d.by_harness || []) {
      tokens += Number(h.tokens || 0);
      estUsd += Number(h.estimated_usd || 0);
      credits += Number(h.native_credits || 0);
      hMap.set(h.harness, (hMap.get(h.harness) || 0) + Number(h.tokens || 0));
    }
    for (const m of d.by_model || []) {
      mMap.set(m.model, (mMap.get(m.model) || 0) + Number(m.tokens || 0));
    }
    for (const a of d.by_app || []) {
      minutes += Number(a.minutes || 0);
      aMap.set(a.app, (aMap.get(a.app) || 0) + Number(a.minutes || 0));
    }
  }

  return {
    handle: profile.handle,
    display_name: profile.display_name || null,
    active_days: days.length,
    tokens,
    estimated_usd: estUsd,
    native_credits: credits,
    minutes,
    by_harness: [...hMap.entries()].sort((a, b) => b[1] - a[1]),
    by_model: [...mMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
    by_app: [...aMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
  };
}

export function renderBadgeSvg(handle, summary, theme = 'dark') {
  const bg = theme === 'light' ? '#f4f4f5' : '#18181b';
  const fg = theme === 'light' ? '#111111' : '#f4f4f5';
  const accent = theme === 'light' ? '#1d4ed8' : '#60a5fa';
  const right = `${fmtTokens(summary.tokens)} tokens · ${fmtMinutes(summary.minutes)}`;
  const left = `devday · @${handle}`;
  const width = Math.max(240, (left.length + right.length) * 7.4 + 44);
  const split = Math.round(left.length * 7.2 + 20);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width)}" height="24" role="img" aria-label="${escXml(left)} ${escXml(right)}">
  <rect width="${Math.round(width)}" height="24" rx="3" fill="${bg}"/>
  <rect width="${split}" height="24" rx="3" fill="${accent}"/>
  <text x="10" y="16" fill="#ffffff" font-family="ui-monospace,monospace" font-size="11" font-weight="600">${escXml(left)}</text>
  <text x="${split + 10}" y="16" fill="${fg}" font-family="ui-monospace,monospace" font-size="11">${escXml(right)}</text>
</svg>`;
}

function renderProfileHtml(summary, title) {
  const hRows = summary.by_harness
    .map(([k, v]) => `<tr><td>${escXml(k)}</td><td class="num">${escXml(fmtTokens(v))}</td></tr>`)
    .join('');
  const aRows = summary.by_app
    .map(([k, v]) => `<tr><td>${escXml(k)}</td><td class="num">${escXml(fmtMinutes(v))}</td></tr>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escXml(title)}</title>
  <style>
    :root { color-scheme: light dark; --bg:#fafafa; --card:#fff; --ink:#111; --muted:#595959; --b:#e0e0e0; --a:#1d4ed8; }
    @media (prefers-color-scheme: dark) { :root { --bg:#0f0f10; --card:#161618; --ink:#f2f2f2; --muted:#9a9aa2; --b:#27272a; --a:#60a5fa; } }
    * { box-sizing: border-box; }
    body { margin:0; font-family: system-ui,-apple-system,sans-serif; background:var(--bg); color:var(--ink); padding:28px 20px; }
    .wrap { max-width:760px; margin:0 auto; }
    .eyebrow { font: 600 12px ui-monospace,monospace; color:var(--a); text-transform:uppercase; }
    h1 { margin:6px 0 18px; font-size:24px; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; }
    .card { background:var(--card); border:1px solid var(--b); padding:14px 16px; margin-top:14px; }
    .lbl { font-size:11px; text-transform:uppercase; letter-spacing:.06em; color:var(--muted); }
    .val { margin-top:4px; font:600 20px ui-monospace,monospace; font-variant-numeric:tabular-nums; }
    table { width:100%; border-collapse:collapse; margin-top:8px; font-size:13px; }
    th,td { padding:7px 4px; border-bottom:1px solid var(--b); text-align:left; }
    .num { text-align:right; font-family:ui-monospace,monospace; font-variant-numeric:tabular-nums; }
    tr:last-child td { border-bottom:0; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="eyebrow">devday · zero-pii public profile</div>
    <h1>${escXml(summary.display_name || `@${summary.handle}`)}</h1>
    <div class="kpis">
      <div class="card"><div class="lbl">Tokens</div><div class="val">${escXml(fmtTokens(summary.tokens))}</div></div>
      <div class="card"><div class="lbl">Est. USD</div><div class="val">$${summary.estimated_usd.toFixed(2)}</div></div>
      <div class="card"><div class="lbl">Active Days</div><div class="val">${summary.active_days}</div></div>
      <div class="card"><div class="lbl">Focused</div><div class="val">${escXml(fmtMinutes(summary.minutes))}</div></div>
    </div>
    <div class="card"><div class="lbl">By Harness</div><table><tbody>${hRows || '<tr><td>No data</td></tr>'}</tbody></table></div>
    <div class="card"><div class="lbl">By App</div><table><tbody>${aRows || '<tr><td>No data</td></tr>'}</tbody></table></div>
  </div>
</body>
</html>`;
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

export function createDevdayServer(store = new Map()) {
  const indexHtmlPath = path.join(__dirname, 'index.html');

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname === '/') {
      const html = fs.readFileSync(indexHtmlPath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/v1/sync') {
      const auth = req.headers.authorization || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      if (token.length < 16) {
        sendJson(res, 401, { error: 'Missing or invalid sync key' });
        return;
      }
      let payload;
      try {
        payload = await readJsonBody(req);
        validatePublicPayload(payload);
      } catch (err) {
        sendJson(res, 400, { error: err.message });
        return;
      }

      const keyHash = sha256Hex(token);
      const existing = store.get(payload.handle);
      if (existing && existing.keyHash !== keyHash) {
        sendJson(res, 401, { error: 'Handle already claimed with a different sync key' });
        return;
      }

      store.set(payload.handle, { keyHash, profile: payload });
      sendJson(res, 200, {
        ok: true,
        handle: payload.handle,
        profile_url: `/@${payload.handle}`,
      });
      return;
    }

    const apiMatch = pathname.match(/^\/api\/v1\/profile\/([a-z0-9_-]{3,24})$/);
    if (req.method === 'GET' && apiMatch) {
      const entry = store.get(apiMatch[1]);
      if (!entry) {
        sendJson(res, 404, { error: 'Profile not found' });
        return;
      }
      sendJson(res, 200, {
        summary: summarizeProfile(entry.profile),
        daily: entry.profile.daily,
      });
      return;
    }

    const badgeMatch = pathname.match(/^\/badge\/([a-z0-9_-]{3,24})\.svg$/);
    if (req.method === 'GET' && badgeMatch) {
      const entry = store.get(badgeMatch[1]);
      if (!entry) {
        res.writeHead(404);
        res.end();
        return;
      }
      const theme = url.searchParams.get('theme') === 'light' ? 'light' : 'dark';
      const svg = renderBadgeSvg(badgeMatch[1], summarizeProfile(entry.profile), theme);
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=1800',
      });
      res.end(svg);
      return;
    }

    const wrappedMatch = pathname.match(/^\/@([a-z0-9_-]{3,24})\/wrapped\/(\d{4})$/);
    if (req.method === 'GET' && wrappedMatch) {
      const entry = store.get(wrappedMatch[1]);
      if (!entry) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const summary = summarizeProfile(entry.profile, wrappedMatch[2]);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderProfileHtml(summary, `@${wrappedMatch[1]} · devday wrapped ${wrappedMatch[2]}`));
      return;
    }

    const profileMatch = pathname.match(/^\/@([a-z0-9_-]{3,24})$/);
    if (req.method === 'GET' && profileMatch) {
      const entry = store.get(profileMatch[1]);
      if (!entry) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const summary = summarizeProfile(entry.profile);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderProfileHtml(summary, `@${profileMatch[1]} · devday`));
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8787);
  const server = createDevdayServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`devday web backend listening on http://127.0.0.1:${port}`);
  });
}
