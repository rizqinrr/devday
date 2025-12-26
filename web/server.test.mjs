import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevdayServer } from './server.mjs';

test('sync rejects unknown PII fields and enforces sync key ownership', async () => {
  const server = createDevdayServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const key1 = 'a'.repeat(64);
    const key2 = 'b'.repeat(64);

    // 1. Reject extra non-allowlisted field
    const bad = await fetch(`${base}/api/v1/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key1}`,
      },
      body: JSON.stringify({
        schema_version: 1,
        generated_at: '2027-01-01',
        handle: 'rizqi',
        display_name: 'Rizqi',
        secret_prompt: 'must fail',
        daily: [],
      }),
    });
    assert.equal(bad.status, 400);

    // 2. Valid sync succeeds
    const ok = await fetch(`${base}/api/v1/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key1}`,
      },
      body: JSON.stringify({
        schema_version: 1,
        generated_at: '2027-01-01',
        handle: 'rizqi',
        display_name: 'Rizqi',
        daily: [
          {
            date: '2027-01-01',
            by_harness: [
              { harness: 'claude-code', tokens: 1200000, native_credits: 0, estimated_usd: 2.5 },
            ],
            by_model: [{ model: 'claude-sonnet-4', tokens: 1200000 }],
            by_app: [{ app: 'code', minutes: 95 }],
          },
        ],
      }),
    });
    assert.equal(ok.status, 200);

    // 3. Different key for same handle is rejected
    const wrongKey = await fetch(`${base}/api/v1/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key2}`,
      },
      body: JSON.stringify({
        schema_version: 1,
        generated_at: '2027-01-01',
        handle: 'rizqi',
        daily: [],
      }),
    });
    assert.equal(wrongKey.status, 401);

    // 4. SVG badge endpoint works with proper MIME type
    const badge = await fetch(`${base}/badge/rizqi.svg?theme=light`);
    assert.equal(badge.status, 200);
    assert.match(badge.headers.get('content-type') || '', /image\/svg\+xml/);
    const svg = await badge.text();
    assert.match(svg, /<svg/);
    assert.match(svg, /1\.20M tokens/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
