import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../server/index.mjs';

test('group create, join, pick sync, SSE broadcast, and persistence', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hive-sync-test-'));
  const dataFile = join(dir, 'groups.json');
  const server = createAppServer({ dataFile, distDir: join(dir, 'no-dist') });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    // 2. Create group
    const createdRes = await fetch(`${base}/api/groups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ferropolis Squad', nickname: 'Alex' }),
    });
    assert.equal(createdRes.status, 201);
    const created = await createdRes.json();
    const code = created.snapshot.code;
    assert.equal(code.length, 6);
    assert.equal(created.member.nickname, 'Alex');

    // 3. Join group as second member
    const joinRes = await fetch(`${base}/api/groups/${code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'Mira' }),
    });
    assert.equal(joinRes.status, 200);
    const joined = await joinRes.json();
    assert.equal(joined.snapshot.members.length, 2);

    // 4. Subscribe SSE client and verify live snapshot push on pick update
    const controller = new AbortController();
    const sseRes = await fetch(`${base}/api/groups/${code}/events`, {
      signal: controller.signal,
    });
    assert.equal(sseRes.status, 200);

    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const readEvent = async () => {
      while (!buffer.includes('\n\n')) {
        const { value, done } = await reader.read();
        if (done) throw new Error('SSE stream closed early');
        buffer += decoder.decode(value, { stream: true });
      }
      const idx = buffer.indexOf('\n\n');
      const chunk = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const dataLine = chunk.split('\n').find((l) => l.startsWith('data: '));
      return JSON.parse(dataLine.slice(6));
    };

    const initialEvent = await readEvent();
    assert.equal(initialEvent.members.length, 2);

    // 5. Alex marks Kobosil as must_see
    const pickRes = await fetch(`${base}/api/groups/${code}/picks`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memberId: created.member.id,
        artistId: 'kobosil',
        status: 'must_see',
      }),
    });
    assert.equal(pickRes.status, 200);

    const liveEvent = await readEvent();
    assert.equal(liveEvent.picks.length, 1);
    assert.equal(liveEvent.picks[0].artistId, 'kobosil');
    assert.equal(liveEvent.picks[0].status, 'must_see');

    // 6. Mira batch-syncs queued offline picks
    const batchRes = await fetch(`${base}/api/groups/${code}/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memberId: joined.member.id,
        picks: [
          { artistId: 'kobosil', status: 'must_see' },
          { artistId: 'angerfist', status: 'maybe' },
        ],
      }),
    });
    assert.equal(batchRes.status, 200);
    const batchSnap = await batchRes.json();
    assert.equal(batchSnap.picks.length, 3);

    controller.abort();

    // 7. Unknown group returns 404
    const missingRes = await fetch(`${base}/api/groups/NOPE99`);
    assert.equal(missingRes.status, 404);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
