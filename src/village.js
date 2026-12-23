import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

// Greywake Village: a small, weathered coastal hamlet nestled on the gentle
// highland meadow overlooking the inland tarn (x: 10, z: -130), 140 m clear of
// the Detention Annex fence. Cottages are axis-aligned so wall collision AABBs
// and covered-porch rain shelter rects stay exact.
const OX = -10;
const OZ = -165;
const pt = (x, z) => ({ x: x + OX, z: z + OZ });

export const VILLAGE_CENTER = Object.freeze(pt(20, 35));
export const VILLAGE_HEARTH = Object.freeze({ ...pt(20, 35), radius: 1.35 });
export const VILLAGE_AWNING = Object.freeze({
  id: 'village_market_awning',
  ...pt(28, 42.5),
  halfWidth: 2.3, halfDepth: 1.7,
});

export const VILLAGE_LANTERNS = Object.freeze([
  Object.freeze({ id: 'vl_nw', ...pt(14.2, 29.2) }),
  Object.freeze({ id: 'vl_ne', ...pt(25.8, 29.2) }),
  Object.freeze({ id: 'vl_sw', ...pt(14.2, 40.8) }),
  Object.freeze({ id: 'vl_se', ...pt(25.8, 40.8) }),
]);

export const VILLAGE_COTTAGES = Object.freeze([
  Object.freeze({
    id: 'maren_house',
    name: 'Herb Cottage',
    ...pt(11, 18),
    width: 7.6, depth: 5.8,
    height: 3.4, roofPeak: 2.15,
    front: 'south',
    wallColor: 0x9b8e78,
    trimColor: 0x3b352f,
    roofColor: 0x374147,
    doorX: 11 + OX, doorZ: 21.8 + OZ,
    porch: Object.freeze({ ...pt(11, 22.1), halfWidth: 3.3, halfDepth: 1.2 }),
    chimney: Object.freeze(pt(8.4, 17.5)),
    alwaysSmoke: false,
  }),
  Object.freeze({
    id: 'tomas_house',
    name: 'Joiner’s House',
    ...pt(29, 18),
    width: 7.6, depth: 5.8,
    height: 3.5, roofPeak: 2.2,
    front: 'south',
    wallColor: 0x62737c,
    trimColor: 0x2f3335,
    roofColor: 0x2f383d,
    doorX: 29 + OX, doorZ: 21.8 + OZ,
    porch: Object.freeze({ ...pt(29, 22.1), halfWidth: 3.3, halfDepth: 1.2 }),
    chimney: Object.freeze(pt(31.6, 17.5)),
    alwaysSmoke: false,
  }),
  Object.freeze({
    id: 'nora_house',
    name: 'Bakery Hearth',
    ...pt(2, 35),
    width: 5.8, depth: 7.6,
    height: 3.4, roofPeak: 2.25,
    front: 'east',
    wallColor: 0x8d8272,
    trimColor: 0x3c2f27,
    roofColor: 0x3b3634,
    doorX: 5.8 + OX, doorZ: 35 + OZ,
    porch: Object.freeze({ ...pt(6.1, 35), halfWidth: 1.2, halfDepth: 3.3 }),
    chimney: Object.freeze(pt(1.5, 32.4)),
    alwaysSmoke: true,
  }),
  Object.freeze({
    id: 'hakon_house',
    name: 'Netmaker’s Loft',
    ...pt(38, 35),
    width: 5.8, depth: 7.6,
    height: 3.35, roofPeak: 2.15,
    front: 'west',
    wallColor: 0x737d80,
    trimColor: 0x2c3437,
    roofColor: 0x2d373d,
    doorX: 34.2 + OX, doorZ: 35 + OZ,
    porch: Object.freeze({ ...pt(33.9, 35), halfWidth: 1.2, halfDepth: 3.3 }),
    chimney: Object.freeze(pt(38.5, 37.6)),
    alwaysSmoke: false,
  }),
  Object.freeze({
    id: 'soren_house',
    name: 'Watchhouse',
    ...pt(20, 52),
    width: 8.2, depth: 5.8,
    height: 3.65, roofPeak: 2.35,
    front: 'north',
    wallColor: 0x76736d,
    trimColor: 0x2d3032,
    roofColor: 0x30373c,
    doorX: 20 + OX, doorZ: 48.2 + OZ,
    porch: Object.freeze({ ...pt(20, 47.9), halfWidth: 3.6, halfDepth: 1.2 }),
    chimney: Object.freeze(pt(22.8, 52.5)),
    alwaysSmoke: true,
  }),
]);

export const VILLAGE_PROPS = Object.freeze({
  herbs: Object.freeze({ ...pt(11, 27.6), radius: 1.15 }),
  woodpile: Object.freeze({ ...pt(29.5, 27.0), radius: 1.2 }),
  fishRack: Object.freeze({ ...pt(31.8, 44.2), radius: 1.1 }),
  noticeBoard: Object.freeze({ ...pt(14.8, 35.0), radius: 0.5 }),
  benchSw: Object.freeze({ ...pt(17.0, 38.2), radius: 0.72 }),
  benchNe: Object.freeze({ ...pt(23.0, 31.8), radius: 0.72 }),
});

