import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  VILLAGE_AWNING,
  VILLAGE_CENTER,
  VILLAGE_COTTAGES,
  VILLAGE_HEARTH,
  VILLAGE_LANTERNS,
  VILLAGE_RESIDENTS,
  createVillage,
  pickVillagerLine,
  resolveDayPhase,
  resolveVillagerRoutine,
} from '../src/village.js';
import { SITES, VILLAGE_SITE, formatSiteBanner } from '../src/worldSites.js';
import { isRoad } from '../src/roads.js';
import { isLake } from '../src/inlandLake.js';
import { FIELD_LOGS } from '../src/fieldLogs.js';
import { RESIDENT_SITES } from '../src/islandResidents.js';
import { HARBOR_PROP_SITES } from '../src/harborProps.js';
import { PRISON_LAYOUT } from '../src/setDressing.js';
import { ancillaryFootprints } from '../src/buildingDetails.js';
import { islandTerrainHeightAt } from '../src/world.js';
import { LANDMARK_AUDIO_SOURCES } from '../src/audio.js';
import { boxWithWorldUvs, createTexturedGableRoof } from '../src/villageTextures.js';

test('boxWithWorldUvs scales wall and roof UVs proportionally to world metres', () => {
  const geo = boxWithWorldUvs(8, 4, 2, 2);
  const uv = geo.attributes.uv;
  let maxU = 0;
  let maxV = 0;
  for (let i = 0; i < uv.count; i += 1) {
    maxU = Math.max(maxU, uv.getX(i));
    maxV = Math.max(maxV, uv.getY(i));
  }
  assert.equal(maxU, 4);
  assert.equal(maxV, 2);
  geo.dispose();

  const mat = new THREE.MeshStandardMaterial();
  const roof = createTexturedGableRoof(6, 8, 2.2, mat, mat);
  assert.ok(roof.children.length >= 6, 'gable roof includes two sloped planes, gable body, bargeboards, and ridge');
  roof.traverse((n) => n.geometry?.dispose?.());
  mat.dispose();
});

test('Greywake Village site sits on flat dry meadow clear of roads, lake, prison, sites, logs, and NPCs', () => {
  assert.ok(SITES.some((s) => s.id === 'village'));
  const banner = formatSiteBanner(VILLAGE_SITE);
  assert.equal(banner.title, 'GREYWAKE VILLAGE');
  assert.equal(banner.subtitle, 'COASTAL HAMLET · E 10 · N 130');
  assert.equal(LANDMARK_AUDIO_SOURCES.villageHearth.x, VILLAGE_HEARTH.x);
  assert.equal(LANDMARK_AUDIO_SOURCES.villageHearth.z, VILLAGE_HEARTH.z);

  const pb = PRISON_LAYOUT.bounds;
  const anc = ancillaryFootprints(SITES.filter((s) => s.id !== 'village'));
  const heights = [];
  for (const c of VILLAGE_COTTAGES) {
    assert.equal(isRoad(c.x, c.z, 8), false, `${c.id} must stay clear of roads`);
    assert.equal(isLake(c.x, c.z, 12), false, `${c.id} must stay clear of lake`);
    const prisonDist = Math.hypot(
      Math.max(pb.minX - c.x, 0, c.x - pb.maxX),
      Math.max(pb.minZ - c.z, 0, c.z - pb.maxZ),
    );
    assert.ok(prisonDist > 100, `${c.id} must stay clear of Detention Annex compound (got ${prisonDist.toFixed(1)} m)`);
    for (const f of anc) {
      assert.ok(Math.hypot(c.x - f.x, c.z - f.z) > 60, `${c.id} clear of ancillary building`);
    }
    heights.push(islandTerrainHeightAt(c.x, c.z));
    for (const s of SITES) {
      if (s.id === 'village') continue;
      assert.ok(Math.hypot(c.x - s.x, c.z - s.z) > 55, `${c.id} clear of ${s.id}`);
    }
    for (const log of FIELD_LOGS) {
      assert.ok(Math.hypot(c.x - log.x, c.z - log.z) > 35, `${c.id} clear of ${log.id}`);
    }
    for (const npc of RESIDENT_SITES) {
      for (const [rx, rz] of npc.candidates) {
        assert.ok(Math.hypot(c.x - rx, c.z - rz) > 30, `${c.id} clear of ${npc.id}`);
      }
    }
    for (const prop of HARBOR_PROP_SITES) {
      assert.ok(Math.hypot(c.x - prop.x, c.z - prop.z) > 25, `${c.id} clear of ${prop.id}`);
    }
  }
  const spread = Math.max(...heights) - Math.min(...heights);
  assert.ok(spread < 2.5, `Expected flat village plateau (<2.5 m), got ${spread.toFixed(2)} m`);
});

