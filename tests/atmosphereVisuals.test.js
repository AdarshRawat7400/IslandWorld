import test from 'node:test';
import assert from 'node:assert/strict';
import { computeMistDensity } from '../src/atmosphereVisuals.js';

test('mist density thickens in mist, storm, twilight, and night compared with clear midday', () => {
  const clearDay = computeMistDensity({ weather: 'clear', night: 0, twilight: 0, cloudCover: 0.2 });
  const mistDusk = computeMistDensity({ weather: 'mist', night: 0.2, twilight: 0.9, cloudCover: 0.7 });
  const stormNight = computeMistDensity({ weather: 'storm', night: 1, twilight: 0, cloudCover: 0.95 });
  assert.ok(mistDusk > clearDay + 0.35);
  assert.ok(stormNight > clearDay + 0.35);
  assert.ok(mistDusk <= 0.85 && stormNight <= 0.85);
});
