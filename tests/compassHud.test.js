import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bearingDegreesTo,
  cardinalLabelForHeading,
  computeCompassLayout,
  headingDegreesFromYaw,
} from '../src/compassHud.js';

test('headingDegreesFromYaw matches world +X East / -Z North convention', () => {
  assert.equal(headingDegreesFromYaw(0), 0);
  assert.equal(cardinalLabelForHeading(headingDegreesFromYaw(0)), 'N');
  assert.equal(Math.round(headingDegreesFromYaw(-Math.PI / 2)), 90);
  assert.equal(cardinalLabelForHeading(headingDegreesFromYaw(-Math.PI / 2)), 'E');
  assert.equal(Math.round(headingDegreesFromYaw(Math.PI)), 180);
  assert.equal(Math.round(headingDegreesFromYaw(Math.PI / 2)), 270);
  assert.equal(cardinalLabelForHeading(headingDegreesFromYaw(Math.PI / 2)), 'W');
});

test('bearingDegreesTo resolves cardinal bearings cleanly', () => {
  assert.equal(Math.round(bearingDegreesTo(0, 10, 0, 0)), 0);
  assert.equal(Math.round(bearingDegreesTo(0, 0, 20, 0)), 90);
  assert.equal(Math.round(bearingDegreesTo(0, 0, 0, 20)), 180);
  assert.equal(Math.round(bearingDegreesTo(0, 0, -20, 0)), 270);
});

test('computeCompassLayout wraps around North and hides discovered field logs', () => {
  const logs = [
    { id: 'north_unread', x: 5, z: -30 },
    { id: 'north_read', x: -5, z: -30 },
    { id: 'far_log', x: 0, z: -500 },
  ];
  const layout = computeCompassLayout({
    yaw: 0.05, // slightly west of north (~357 deg)
    x: 0,
    z: 0,
    logs,
    discovered: new Set(['north_read']),
  });
  assert.ok(layout.ticks.some((t) => t.label === 'N'));
  assert.ok(layout.ticks.some((t) => t.label === 'NW'));
  assert.ok(layout.minorTicks.some((t) => t.deg === 15));
  assert.ok(layout.minorTicks.some((t) => t.deg === 345));
  assert.ok(layout.minorTicks.every((t) => t.deg % 45 !== 0));
  assert.deepEqual(layout.markers.map((m) => m.id), ['north_unread']);
  assert.equal(layout.markers[0].near, true);
});

test('computeCompassLayout projects and clamps pinned waypoint markers', () => {
  const ahead = computeCompassLayout({
    yaw: 0,
    x: 0,
    z: 100,
    waypoint: { label: 'Signal Tower', x: 0, z: 0 },
  });
  assert.equal(ahead.pin?.distance, 100);
  assert.equal(ahead.pin?.clamped, false);
  assert.ok(Math.abs(ahead.pin.offsetPct - 50) < 0.2);

  const behind = computeCompassLayout({
    yaw: 0,
    x: 0,
    z: 0,
    waypoint: { label: 'South Landing', x: 20, z: 120 },
  });
  assert.equal(behind.pin?.clamped, true);
});