export const VILLAGE_RESIDENTS = Object.freeze([
  Object.freeze({
    id: 'village_maren', name: 'Maren', role: 'Herbalist', model: 'iris',
    homeId: 'maren_house',
    porch: Object.freeze(pt(11.0, 22.2)),
    hearthSpot: Object.freeze(pt(17.5, 33.4)),
    dawnSpot: Object.freeze(pt(11.0, 26.0)),
    rainShelter: Object.freeze(pt(11.0, 22.2)),
    workSpots: Object.freeze([
      Object.freeze({ label: 'Tending herb beds', ...pt(12.6, 27.2) }),
      Object.freeze({ label: 'Checking market baskets', ...pt(26.4, 41.2) }),
      Object.freeze({ label: 'Reading village notices', ...pt(15.8, 35.0) }),
      Object.freeze({ label: 'Gathering willow bark', ...pt(14.2, 25.0) }),
    ]),
    lines: Object.freeze({
      clear: 'Rare dry morning. I hung the sage bundles out before the salt air turns.',
      mist: 'The sea mist keeps the moss sweet, though it stiffens my knees before noon.',
      rain: 'Step under the porch eaves if you like—rain’s coming sideways off the ridge.',
      storm: 'Shut the latches! We keep indoors till the squall blows east of the sound.',
      dawn: 'Morning kettle is on. The lake fog always lifts last behind the bakery.',
      dusk: 'Come warm your hands by the brazier before the dark settles in.',
      night: 'All quiet by the hearth tonight. Go carefully past the crossroads.',
      logReaction: 'Those old station slips you found—we never knew half of what got signed in the Annex.',
    }),
    logId: 'lodge_ledger',
  }),
  Object.freeze({
    id: 'village_tomas', name: 'Tomas', role: 'Carpenter', model: 'elias',
    homeId: 'tomas_house',
    porch: Object.freeze(pt(29.0, 22.2)),
    hearthSpot: Object.freeze(pt(22.6, 33.4)),
    dawnSpot: Object.freeze(pt(28.0, 26.2)),
    rainShelter: Object.freeze(pt(29.0, 22.2)),
    workSpots: Object.freeze([
      Object.freeze({ label: 'Splitting hearth timber', ...pt(27.9, 26.8) }),
      Object.freeze({ label: 'Inspecting market awning', ...pt(28.0, 40.3) }),
      Object.freeze({ label: 'Checking watchhouse door', ...pt(18.8, 47.4) }),
      Object.freeze({ label: 'Trimming roof shingles', ...pt(29.6, 25.4) }),
    ]),
    lines: Object.freeze({
      clear: 'Good cedar weather. Rain swells every shutter pin inside an hour.',
      mist: 'You hear the iron hinges groaning yet? Damp air finds every seam.',
      rain: 'No sense sawing wet oak—taking shelter till this front passes over.',
      storm: 'Lost a ridge slate in last month’s gale. Nobody stays out under this wind.',
      dawn: 'Hearth wood went fast overnight. Best stack a dry load before midday.',
      dusk: 'Tools are oiled and racked. Glad to see the square lanterns catching light.',
      night: 'Keep away from the cliff edge in the dark—sound plays tricks in the pines.',
      logReaction: 'Wait, you opened Sheet IV? My father staked those cliffs before the survey changed.',
    }),
    logId: 'archive_chart',
  }),
  Object.freeze({
    id: 'village_nora', name: 'Nora', role: 'Baker', model: 'mira',
    homeId: 'nora_house',
    porch: Object.freeze(pt(6.2, 35.0)),
    hearthSpot: Object.freeze(pt(17.8, 36.8)),
    dawnSpot: Object.freeze(pt(16.5, 35.4)),
    rainShelter: Object.freeze(pt(6.2, 35.0)),
    workSpots: Object.freeze([
      Object.freeze({ label: 'Cooling rye loaves', ...pt(8.6, 34.4) }),
      Object.freeze({ label: 'Stoking village brazier', ...pt(17.8, 35.0) }),
      Object.freeze({ label: 'Stocking market stall', ...pt(27.2, 41.9) }),
      Object.freeze({ label: 'Talking by the bench', ...pt(16.4, 37.3) }),
    ]),
    lines: Object.freeze({
      clear: 'Smell that turf smoke? Ovens draw clean when the sky opens blue.',
      mist: 'The chimney smoke hugs the ground today—means wet boots by supper.',
      rain: 'Brought the bread crates back under the eaves. Awful damp out on the cobbles.',
      storm: 'Double-barred the oven shutter! Wind like this sucks embers right up the flue.',
      dawn: 'First batch is still warm. The watchman always comes sniffing round at sunrise.',
      dusk: 'Best hour of the day—fire lit, soup on, everyone back inside the ring.',
      night: 'My chimney stays warm till dawn. Follow the glow if the fog traps you.',
      logReaction: 'Halvorsen’s crates? We only ever saw the lantern wagon roll past at midnight.',
    }),
    logId: 'harbor_slip',
  }),
  Object.freeze({
    id: 'village_hakon', name: 'Hakon', role: 'Fisherman', model: 'oren',
    homeId: 'hakon_house',
    porch: Object.freeze(pt(33.8, 35.0)),
    hearthSpot: Object.freeze(pt(22.6, 36.8)),
    dawnSpot: Object.freeze(pt(31.6, 40.5)),
    rainShelter: Object.freeze(pt(28.0, 42.3)),
    workSpots: Object.freeze([
      Object.freeze({ label: 'Mending seine nets', ...pt(30.2, 43.2) }),
      Object.freeze({ label: 'Sorting dry cod', ...pt(28.6, 41.5) }),
      Object.freeze({ label: 'Watching the northern sky', ...pt(22.8, 27.8) }),
      Object.freeze({ label: 'Warming up at the fire', ...pt(22.4, 35.0) }),
    ]),
    lines: Object.freeze({
      clear: 'Bright horizon out west. Good tide for checking the traps off the tarn and inlet.',
      mist: 'Cannot see past the tarn reeds. Keeps the skiffs lashed to the posts.',
      rain: 'Drying racks are soaked through—ducked under the awning till it eases off.',
      storm: 'Nobody rows in white water like that. Even the gulls stayed low in the meadow.',
      dawn: 'Early breeze smells of kelp and pine. Might catch a lull before noon.',
      dusk: 'Coiled the lines dry for the night. Hear that offshore bell drifting up?',
      night: 'There’s a pale lamp past the west rock some nights. Don’t follow it.',
      logReaction: 'So the lighthouse keeper logged that deck light too. Thought I was dreaming.',
    }),
    logId: 'lighthouse_note',
  }),
  Object.freeze({
    id: 'village_soren', name: 'Soren', role: 'Watchman', model: 'tamsin',
    homeId: 'soren_house',
    porch: Object.freeze(pt(20.0, 47.8)),
    hearthSpot: Object.freeze(pt(20.0, 38.2)),
    dawnSpot: Object.freeze(pt(20.0, 43.2)),
    rainShelter: Object.freeze(pt(20.0, 47.8)),
    nightWatch: true,
    patrolSpots: Object.freeze([
      Object.freeze({ label: 'Checking NW lantern', ...pt(15.2, 30.2) }),
      Object.freeze({ label: 'Checking NE lantern', ...pt(24.8, 30.2) }),
      Object.freeze({ label: 'Checking SE lantern', ...pt(24.8, 39.8) }),
      Object.freeze({ label: 'Checking SW lantern', ...pt(15.2, 39.8) }),
    ]),
    workSpots: Object.freeze([
      Object.freeze({ label: 'Posting weather chalk', ...pt(15.8, 35.8) }),
      Object.freeze({ label: 'Checking north lane', ...pt(20.0, 24.6) }),
      Object.freeze({ label: 'Walking the square', ...pt(23.6, 35.0) }),
      Object.freeze({ label: 'Resting on watch porch', ...pt(20.0, 47.4) }),
    ]),
    lines: Object.freeze({
      clear: 'All five cottages accounted for. Good to see the highland tarn from the square.',
      mist: 'Lantern oil is topped off in case the fog closes right over the square.',
      rain: 'Keep your footing on the wet cobbles. I’ll keep the awning lamp lit.',
      storm: 'I’m holding the porch watch with the storm lamp. Everyone else is safe indoors.',
      dawn: 'Just banking the nightwatch lantern. Long quiet stretch from two till four.',
      dusk: 'Time to light the posts. Night drops fast beside the water.',
      night: 'Lantern’s burning steady. You’re welcome to stand by the brazier till light.',
      logReaction: 'If you’ve read the signal log, keep that carrier frequency off the village square.',
    }),
    logId: 'signal_transmission',
  }),
]);

