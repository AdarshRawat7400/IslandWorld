import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD_LOGS, createFieldLogTracker, loadDiscoveredLogs } from '../src/fieldLogs.js';
import { SITES } from '../src/worldSites.js';
import { isRoad } from '../src/roads.js';
import { buildingWallBlocks } from '../src/collision.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

test('field logs cover unique landmarks with valid coordinates and full copy', () => {
  assert.equal(FIELD_LOGS.length, 9);
  const ids = new Set();
  const siteIds = new Set(SITES.map((s) => s.id));
  for (const log of FIELD_LOGS) {
    assert.ok(!ids.has(log.id), `duplicate log id: ${log.id}`);
    ids.add(log.id);
    assert.ok(siteIds.has(log.siteId), `unknown siteId: ${log.siteId}`);
    assert.ok(Number.isFinite(log.x) && Number.isFinite(log.z));
    assert.ok(log.title.length > 0 && log.excerpt.length > 0 && log.body.length >= 2);
    assert.equal(isRoad(log.x, log.z, 0.8), false, `${log.id} must stay clear of roads`);
    assert.equal(buildingWallBlocks(log.x, log.z, 0.7), false, `${log.id} must stay clear of building walls`);
  }
});

test('field log tracker persists discoveries and ignores invalid ids', () => {
  const storage = memoryStorage();
  const tracker = createFieldLogTracker(storage);
  assert.equal(tracker.count, 0);
  assert.equal(tracker.markRead('nonexistent'), false);
  assert.equal(tracker.markRead('harbor_slip'), true);
  assert.equal(tracker.markRead('harbor_slip'), false);
  assert.equal(tracker.count, 1);

  const reloaded = loadDiscoveredLogs(storage);
  assert.equal(reloaded.has('harbor_slip'), true);
  assert.equal(reloaded.size, 1);
});

test('field log proximity finds nearest dossier within interaction radius', () => {
  const tracker = createFieldLogTracker(memoryStorage());
  const first = FIELD_LOGS[0];
  const hit = tracker.nearby(first.x + 1, first.z - 0.5, 3.2);
  assert.equal(hit?.log.id, first.id);
  assert.equal(tracker.nearby(380, 380, 3.2), null);
});

test('field log tracker tracks completion and resets persisted progress', () => {
  const storage = memoryStorage();
  const tracker = createFieldLogTracker(storage);
  assert.equal(tracker.isComplete, false);
  for (const log of FIELD_LOGS) tracker.markRead(log.id);
  assert.equal(tracker.count, 9);
  assert.equal(tracker.isComplete, true);
  tracker.reset();
  assert.equal(tracker.count, 0);
  assert.equal(tracker.isComplete, false);
  assert.equal(loadDiscoveredLogs(storage).size, 0);
});
