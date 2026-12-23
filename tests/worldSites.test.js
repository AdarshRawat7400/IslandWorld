import test from 'node:test';
import assert from 'node:assert/strict';
import { MAIN_LIGHTHOUSE_SITE, SITES, formatSiteBanner } from '../src/worldSites.js';

test('formatSiteBanner produces uppercase title, category, and cardinal survey coordinates', () => {
  const lh = formatSiteBanner(MAIN_LIGHTHOUSE_SITE);
  assert.equal(lh.title, 'WEST HEADLAND LIGHTHOUSE');
  assert.equal(lh.subtitle, 'HEADLAND BEACON · W 270 · N 140');

  const landing = formatSiteBanner(SITES.find((s) => s.id === 'landing'));
  assert.equal(landing.title, 'SOUTH LANDING');
  assert.equal(landing.subtitle, 'COASTAL LANDING · E 0 · S 270');

  assert.equal(formatSiteBanner(null), null);
});
