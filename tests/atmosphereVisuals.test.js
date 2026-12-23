import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGhostLightOpacity, computeMistDensity } from '../src/atmosphereVisuals.js';

test('mist density thickens in mist, storm, twilight, and night compared with clear midday', () => {
  const clearDay = computeMistDensity({ weather: 'clear', night: 0, twilight: 0, cloudCover: 0.2 });
  const mistDusk = computeMistDensity({ weather: 'mist', night: 0.2, twilight: 0.9, cloudCover: 0.7 });
  const stormNight = computeMistDensity({ weather: 'storm', night: 1, twilight: 0, cloudCover: 0.95 });
  assert.ok(mistDusk > clearDay + 0.35);
  assert.ok(stormNight > clearDay + 0.35);
  assert.ok(mistDusk <= 0.85 && stormNight <= 0.85);
});

test('offshore ghost light appears after dusk and vanishes during the lighthouse west sweep', () => {
  assert.equal(computeGhostLightOpacity({ elapsed: 0, night: 0, twilight: 0 }), 0);
  // (elapsed + 1.3) * 2π / 10.5 = π/2 => elapsed = 10.5/4 - 1.3 = 1.325 (beam sweeping west)
  assert.equal(computeGhostLightOpacity({ elapsed: 1.325, night: 1, twilight: 0 }), 0);
  // (elapsed + 1.3) * 2π / 10.5 = 3π/2 => elapsed = 10.5*0.75 - 1.3 = 6.575 (beam facing away)
  const nightVisible = computeGhostLightOpacity({ elapsed: 6.575, night: 1, twilight: 0 });
  assert.ok(nightVisible > 0.5 && nightVisible <= 0.88);
  const duskVisible = computeGhostLightOpacity({ elapsed: 6.575, night: 0, twilight: 0.8 });
  assert.ok(duskVisible > 0 && duskVisible < nightVisible);
});
