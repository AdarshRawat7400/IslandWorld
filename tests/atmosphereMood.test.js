import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_VISUAL_MOOD,
  VISUAL_MOODS,
  computeVignetteState,
  createAtmosphereMood,
} from '../src/atmosphereMood.js';

test('vignette intensifies under noir mood, night, storm, and shelter', () => {
  assert.deepEqual(VISUAL_MOODS, ['noir', 'natural']);
  assert.equal(DEFAULT_VISUAL_MOOD, 'noir');

  const clearDay = computeVignetteState({ mood: 'natural', tension: 0.1, night: 0, storm: 0 });
  const noirStorm = computeVignetteState({ mood: 'noir', tension: 0.9, night: 1, storm: 1, indoors: true });
  assert.ok(noirStorm.darkness > clearDay.darkness + 0.45);
  assert.ok(noirStorm.innerStopPct < clearDay.innerStopPct);
});

test('thunder triggers flash and damped camera micro-shake that decay smoothly', () => {
  const atm = createAtmosphereMood();
  atm.triggerThunder(0.9);
  const peak = atm.update(0.05, { tension: 0.8, night: 1, storm: 1 });
  assert.ok(peak.flash > 0.3);
  assert.ok(Math.abs(peak.shakePitch) > 0 || Math.abs(peak.shakeRoll) > 0);

  let settled = peak;
  for (let i = 0; i < 20; i += 1) {
    settled = atm.update(0.1, { tension: 0.8, night: 1, storm: 1 });
  }
  assert.ok(settled.flash < 0.01);
  assert.equal(settled.shakePitch, 0);
  assert.equal(settled.shakeRoll, 0);
});