const TALK_RADIUS = 4.6;
const CULL_DISTANCE_SQ = 120 * 120;
const SHADOW_DISTANCE_SQ = 42 * 42;
const RIG_LOAD_DISTANCE_SQ = 125 * 125;
const HEARTH_LIGHT_DISTANCE_SQ = 95 * 95;
const SMOKE_COUNT_PER_CHIMNEY = 5;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const angleDelta = (target, origin) => Math.atan2(Math.sin(target - origin), Math.cos(target - origin));
const positiveMod = (value, mod) => ((value % mod) + mod) % mod;

/** Map a 24-hour clock value into a coastal village phase. */
export function resolveDayPhase(hour = 12) {
  const h = positiveMod(Number.isFinite(hour) ? hour : 12, 24);
  if (h >= 22 || h < 5.5) return 'night';
  if (h < 8) return 'dawn';
  if (h < 17) return 'day';
  return 'dusk';
}

/**
 * Pure daily-routine and atmosphere/weather behavior planner for a villager.
 * Drives destination, walking speed, indoor retreat, posture hunch, and lantern state.
 */
export function resolveVillagerRoutine(villager, { hour = 12, weather = 'mist', windSpeed = 5 } = {}) {
  const h = positiveMod(Number.isFinite(hour) ? hour : 12, 24);
  const phase = resolveDayPhase(h);
  const mode = String(weather || 'mist').toLowerCase();
  const windy = Number.isFinite(windSpeed) && windSpeed >= 14;
  const storm = mode === 'storm';
  const rain = mode === 'rain';
  const cottage = VILLAGE_COTTAGES.find((c) => c.id === villager.homeId);
  const door = cottage ? { x: cottage.doorX, z: cottage.doorZ } : villager.porch;

  if (storm) {
    if (villager.nightWatch) {
      return {
        phase,
        activity: 'storm_watch',
        label: 'Keeping storm watch',
        target: villager.porch,
        speed: 2.6,
        indoors: false,
        sheltered: true,
        hunch: 0.13,
        carryingLantern: true,
        weatherMood: 'storm',
      };
    }
    return {
      phase,
      activity: 'shelter_indoors',
      label: 'Indoors from storm',
      target: door,
      speed: 2.75,
      indoors: true,
      sheltered: true,
      hunch: 0.16,
      carryingLantern: false,
      weatherMood: 'storm',
    };
  }

  if (rain) {
    return {
      phase,
      activity: 'shelter_rain',
      label: 'Sheltering from rain',
      target: villager.rainShelter || villager.porch,
      speed: 2.05,
      indoors: false,
      sheltered: true,
      hunch: 0.095,
      carryingLantern: phase === 'night' || phase === 'dusk',
      weatherMood: 'rain',
    };
  }

  if (phase === 'night') {
    if (villager.nightWatch && villager.patrolSpots?.length) {
      const idx = Math.floor(h * 12) % villager.patrolSpots.length;
      const stop = villager.patrolSpots[idx];
      return {
        phase,
        activity: 'night_patrol',
        label: stop.label,
        target: { x: stop.x, z: stop.z },
        speed: 1.2,
        indoors: false,
        sheltered: false,
        hunch: windy ? 0.06 : 0,
        carryingLantern: true,
        weatherMood: mode,
      };
    }
    return {
      phase,
      activity: 'sleeping',
      label: 'Resting indoors',
      target: door,
      speed: 1.5,
      indoors: true,
      sheltered: true,
      hunch: 0,
      carryingLantern: false,
      weatherMood: mode,
    };
  }

  if (phase === 'dawn') {
    const early = h < 6.5;
    return {
      phase,
      activity: early ? 'morning_porch' : 'morning_hearth',
      label: early ? 'Opening shutters' : 'Warming up for the morning',
      target: early ? villager.porch : villager.dawnSpot,
      speed: 1.15,
      indoors: false,
      sheltered: early,
      hunch: windy ? 0.05 : 0,
      carryingLantern: early,
      weatherMood: mode,
    };
  }

  if (phase === 'dusk') {
    const lateEvening = h >= 20.5;
    return {
      phase,
      activity: lateEvening ? 'heading_home' : 'evening_hearth',
      label: lateEvening ? 'Turning in for the night' : 'Gathering by the brazier',
      target: lateEvening ? villager.porch : villager.hearthSpot,
      speed: 1.18,
      indoors: false,
      sheltered: lateEvening,
      hunch: windy ? 0.05 : 0,
      carryingLantern: Boolean(villager.nightWatch) || lateEvening,
      weatherMood: mode,
    };
  }

  // Day routine cycles naturally across the villager's authored workstations.
  const spots = villager.workSpots || [];
  const idx = spots.length ? Math.floor((h - 8) * 1.4) % spots.length : 0;
  const spot = spots[Math.max(0, idx)] || { label: 'Around the square', x: villager.hearthSpot.x, z: villager.hearthSpot.z };
  return {
    phase,
    activity: 'work',
    label: spot.label,
    target: { x: spot.x, z: spot.z },
    speed: windy ? 1.55 : 1.32,
    indoors: false,
    sheltered: false,
    hunch: windy ? 0.055 : 0,
    carryingLantern: false,
    weatherMood: mode,
  };
}

/** Pick context-aware villager dialogue reacting to weather, time of day, and discovered logs. */
export function pickVillagerLine(person, { weather = 'mist', hour = 12, night = false, discoveredLogs = null } = {}) {
  const lines = person?.lines;
  if (!lines) return '';
  const mode = String(weather || 'mist').toLowerCase();
  if (mode === 'storm' && lines.storm) return lines.storm;
  if (mode === 'rain' && lines.rain) return lines.rain;
  if (person.logId && discoveredLogs?.has?.(person.logId) && lines.logReaction) {
    return lines.logReaction;
  }
  const phase = night ? 'night' : resolveDayPhase(hour);
  if (phase === 'night' && lines.night) return lines.night;
  if (phase === 'dawn' && lines.dawn) return lines.dawn;
  if (phase === 'dusk' && lines.dusk) return lines.dusk;
  if (mode === 'mist' && lines.mist) return lines.mist;
  return lines.clear || lines.mist || '';
}

