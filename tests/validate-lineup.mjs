import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const __dirname = dirname(fileURLToPath(import.meta.url));
const lineupPath = join(__dirname, '..', 'src', 'data', 'lineup.json');
const data = JSON.parse(readFileSync(lineupPath, 'utf8'));

assert.ok(data.festival, 'festival name missing');
assert.equal(data.edition, 2027, 'edition must be 2027');
assert.ok(Array.isArray(data.stages) && data.stages.length > 0, 'stages missing');
assert.ok(Array.isArray(data.artists) && data.artists.length > 0, 'artists missing');

const stageIds = new Set(data.stages.map((s) => s.id));
assert.equal(stageIds.size, data.stages.length, 'duplicate stage IDs found');

const artistIds = new Set();
for (const artist of data.artists) {
  assert.ok(artist.id && /^[a-z0-9-]+$/.test(artist.id), `invalid artist id: ${artist.id}`);
  assert.ok(!artistIds.has(artist.id), `duplicate artist id: ${artist.id}`);
  artistIds.add(artist.id);
  assert.ok(artist.name && artist.name.trim().length > 0, `empty artist name for ${artist.id}`);
  assert.ok(stageIds.has(artist.stage), `unknown stage "${artist.stage}" for ${artist.id}`);
  assert.ok(Array.isArray(artist.genres) && artist.genres.length > 0, `genres missing for ${artist.id}`);
}

console.log(
  `✓ Lineup valid: ${data.artists.length} Artists across ${data.stages.length} Stages (${data.phaseLabel})`
);