test('village cottages do not overlap and porch shelters remain unobstructed', () => {
  for (let i = 0; i < VILLAGE_COTTAGES.length; i += 1) {
    const a = VILLAGE_COTTAGES[i];
    for (let j = i + 1; j < VILLAGE_COTTAGES.length; j += 1) {
      const b = VILLAGE_COTTAGES[j];
      const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) * 0.5 + 2;
      const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) * 0.5 + 2;
      assert.equal(overlapX && overlapZ, false, `${a.id} and ${b.id} must have >=2 m gap`);
    }
  }
  assert.equal(VILLAGE_LANTERNS.length, 4);
  const scene = new THREE.Scene();
  const village = createVillage(scene, islandTerrainHeightAt, { loadModels: false });
  try {
    assert.equal(village.cottages.length, 5);
    assert.equal(village.residents.length, 5);
    // 5 cottage porches + 1 covered market awning
    assert.equal(village.shelters.length, 6);
    assert.equal(village.blocksMove(VILLAGE_COTTAGES[0].x, VILLAGE_COTTAGES[0].z, 0.3), true);
    assert.equal(village.blocksMove(VILLAGE_HEARTH.x, VILLAGE_HEARTH.z, 0.3), true);
    assert.equal(village.blocksMove(VILLAGE_COTTAGES[0].porch.x, VILLAGE_COTTAGES[0].porch.z, 0.3), false);
    assert.equal(village.blocksMove(VILLAGE_AWNING.x, VILLAGE_AWNING.z, 0.3), false);
    assert.equal(village.blocksMove(VILLAGE_CENTER.x + 3.5, VILLAGE_CENTER.z, 0.3), false);
    for (const r of VILLAGE_RESIDENTS) {
      const spots = [r.porch, r.hearthSpot, r.dawnSpot, r.rainShelter, ...(r.workSpots || []), ...(r.patrolSpots || [])];
      for (const s of spots) {
        assert.equal(village.blocksMove(s.x, s.z, 0.25), false, `${r.id} spot (${s.x}, ${s.z}) blocked`);
      }
    }
  } finally {
    village.dispose();
  }
});