function addBox(parent, geo, mat, x, y, z, sx, sy, sz, castShadow = true) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createGableRoof(width, depth, peak, roofMat, trimMat) {
  const group = new THREE.Group();
  const halfW = width * 0.5 + 0.35;
  const halfD = depth * 0.5 + 0.35;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(0, peak);
  shape.lineTo(halfW, 0);
  shape.closePath();
  const extrude = new THREE.ExtrudeGeometry(shape, { depth: halfD * 2, bevelEnabled: false });
  extrude.translate(0, 0, -halfD);
  const roofMesh = new THREE.Mesh(extrude, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Ridge beam capping the slate peak.
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, halfD * 2 + 0.16), trimMat);
  ridge.position.set(0, peak + 0.04, 0);
  group.add(ridge);
  return group;
}

export function createVillage(scene, groundHeight, { loadModels = true } = {}) {
  const group = new THREE.Group();
  group.name = 'Greywake Village coastal hamlet';
  scene.add(group);

  const ownedGeos = [];
  const ownedMats = [];
  const trackGeo = (geo) => { ownedGeos.push(geo); return geo; };
  const trackMat = (mat) => { ownedMats.push(mat); return mat; };

  const unitBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const unitCyl = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 10));
  const smokeGeo = trackGeo(new THREE.SphereGeometry(0.32, 7, 6));

  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5d625e, roughness: 0.94, metalness: 0.04 }));
  const darkStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x454a48, roughness: 0.96, metalness: 0.05 }));
  const cobbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x565a55, roughness: 0.95, metalness: 0.02 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.88, metalness: 0.03 }));
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.9, metalness: 0.05 }));
  const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262d30, roughness: 0.52, metalness: 0.72 }));
  const clothMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5a44, roughness: 0.92, side: THREE.DoubleSide }));
  const herbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x486041, roughness: 0.95 }));
  const ropeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f8368, roughness: 0.92 }));
  const coalMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x3a2016, emissive: 0xff5a18, emissiveIntensity: 1.4, roughness: 0.9,
  }));
  const flameMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xffab4a, transparent: true, opacity: 0.82, depthWrite: false,
  }));
  const lanternGlassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xffe4b0, emissive: 0xffb85c, emissiveIntensity: 0.65, roughness: 0.25,
  }));
  const windowMats = [];
  const smokeEntries = [];
  const lanternNodes = [];
  const shelters = [];
  const wallBoxes = [];
  const circleColliders = [];

  const centerY = groundHeight(VILLAGE_CENTER.x, VILLAGE_CENTER.z);
  let plazaTopY = centerY;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const sample = groundHeight(VILLAGE_CENTER.x + Math.cos(a) * 8.8, VILLAGE_CENTER.z + Math.sin(a) * 8.8);
    if (sample > plazaTopY) plazaTopY = sample;
  }
  plazaTopY += 0.08;

  // 1. Raised dry-stone village terrace square and stepping flagstones toward each porch.
  const plaza = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.9, 9.6, 1.8, 28)), cobbleMat);
  plaza.position.set(VILLAGE_CENTER.x, plazaTopY - 0.9, VILLAGE_CENTER.z);
  plaza.receiveShadow = true;
  group.add(plaza);
  const plazaCurb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(9.18, 9.65, 1.72, 28)), darkStoneMat);
  plazaCurb.position.set(VILLAGE_CENTER.x, plazaTopY - 0.92, VILLAGE_CENTER.z);
  plazaCurb.receiveShadow = true;
  group.add(plazaCurb);

  for (const cottage of VILLAGE_COTTAGES) {
    const steps = 4;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / (steps + 1);
      const sx = VILLAGE_CENTER.x + (cottage.doorX - VILLAGE_CENTER.x) * t;
      const sz = VILLAGE_CENTER.z + (cottage.doorZ - VILLAGE_CENTER.z) * t;
      const distC = Math.hypot(sx - VILLAGE_CENTER.x, sz - VILLAGE_CENTER.z);
      const sy = distC < 8.8 ? plazaTopY - 0.02 : groundHeight(sx, sz) + 0.04;
      const slab = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.78, 0.24, 7)), darkStoneMat);
      slab.position.set(sx, sy - 0.06, sz);
      slab.rotation.y = (sx + sz) * 0.37;
      slab.receiveShadow = true;
      group.add(slab);
    }
  }

  // 2. Central village hearth / brazier ring seated flush on the terrace.
  const hearthGroup = new THREE.Group();
  hearthGroup.name = 'Village hearth brazier';
  hearthGroup.position.set(VILLAGE_HEARTH.x, plazaTopY, VILLAGE_HEARTH.z);
  addBox(hearthGroup, unitCyl, darkStoneMat, 0, 0.28, 0, 1.32, 0.76, 1.32);
  addBox(hearthGroup, unitCyl, coalMat, 0, 0.62, 0, 0.92, 0.22, 0.92, false);
  const flameCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.46, 1.15, 7)), flameMat);
  flameCone.position.set(0, 1.1, 0);
  hearthGroup.add(flameCone);
  const hearthLight = new THREE.PointLight(0xffaa52, 2.2, 22, 1.4);
  hearthLight.position.set(0, 1.9, 0);
  hearthGroup.add(hearthLight);
  group.add(hearthGroup);
  circleColliders.push({ x: VILLAGE_HEARTH.x, z: VILLAGE_HEARTH.z, radius: VILLAGE_HEARTH.radius });

  const surfaceY = (x, z) => (
    Math.hypot(x - VILLAGE_CENTER.x, z - VILLAGE_CENTER.z) <= 9.35 ? plazaTopY : groundHeight(x, z)
  );

  // 3. Four wrought-iron village square lantern posts.
  for (const post of VILLAGE_LANTERNS) {
    const py = surfaceY(post.x, post.z);
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(post.x, py, post.z);
    addBox(lanternGroup, unitCyl, ironMat, 0, 1.65, 0, 0.075, 3.6, 0.075);
    addBox(lanternGroup, unitBox, ironMat, 0, 0.14, 0, 0.36, 0.44, 0.36);
    addBox(lanternGroup, unitBox, ironMat, 0, 3.38, 0.26, 0.06, 0.06, 0.56);
    const lampPivot = new THREE.Group();
    lampPivot.position.set(0, 3.36, 0.48);
    addBox(lampPivot, unitBox, lanternGlassMat, 0, -0.18, 0, 0.24, 0.3, 0.24, false);
    addBox(lampPivot, unitBox, ironMat, 0, -0.01, 0, 0.32, 0.05, 0.32, false);
    const light = new THREE.PointLight(0xffc97a, 0.9, 16, 1.5);
    light.position.set(0, -0.22, 0);
    lampPivot.add(light);
    lanternGroup.add(lampPivot);
    group.add(lanternGroup);
    lanternNodes.push({ pivot: lampPivot, light, x: post.x, z: post.z, phase: post.x * 0.41 + post.z * 0.23 });
    circleColliders.push({ x: post.x, z: post.z, radius: 0.28 });
  }

  // 4. Five weathered coastal cottages with stone plinths, covered porches, glowing windows, chimneys & smoke.
  for (const spec of VILLAGE_COTTAGES) {
    const cy = groundHeight(spec.x, spec.z);
    const cottageGroup = new THREE.Group();
    cottageGroup.name = spec.name;
    cottageGroup.position.set(spec.x, cy, spec.z);

    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.wallColor, roughness: 0.91 }));
    const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.88 }));
    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.roofColor, roughness: 0.86, metalness: 0.08 }));
    const winMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x3b484d, emissive: 0xffbe6d, emissiveIntensity: 0.15, roughness: 0.24, metalness: 0.1,
    }));
    windowMats.push({ mat: winMat, alwaysWarm: spec.alwaysSmoke, seed: spec.x * 0.17 + spec.z * 0.13 });

    // Stone plinth extends 2.4 m underground so no corner floats on meadow slope.
    addBox(cottageGroup, unitBox, stoneMat, 0, -0.95, 0, spec.width + 0.3, 2.5, spec.depth + 0.3);
    // Main walls.
    addBox(cottageGroup, unitBox, wallMat, 0, spec.height * 0.5 + 0.22, 0, spec.width, spec.height, spec.depth);
    // Roof aligned along longer horizontal axis.
    const ridgeAlongZ = spec.depth >= spec.width;
    const roof = createGableRoof(
      ridgeAlongZ ? spec.width : spec.depth,
      ridgeAlongZ ? spec.depth : spec.width,
      spec.roofPeak,
      roofMat,
      trimMat,
    );
    roof.position.y = spec.height + 0.18;
    if (!ridgeAlongZ) roof.rotation.y = Math.PI / 2;
    roof.traverse((node) => {
      if (node.isMesh && node.geometry) ownedGeos.push(node.geometry);
    });
    cottageGroup.add(roof);

    // Chimney + smoke puffs.
    const chimX = spec.chimney.x - spec.x;
    const chimZ = spec.chimney.z - spec.z;
    const chimTopY = spec.height + spec.roofPeak + 0.55;
    addBox(cottageGroup, unitBox, darkStoneMat, chimX, chimTopY * 0.5, chimZ, 0.72, chimTopY + 0.5, 0.72);
    addBox(cottageGroup, unitBox, stoneMat, chimX, chimTopY + 0.28, chimZ, 0.88, 0.16, 0.88);
    const puffs = [];
    for (let p = 0; p < SMOKE_COUNT_PER_CHIMNEY; p += 1) {
      const smokeMat = trackMat(new THREE.MeshBasicMaterial({
        color: 0xd8dad6, transparent: true, opacity: 0.18, depthWrite: false,
      }));
      const puff = new THREE.Mesh(smokeGeo, smokeMat);
      puff.visible = false;
      cottageGroup.add(puff);
      puffs.push({ mesh: puff, mat: smokeMat, offset: p / SMOKE_COUNT_PER_CHIMNEY });
    }
    smokeEntries.push({
      puffs,
      originX: chimX,
      originY: chimTopY + 0.42,
      originZ: chimZ,
      alwaysSmoke: spec.alwaysSmoke,
      phase: spec.x * 0.31 + spec.z * 0.19,
    });

    // Door, windows, and overhanging covered porch on the inward-facing side.
    const px = spec.porch.x - spec.x;
    const pz = spec.porch.z - spec.z;
    const pw = spec.porch.halfWidth * 2;
    const pd = spec.porch.halfDepth * 2;
    const isZFront = spec.front === 'south' || spec.front === 'north';
    const frontSign = spec.front === 'south' || spec.front === 'east' ? 1 : -1;

    // Porch deck & roof canopy.
    addBox(cottageGroup, unitBox, woodMat, px, 0.16, pz, pw, 0.36, pd);
    addBox(cottageGroup, unitBox, roofMat, px, 2.75, pz, pw + 0.25, 0.16, pd + 0.25);

    // Porch posts.
    const postOffsets = [-0.46, 0.46];
    for (const frac of postOffsets) {
      const ox = isZFront ? px + pw * frac : px + frontSign * (pd * 0.42);
      const oz = isZFront ? pz + frontSign * (pd * 0.42) : pz + pd * frac;
      addBox(cottageGroup, unitBox, darkWoodMat, ox, 1.48, oz, 0.16, 2.52, 0.16);
    }

    // Oak door, mullioned glowing windows, and warm porch lantern.
    if (isZFront) {
      const fz = frontSign * (spec.depth * 0.5 + 0.04);
      addBox(cottageGroup, unitBox, darkWoodMat, 0, 1.32, fz, 1.08, 2.18, 0.1);
      addBox(cottageGroup, unitBox, lanternGlassMat, 0.78, 1.98, fz + frontSign * 0.1, 0.14, 0.2, 0.14, false);
      for (const wx of [-2.05, 2.05]) {
        addBox(cottageGroup, unitBox, trimMat, wx, 1.9, fz, 1.08, 1.14, 0.06, false);
        addBox(cottageGroup, unitBox, winMat, wx, 1.9, fz + frontSign * 0.02, 0.9, 0.96, 0.05, false);
        addBox(cottageGroup, unitBox, trimMat, wx, 1.9, fz + frontSign * 0.05, 0.06, 0.96, 0.04, false);
        addBox(cottageGroup, unitBox, trimMat, wx, 1.9, fz + frontSign * 0.05, 0.9, 0.06, 0.04, false);
      }
      addBox(cottageGroup, unitBox, trimMat, 0, 1.95, -fz, 1.14, 1.1, 0.06, false);
      addBox(cottageGroup, unitBox, winMat, 0, 1.95, -fz - frontSign * 0.02, 0.98, 0.92, 0.05, false);
    } else {
      const fx = frontSign * (spec.width * 0.5 + 0.04);
      addBox(cottageGroup, unitBox, darkWoodMat, fx, 1.32, 0, 0.1, 2.18, 1.08);
      addBox(cottageGroup, unitBox, lanternGlassMat, fx + frontSign * 0.1, 1.98, 0.78, 0.14, 0.2, 0.14, false);
      for (const wz of [-2.05, 2.05]) {
        addBox(cottageGroup, unitBox, trimMat, fx, 1.9, wz, 0.06, 1.14, 1.08, false);
        addBox(cottageGroup, unitBox, winMat, fx + frontSign * 0.02, 1.9, wz, 0.05, 0.96, 0.9, false);
        addBox(cottageGroup, unitBox, trimMat, fx + frontSign * 0.05, 1.9, wz, 0.04, 0.96, 0.06, false);
        addBox(cottageGroup, unitBox, trimMat, fx + frontSign * 0.05, 1.9, wz, 0.04, 0.06, 0.9, false);
      }
      addBox(cottageGroup, unitBox, trimMat, -fx, 1.95, 0, 0.06, 1.1, 1.14, false);
      addBox(cottageGroup, unitBox, winMat, -fx - frontSign * 0.02, 1.95, 0, 0.05, 0.92, 0.98, false);
    }

    group.add(cottageGroup);
    wallBoxes.push({
      x: spec.x, z: spec.z,
      halfWidth: spec.width * 0.5 + 0.12,
      halfDepth: spec.depth * 0.5 + 0.12,
    });
    shelters.push({
      x: spec.porch.x, z: spec.porch.z,
      halfWidth: spec.porch.halfWidth,
      halfDepth: spec.porch.halfDepth,
    });
  }

  // 5. Covered market stall awning (acts as rain shelter in the square!).
  const awningY = groundHeight(VILLAGE_AWNING.x, VILLAGE_AWNING.z);
  const awning = new THREE.Group();
  awning.name = 'Village market awning';
  awning.position.set(VILLAGE_AWNING.x, awningY, VILLAGE_AWNING.z);
  for (const sx of [-1.9, 1.9]) {
    for (const sz of [-1.3, 1.3]) {
      addBox(awning, unitBox, darkWoodMat, sx, 1.35, sz, 0.13, 2.75, 0.13);
    }
  }
  const canvasRoof = addBox(awning, unitBox, clothMat, 0, 2.74, 0, 4.5, 0.12, 3.3);
  canvasRoof.rotation.x = 0.06;
  addBox(awning, unitBox, woodMat, -1.25, 0.45, 0.95, 1.05, 0.85, 0.72);
  addBox(awning, unitBox, darkWoodMat, 1.2, 0.38, 0.95, 0.92, 0.72, 0.68);
  group.add(awning);
  shelters.push({
    x: VILLAGE_AWNING.x, z: VILLAGE_AWNING.z,
    halfWidth: VILLAGE_AWNING.halfWidth,
    halfDepth: VILLAGE_AWNING.halfDepth,
  });
  circleColliders.push({ x: VILLAGE_AWNING.x - 1.25, z: VILLAGE_AWNING.z + 0.95, radius: 0.52 });
  circleColliders.push({ x: VILLAGE_AWNING.x + 1.2, z: VILLAGE_AWNING.z + 0.95, radius: 0.48 });

  // 6. Village work props: herb beds, woodpile, fish drying rack, notice board, benches.
  const herbG = new THREE.Group();
  herbG.position.set(VILLAGE_PROPS.herbs.x, groundHeight(VILLAGE_PROPS.herbs.x, VILLAGE_PROPS.herbs.z), VILLAGE_PROPS.herbs.z);
  addBox(herbG, unitBox, woodMat, 0, 0.2, 0, 2.2, 0.42, 1.4);
  addBox(herbG, unitBox, herbMat, 0, 0.44, 0, 1.9, 0.14, 1.1);
  group.add(herbG);
  circleColliders.push(VILLAGE_PROPS.herbs);

  const woodG = new THREE.Group();
  woodG.position.set(VILLAGE_PROPS.woodpile.x, groundHeight(VILLAGE_PROPS.woodpile.x, VILLAGE_PROPS.woodpile.z), VILLAGE_PROPS.woodpile.z);
  addBox(woodG, unitBox, darkWoodMat, 0, 0.42, 0, 2.0, 0.85, 1.0);
  addBox(woodG, unitCyl, woodMat, -0.4, 0.92, 0, 0.18, 0.9, 0.18).rotation.z = Math.PI / 2;
  addBox(woodG, unitCyl, woodMat, 0.35, 0.92, 0.12, 0.16, 0.85, 0.16).rotation.z = Math.PI / 2;
  group.add(woodG);
  circleColliders.push(VILLAGE_PROPS.woodpile);

  const rackG = new THREE.Group();
  rackG.position.set(VILLAGE_PROPS.fishRack.x, groundHeight(VILLAGE_PROPS.fishRack.x, VILLAGE_PROPS.fishRack.z), VILLAGE_PROPS.fishRack.z);
  addBox(rackG, unitBox, darkWoodMat, -0.95, 1.05, 0, 0.12, 2.2, 0.12);
  addBox(rackG, unitBox, darkWoodMat, 0.95, 1.05, 0, 0.12, 2.2, 0.12);
  addBox(rackG, unitBox, woodMat, 0, 1.95, 0, 2.2, 0.1, 0.1);
  addBox(rackG, unitBox, ropeMat, 0, 1.35, 0, 1.85, 1.05, 0.06, false);
  group.add(rackG);
  circleColliders.push(VILLAGE_PROPS.fishRack);

  const boardG = new THREE.Group();
  boardG.position.set(VILLAGE_PROPS.noticeBoard.x, surfaceY(VILLAGE_PROPS.noticeBoard.x, VILLAGE_PROPS.noticeBoard.z), VILLAGE_PROPS.noticeBoard.z);
  boardG.rotation.y = Math.PI / 2;
  addBox(boardG, unitBox, darkWoodMat, -0.55, 0.95, 0, 0.1, 2.0, 0.1);
  addBox(boardG, unitBox, darkWoodMat, 0.55, 0.95, 0, 0.1, 2.0, 0.1);
  addBox(boardG, unitBox, woodMat, 0, 1.55, 0, 1.32, 0.9, 0.1);
  addBox(boardG, unitBox, ropeMat, -0.25, 1.62, 0.07, 0.34, 0.4, 0.02, false);
  addBox(boardG, unitBox, ropeMat, 0.22, 1.48, 0.07, 0.38, 0.32, 0.02, false);
  group.add(boardG);
  circleColliders.push(VILLAGE_PROPS.noticeBoard);

  for (const [benchKey, yaw] of [['benchSw', -Math.PI * 0.22], ['benchNe', Math.PI * 0.78]]) {
    const spec = VILLAGE_PROPS[benchKey];
    const bG = new THREE.Group();
    bG.position.set(spec.x, surfaceY(spec.x, spec.z), spec.z);
    bG.rotation.y = yaw;
    addBox(bG, unitBox, woodMat, 0, 0.48, 0, 1.65, 0.1, 0.52);
    addBox(bG, unitBox, darkWoodMat, -0.68, 0.24, 0, 0.12, 0.48, 0.44);
    addBox(bG, unitBox, darkWoodMat, 0.68, 0.24, 0, 0.12, 0.48, 0.44);
    group.add(bG);
    circleColliders.push(spec);
  }

  // 7. Living villagers reusing bundled MakeHuman rigs, with routine + weather AI.
  const villagers = VILLAGE_RESIDENTS.map((def, index) => {
    const initial = resolveVillagerRoutine(def, { hour: 16.5, weather: 'mist' });
    return {
      ...def,
      kind: 'villager',
      index,
      x: initial.target.x,
      z: initial.target.z,
      baseY: surfaceY(initial.target.x, initial.target.z) + 0.02,
      heading: Math.atan2(VILLAGE_CENTER.x - initial.target.x, VILLAGE_CENTER.z - initial.target.z),
      walkPhase: index * 1.37,
      activity: initial.activity,
      activityLabel: initial.label,
      indoors: initial.indoors,
      sheltered: initial.sheltered,
      carryingLantern: initial.carryingLantern,
      hunch: initial.hunch,
      root: null,
      handLantern: null,
      meshParts: null,
      shadowsActive: true,
    };
  });

  const gltfLoader = new GLTFLoader();
  const models = new Map();
  const requested = new Set();
  let disposed = false;

  function disposeModelSource(source) {
    const resources = new Set();
    source.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.skeleton) resources.add(obj.skeleton);
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (!mat) continue;
        resources.add(mat);
        for (const val of Object.values(mat)) if (val?.isTexture) resources.add(val);
      }
    });
    for (const res of resources) res.dispose?.();
  }

  async function loadModel(modelId) {
    if (requested.has(modelId)) return;
    requested.add(modelId);
    try {
      const { scene: source } = await gltfLoader.loadAsync(`/assets/${modelId}.glb`);
      if (disposed) { disposeModelSource(source); return; }
      models.set(modelId, source);
      for (const villager of villagers) {
        if (villager.model !== modelId) continue;
        const root = new THREE.Group();
        root.name = `Villager ${villager.name}`;
        root.position.set(villager.x, villager.baseY, villager.z);
        root.rotation.order = 'YXZ';
        root.rotation.y = villager.heading;
        const char = cloneSkeleton(source);
        const meshParts = [];
        char.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true;
          obj.receiveShadow = false;
          meshParts.push(obj);
        });
        root.add(char);

        // Attach a warm hand lantern shown when patrolling at dusk, night, or storm.
        const handLantern = new THREE.Group();
        handLantern.position.set(0.32, 0.92, 0.28);
        addBox(handLantern, unitBox, ironMat, 0, 0.14, 0, 0.16, 0.04, 0.16, false);
        addBox(handLantern, unitBox, lanternGlassMat, 0, 0, 0, 0.13, 0.22, 0.13, false);
        const handLight = new THREE.PointLight(0xffc97a, 1.15, 11, 1.5);
        handLantern.add(handLight);
        handLantern.visible = villager.carryingLantern;
        root.add(handLantern);

        root.visible = !villager.indoors;
        group.add(root);
        villager.root = root;
        villager.handLantern = handLantern;
        villager.meshParts = meshParts;
        villager.shadowsActive = true;
      }
    } catch (error) {
      console.warn(`Could not load village resident model ${modelId}`, error);
    }
  }

  function update(dt = 0, elapsed = 0, {
    weather = 'mist',
    climate = null,
    cameraX = VILLAGE_CENTER.x,
    cameraZ = VILLAGE_CENTER.z,
    playerX = cameraX,
    playerZ = cameraZ,
  } = {}) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const hour = Number.isFinite(climate?.hour) ? climate.hour : 16.5;
    const night = clamp(Number(climate?.night ?? 0), 0, 1);
    const twilight = clamp(Number(climate?.twilight ?? 0), 0, 1);
    const windSpeed = Number.isFinite(climate?.windSpeed) ? climate.windSpeed : 5;
    const windDirX = Number.isFinite(climate?.windDirection?.x) ? climate.windDirection.x : 0.7;
    const windDirZ = Number.isFinite(climate?.windDirection?.z) ? climate.windDirection.z : -0.7;
    const storm = weather === 'storm';
    const rain = weather === 'rain' || storm;

    const dxCenter = cameraX - VILLAGE_CENTER.x;
    const dzCenter = cameraZ - VILLAGE_CENTER.z;
    const distSqCenter = dxCenter * dxCenter + dzCenter * dzCenter;
    const warmFactor = clamp(night + twilight * 0.75 + (storm ? 0.55 : rain ? 0.25 : 0), 0, 1.2);

    // Brazier flame flicker & distance light culling.
    const flicker = 0.88 + 0.12 * Math.sin(elapsed * 7.8) + (storm ? 0.14 * Math.sin(elapsed * 19.3) : 0);
    hearthLight.intensity = distSqCenter < HEARTH_LIGHT_DISTANCE_SQ
      ? (1.4 + warmFactor * 1.65) * flicker : 0;
    flameCone.scale.set(0.88 + (storm ? 0.22 : 0.08) * Math.sin(elapsed * 9.5), 0.9 + 0.24 * Math.sin(elapsed * 11.2), 0.88 + 0.08 * Math.cos(elapsed * 8.1));
    flameCone.rotation.z = windDirX * clamp(windSpeed / 40, 0, 0.38);
    flameCone.rotation.x = -windDirZ * clamp(windSpeed / 40, 0, 0.38);
    coalMat.emissiveIntensity = 1.0 + warmFactor * 0.75 + 0.2 * Math.sin(elapsed * 5.2);

    // Village street lanterns illuminate warmly at dusk/night/storm and sway in wind.
    const swayAmp = clamp(windSpeed / 32, 0.02, 0.26);
    for (let i = 0; i < lanternNodes.length; i += 1) {
      const node = lanternNodes[i];
      const swing = Math.sin(elapsed * (1.8 + windSpeed * 0.06) + node.phase) * swayAmp;
      node.pivot.rotation.z = swing * windDirX;
      node.pivot.rotation.x = -swing * windDirZ;
      const on = warmFactor > 0.18;
      node.light.intensity = on && distSqCenter < HEARTH_LIGHT_DISTANCE_SQ
        ? warmFactor * (1.25 + 0.08 * Math.sin(elapsed * 6.4 + node.phase)) : 0;
    }
    lanternGlassMat.emissiveIntensity = warmFactor > 0.18 ? 0.7 + warmFactor * 0.85 : 0.12;

    // Cottage windows glow warmly after dusk, during rain/storm, or softly for bakery.
    for (let i = 0; i < windowMats.length; i += 1) {
      const w = windowMats[i];
      const dimSleep = hour >= 23.5 || hour < 5.2 ? 0.28 : 1;
      const glow = (w.alwaysWarm ? 0.35 : 0.08) + warmFactor * 0.95 * dimSleep;
      w.mat.emissiveIntensity = glow + 0.04 * Math.sin(elapsed * 3.1 + w.seed);
    }

    // Chimney smoke puffs bend with wind direction and thicken at dawn/dusk/night/cold rain.
    const smokeActive = distSqCenter < 155 * 155;
    for (let i = 0; i < smokeEntries.length; i += 1) {
      const entry = smokeEntries[i];
      const lit = entry.alwaysSmoke || warmFactor > 0.22 || rain || hour < 8.5;
      for (let p = 0; p < entry.puffs.length; p += 1) {
        const puff = entry.puffs[p];
        if (!smokeActive || !lit) { puff.mesh.visible = false; continue; }
        const life = positiveMod(elapsed * 0.22 + puff.offset + entry.phase * 0.1, 1);
        const drift = life * (1.6 + windSpeed * 0.24);
        puff.mesh.visible = true;
        puff.mesh.position.set(
          entry.originX + windDirX * drift + Math.sin(elapsed * 1.4 + p) * 0.14 * life,
          entry.originY + life * 4.4,
          entry.originZ + windDirZ * drift + Math.cos(elapsed * 1.2 + p) * 0.14 * life,
        );
        const scale = 0.75 + life * 2.25;
        puff.mesh.scale.setScalar(scale);
        puff.mat.opacity = Math.sin(life * Math.PI) * (storm ? 0.18 : 0.28);
      }
    }

    // Update each villager's daily routine, weather reaction, animation, and rig culling.
    for (let i = 0; i < villagers.length; i += 1) {
      const v = villagers[i];
      const plan = resolveVillagerRoutine(v, { hour, weather, windSpeed });
      v.activity = plan.activity;
      v.activityLabel = plan.label;
      v.sheltered = plan.sheltered;
      v.carryingLantern = plan.carryingLantern;
      v.hunch = plan.hunch;

      const tx = plan.target.x;
      const tz = plan.target.z;
      const dx = tx - v.x;
      const dz = tz - v.z;
      const dist = Math.hypot(dx, dz);
      let moving = false;
      if (dist > 0.35 && step > 0) {
        const travel = Math.min(dist, plan.speed * step);
        v.x += (dx / dist) * travel;
        v.z += (dz / dist) * travel;
        v.baseY = surfaceY(v.x, v.z) + 0.02;
        const desiredHeading = Math.atan2(dx, dz);
        v.heading += angleDelta(desiredHeading, v.heading) * clamp(step * 4.5, 0, 1);
        v.walkPhase += travel * 3.1;
        moving = true;
      } else if (dist <= 0.6) {
        const pDx = playerX - v.x;
        const pDz = playerZ - v.z;
        const facePlayer = pDx * pDx + pDz * pDz < 7.5 * 7.5;
        const aimX = facePlayer ? playerX : VILLAGE_CENTER.x;
        const aimZ = facePlayer ? playerZ : VILLAGE_CENTER.z;
        const faceHeading = Math.atan2(aimX - v.x, aimZ - v.z);
        v.heading += angleDelta(faceHeading, v.heading) * clamp(step * 2.2, 0, 1);
      }

      // Only hide indoors once they actually reach the cottage doorway.
      v.indoors = plan.indoors && dist < 1.25;

      const camDx = cameraX - v.x;
      const camDz = cameraZ - v.z;
      const camDistSq = camDx * camDx + camDz * camDz;
      if (!v.root) {
        if (loadModels && camDistSq < RIG_LOAD_DISTANCE_SQ) void loadModel(v.model);
        continue;
      }

      const visible = !v.indoors && camDistSq < CULL_DISTANCE_SQ;
      v.root.visible = visible;
      if (!visible) continue;

      const shadow = camDistSq < SHADOW_DISTANCE_SQ;
      if (shadow !== v.shadowsActive) {
        v.shadowsActive = shadow;
        for (let m = 0; m < v.meshParts.length; m += 1) {
          v.meshParts[m].castShadow = shadow;
        }
      }
      if (v.handLantern) v.handLantern.visible = v.carryingLantern;

      const bob = moving ? Math.abs(Math.sin(v.walkPhase)) * 0.045 : Math.sin(elapsed * 1.6 + v.index) * 0.012;
      v.root.position.set(v.x, v.baseY + bob, v.z);
      v.root.rotation.y = v.heading;
      v.root.rotation.x = v.hunch + (moving ? 0.025 : 0);
      v.root.rotation.z = moving ? Math.sin(v.walkPhase) * 0.032 : 0;
    }
  }

  function blocksMove(x, z, radius = 0.35) {
    for (let i = 0; i < wallBoxes.length; i += 1) {
      const box = wallBoxes[i];
      if (Math.abs(x - box.x) < box.halfWidth + radius
        && Math.abs(z - box.z) < box.halfDepth + radius) return true;
    }
    for (let i = 0; i < circleColliders.length; i += 1) {
      const col = circleColliders[i];
      const dx = x - col.x;
      const dz = z - col.z;
      const limit = col.radius + radius;
      if (dx * dx + dz * dz < limit * limit) return true;
    }
    return false;
  }

  function collides(x, z, radius = 0.35) {
    if (blocksMove(x, z, radius)) return true;
    for (let i = 0; i < villagers.length; i += 1) {
      const v = villagers[i];
      if (v.indoors) continue;
      const dx = x - v.x;
      const dz = z - v.z;
      const limit = 0.42 + radius;
      if (dx * dx + dz * dz < limit * limit) return true;
    }
    return false;
  }

  function nearestPerson(x, z) {
    let best = null;
    let bestDist = TALK_RADIUS;
    for (let i = 0; i < villagers.length; i += 1) {
      const v = villagers[i];
      if (v.indoors) continue;
      const dist = Math.hypot(x - v.x, z - v.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = { ...v, distance: dist };
      }
    }
    return best;
  }

  function getState() {
    return {
      center: VILLAGE_CENTER,
      cottageCount: VILLAGE_COTTAGES.length,
      outdoorCount: villagers.filter((v) => !v.indoors).length,
      villagers: villagers.map((v) => ({
        id: v.id, name: v.name, role: v.role,
        x: Number(v.x.toFixed(2)), z: Number(v.z.toFixed(2)),
        activity: v.activity, label: v.activityLabel,
        indoors: v.indoors, sheltered: v.sheltered,
        carryingLantern: v.carryingLantern,
      })),
    };
  }

  function dispose() {
    disposed = true;
    scene.remove(group);
    for (const geo of ownedGeos) geo.dispose();
    for (const mat of ownedMats) mat.dispose();
    for (const source of models.values()) disposeModelSource(source);
    models.clear();
  }

  update(0, 0, { weather: 'mist', climate: { hour: 16.5, night: 0, twilight: 0.2, windSpeed: 5 } });

  return {
    group,
    cottages: VILLAGE_COTTAGES,
    shelters,
    residents: villagers,
    lanterns: VILLAGE_LANTERNS,
    hearth: VILLAGE_HEARTH,
    update,
    collides,
    blocksMove,
    nearestPerson,
    getState,
    dispose,
  };
}