test('resolveDayPhase and resolveVillagerRoutine adapt to 24-hour clock and weather fronts', () => {
  assert.equal(resolveDayPhase(2), 'night');
  assert.equal(resolveDayPhase(6.5), 'dawn');
  assert.equal(resolveDayPhase(12), 'day');
  assert.equal(resolveDayPhase(19), 'dusk');

  const maren = VILLAGE_RESIDENTS.find((r) => r.id === 'village_maren');
  const soren = VILLAGE_RESIDENTS.find((r) => r.id === 'village_soren');

  const dayClear = resolveVillagerRoutine(maren, { hour: 11, weather: 'clear', windSpeed: 4 });
  assert.equal(dayClear.activity, 'work');
  assert.equal(dayClear.indoors, false);
  assert.equal(dayClear.hunch, 0);

  const dayRain = resolveVillagerRoutine(maren, { hour: 11, weather: 'rain', windSpeed: 11 });
  assert.equal(dayRain.activity, 'shelter_rain');
  assert.equal(dayRain.sheltered, true);
  assert.ok(dayRain.speed > dayClear.speed);
  assert.ok(dayRain.hunch > 0.05);

  const dayStorm = resolveVillagerRoutine(maren, { hour: 11, weather: 'storm', windSpeed: 20 });
  assert.equal(dayStorm.activity, 'shelter_indoors');
  assert.equal(dayStorm.indoors, true);
  assert.ok(dayStorm.speed > dayRain.speed);

  const sorenStorm = resolveVillagerRoutine(soren, { hour: 11, weather: 'storm', windSpeed: 20 });
  assert.equal(sorenStorm.activity, 'storm_watch');
  assert.equal(sorenStorm.indoors, false);
  assert.equal(sorenStorm.carryingLantern, true);

  const marenNight = resolveVillagerRoutine(maren, { hour: 23.5, weather: 'clear', windSpeed: 3 });
  assert.equal(marenNight.activity, 'sleeping');
  assert.equal(marenNight.indoors, true);

  const sorenNight = resolveVillagerRoutine(soren, { hour: 23.5, weather: 'clear', windSpeed: 3 });
  assert.equal(sorenNight.activity, 'night_patrol');
  assert.equal(sorenNight.carryingLantern, true);
  assert.equal(sorenNight.indoors, false);

  const marenDusk = resolveVillagerRoutine(maren, { hour: 18.5, weather: 'mist', windSpeed: 5 });
  assert.equal(marenDusk.activity, 'evening_hearth');
  assert.equal(marenDusk.target.x, maren.hearthSpot.x);
});

test('villager dialogue reacts to storms, rain, dusk/night, and discovered logs', () => {
  const maren = VILLAGE_RESIDENTS.find((r) => r.id === 'village_maren');
  assert.equal(pickVillagerLine(maren, { weather: 'storm', hour: 12 }), maren.lines.storm);
  assert.equal(pickVillagerLine(maren, { weather: 'rain', hour: 12 }), maren.lines.rain);
  assert.equal(
    pickVillagerLine(maren, { weather: 'mist', hour: 12, discoveredLogs: new Set([maren.logId]) }),
    maren.lines.logReaction,
  );
  assert.equal(pickVillagerLine(maren, { weather: 'clear', hour: 6.5 }), maren.lines.dawn);
  assert.equal(pickVillagerLine(maren, { weather: 'clear', hour: 18.5 }), maren.lines.dusk);
  assert.equal(pickVillagerLine(maren, { weather: 'clear', hour: 23, night: true }), maren.lines.night);
  assert.equal(pickVillagerLine(maren, { weather: 'clear', hour: 12 }), maren.lines.clear);
});

test('createVillage updates villagers into shelter during storm and clears cleanly on dispose', () => {
  const scene = new THREE.Scene();
  const village = createVillage(scene, islandTerrainHeightAt, { loadModels: false });
  try {
    // Advance storm for several seconds so villagers hurry indoors to doorways.
    for (let i = 0; i < 160; i += 1) {
      village.update(0.1, i * 0.1, {
        weather: 'storm',
        climate: { hour: 12, night: 0, twilight: 0.2, windSpeed: 20, windDirection: { x: 1, z: 0 } },
        cameraX: VILLAGE_CENTER.x,
        cameraZ: VILLAGE_CENTER.z,
      });
    }
    const stormState = village.getState();
    assert.equal(stormState.outdoorCount, 1, 'only Watchman Soren should stay on porch during storm');
    assert.equal(stormState.villagers.find((v) => v.id === 'village_soren').carryingLantern, true);

    // Clear weather morning brings everyone back out to greet dawn/day routines.
    for (let i = 0; i < 20; i += 1) {
      village.update(0.1, 20 + i * 0.1, {
        weather: 'clear',
        climate: { hour: 10, night: 0, twilight: 0, windSpeed: 4, windDirection: { x: 0.5, z: 0.5 } },
        cameraX: VILLAGE_CENTER.x,
        cameraZ: VILLAGE_CENTER.z,
      });
    }
    const dayState = village.getState();
    assert.equal(dayState.outdoorCount, 5, 'all five villagers should be outdoors on a clear day');
    assert.equal(scene.children.length, 1);
  } finally {
    village.dispose();
  }
  assert.equal(scene.children.length, 0);
});
