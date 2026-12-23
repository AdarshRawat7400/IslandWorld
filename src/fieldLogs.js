import * as THREE from 'three';

// Original Greywake Island field logs placed beside existing landmarks.
// Coordinates sit clear of building footprints, road centers, and resident spots.
export const FIELD_LOG_STORAGE_KEY = 'greywake-field-logs-v1';

export const FIELD_LOGS = Object.freeze([
  Object.freeze({
    id: 'harbor_slip',
    code: 'LOG 01',
    siteId: 'landing',
    siteName: 'South Landing',
    title: 'Harbor Master’s Slip',
    date: '14 OCTOBER · 06:10',
    author: 'R. Halvorsen, Harbor Clerk',
    x: -3.8,
    z: 268.2,
    excerpt: 'Mail launch delayed a second morning. Fog bank closed past the outer buoy before dawn.',
    body: [
      'Two crates marked for the Survey Archive arrived without a shipper’s bill. Both are oilcloth-wrapped and heavier than paper.',
      'The ferry captain refused to drop anchor inside the sounder line. He swore the horn answered from the west headland four seconds early, before our own blast cleared the cove.',
      'If the wind backs west before dusk, lash the north skiff and leave the pier lantern lit until the morning tide turns.',
    ],
  }),
  Object.freeze({
    id: 'lodge_ledger',
    code: 'LOG 02',
    siteId: 'lodge',
    siteName: 'Keeper’s Lodge',
    title: 'Night Ledger',
    date: '16 OCTOBER · 23:40',
    author: 'I. Mercer, Caretaker',
    x: -82.5,
    z: 194.2,
    excerpt: 'Coal stove banked low; rain running hard off the south eaves. Guest room three left unlocked.',
    body: [
      'The upstairs shutters rattled all evening even with the brass hooks set. Around eleven, someone walked the gravel bend toward the Detention Annex carrying no lamp.',
      'Checked the spare boots by the door at midnight. One pair was still wet with black inlet silt—the kind that only collects north of the jetty.',
      'Left tea on the hob for the signal watch, though nobody signed out for the ridge shift.',
    ],
  }),
  Object.freeze({
    id: 'annex_memo',
    code: 'LOG 03',
    siteId: 'prison',
    siteName: 'Detention Annex',
    title: 'Holding Wing Memorandum',
    date: '18 OCTOBER · 02:15',
    author: 'Duty Sergeant, Night Watch',
    x: -72.0,
    z: 108.5,
    excerpt: 'Keep corridor bulbs at half voltage whenever the pump house generator drops frequency.',
    body: [
      'Three separate residents reported hearing the offshore buoy bell directly through the north masonry wall, though the sea wind was blowing offshore at twelve knots.',
      'The east gate latch sticks after heavy salt spray. Log every key transfer in pencil—ink smears before the shift book dries.',
      'Do not open the closed wing cells without a mainland warrant counter-signed by the archive clerk.',
    ],
  }),
  Object.freeze({
    id: 'archive_chart',
    code: 'LOG 04',
    siteId: 'archive',
    siteName: 'Survey Archive',
    title: 'Disputed Chart · Sheet IV',
    date: '20 OCTOBER · 15:22',
    author: 'E. Ward, Archive Clerk',
    x: -160.5,
    z: 69.8,
    excerpt: 'Two coastline soundings drawn twelve years apart disagree by nearly forty fathoms off the west cliff.',
    body: [
      'Compared the 1942 hydrographic plate against the new mainland print. The inland lake sits slightly higher on our local tracing, and the service tunnel spur is crossed out in blue wax pencil.',
      'Someone trimmed the margin notes from folio seven before it returned from the lodge.',
      'I locked the originals in the dry cabinet. If the fog settles over the plateau again, check the stake bearings on West Headland before trusting any printed line.',
    ],
  }),
  Object.freeze({
    id: 'lighthouse_note',
    code: 'LOG 05',
    siteId: 'main_lighthouse',
    siteName: 'West Headland Lighthouse',
    title: 'Lens Keeper’s Note',
    date: '21 OCTOBER · 04:05',
    author: 'W. Callaghan, Relief Keeper',
    x: -258.5,
    z: -134.5,
    excerpt: 'Fresnel clockwork runs true at 10.5 seconds per sweep. Glass cleared twice of salt mist.',
    body: [
      'When the beam turns across the low water during a squall, it throws the shadow of the rail straight back against the fog like a second tower standing further out.',
      'Two nights running I saw a pale deck lamp holding steady beyond the offshore rock—no running lights, no bell, gone the moment the beam swung south again.',
      'Keep the brass oil reservoir topped. Darkness comes fast off the western bank.',
    ],
  }),
  Object.freeze({
    id: 'signal_transmission',
    code: 'LOG 06',
    siteId: 'tower',
    siteName: 'Signal Tower',
    title: 'Unlogged Transmission',
    date: '22 OCTOBER · 01:48',
    author: 'J. Rennie, Signal Keeper',
    x: 63.5,
    z: -219.5,
    excerpt: 'Three-note carrier tone repeats every seventy seconds across the standby channel.',
    body: [
      'Mainland weather closed early tonight, yet the tower needle keeps nudging upward whenever lightning clears the northern clouds.',
      'Tried answering on the harbour frequency. The hiss dropped dead for half a minute, then returned with a faint tapping rhythm like rain against a tin horn.',
      'Entered the timestamp twice on the blotter. Both entries read the exact same minute even though my watch had clearly moved forward.',
    ],
  }),
  Object.freeze({
    id: 'radio_index',
    code: 'LOG 07',
    siteId: 'radio',
    siteName: 'Radio House',
    title: 'Operator’s Tape Index',
    date: '23 OCTOBER · 19:30',
    author: 'O. Pike, Radio Technician',
    x: 140.5,
    z: -45.5,
    excerpt: 'Reel 09 spliced at the two-minute mark. Static hum masks the northern forecast.',
    body: [
      'The aerial picks up clear mainland music right before a cold front hits, then swallows every voice beneath salt arc and gale noise.',
      'Marked down a faint voice reading tide heights for a harbor that isn’t on any county list. Could be skip interference from far south, could be a bad ground lead in the floor.',
      'Disconnected the auxiliary horn after midnight. The house stays quieter without it humming through the floorboards.',
    ],
  }),
  Object.freeze({
    id: 'pump_gauge',
    code: 'LOG 08',
    siteId: 'pump',
    siteName: 'Pump House',
    title: 'Drainage Gauge Sheet',
    date: '24 OCTOBER · 08:15',
    author: 'D. Kowalski, Mechanic',
    x: 132.5,
    z: 140.5,
    excerpt: 'Low-room pressure rose three inches overnight despite an ebb tide on both coves.',
    body: [
      'Primed the secondary piston at six. The runoff ran colder than rain and smelled faintly of iron and peat from the inland basin.',
      'The hatch beside the service tunnel had condensation beaded on the inside rim. Checked the bolts twice—tight from our side.',
      'Leaving the generator humming until the pressure line drops back below green.',
    ],
  }),
  Object.freeze({
    id: 'jetty_card',
    code: 'LOG 09',
    siteId: 'north_jetty',
    siteName: 'North Inlet Jetty',
    title: 'Inlet Tide Card',
    date: '25 OCTOBER · 05:50',
    author: 'N. Greer, Jetty Hand',
    x: -62.0,
    z: -304.5,
    excerpt: 'High water peaked twenty minutes ahead of the almanac. Whitecaps inside the narrow cut.',
    body: [
      'A grey timber skiff washed into the mooring pilings before sunrise. No oars, no nameboard, painter rope cut clean with a sharp knife.',
      'Checked with Tamsin at South Landing over the line—she swears every island boat was accounted for before the storm closed in.',
      'Tied it off tight beside the jetty rail. Somebody will have to explain which shore it drifted from once the fog breaks.',
    ],
  }),
]);

export function loadDiscoveredLogs(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(FIELD_LOG_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    const validIds = new Set(FIELD_LOGS.map((entry) => entry.id));
    return new Set(parsed.filter((id) => typeof id === 'string' && validIds.has(id)));
  } catch {
    return new Set();
  }
}

export function saveDiscoveredLogs(discoveredSet, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(FIELD_LOG_STORAGE_KEY, JSON.stringify([...discoveredSet]));
    return true;
  } catch {
    return false;
  }
}

/** Pure tracker for unit testing discovery progress without Three.js or DOM. */
export function createFieldLogTracker(storage = globalThis.localStorage) {
  const discovered = loadDiscoveredLogs(storage);
  return {
    get discovered() { return discovered; },
    get count() { return discovered.size; },
    get total() { return FIELD_LOGS.length; },
    get isComplete() { return discovered.size >= FIELD_LOGS.length; },
    has(id) { return discovered.has(id); },
    markRead(id) {
      if (!FIELD_LOGS.some((entry) => entry.id === id)) return false;
      const isNew = !discovered.has(id);
      if (isNew) {
        discovered.add(id);
        saveDiscoveredLogs(discovered, storage);
      }
      return isNew;
    },
    reset() {
      discovered.clear();
      saveDiscoveredLogs(discovered, storage);
      return true;
    },
    nearby(x, z, maxDistance = 3.2) {
      let best = null;
      let bestDist = maxDistance;
      for (const entry of FIELD_LOGS) {
        const dist = Math.hypot(entry.x - x, entry.z - z);
        if (dist <= bestDist) {
          bestDist = dist;
          best = entry;
        }
      }
      return best ? { log: best, distance: bestDist } : null;
    },
  };
}

/**
 * Places subtle weathered dossier posts with warm pulsing lantern beacons in the
 * 3D island scene so logs are readable in daylight, mist, and stormy night.
 */
export function createFieldLogWorld(scene, groundHeight, { storage = globalThis.localStorage } = {}) {
  const tracker = createFieldLogTracker(storage);
  const group = new THREE.Group();
  group.name = 'Greywake field logs';
  scene.add(group);

  const postGeo = new THREE.CylinderGeometry(0.055, 0.07, 1.05, 6);
  const boxGeo = new THREE.BoxGeometry(0.42, 0.14, 0.3);
  const folioGeo = new THREE.BoxGeometry(0.28, 0.045, 0.2);
  const beaconGeo = new THREE.OctahedronGeometry(0.095, 0);
  const ringGeo = new THREE.RingGeometry(0.28, 0.34, 24);
  ringGeo.rotateX(-Math.PI / 2);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b352d, roughness: 0.9, metalness: 0.08 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x4b4135, roughness: 0.78, metalness: 0.28 });
  const folioMat = new THREE.MeshStandardMaterial({ color: 0xd9c8a2, roughness: 0.85, metalness: 0.02 });
  const unreadBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xf4cf84, transparent: true, opacity: 0.92, depthWrite: false,
  });
  const readBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x7ca2a6, transparent: true, opacity: 0.48, depthWrite: false,
  });
  const unreadRingMat = new THREE.MeshBasicMaterial({
    color: 0xe8c47a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
  });
  const readRingMat = new THREE.MeshBasicMaterial({
    color: 0x6f9498, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false,
  });

  const markers = FIELD_LOGS.map((log, index) => {
    const y = groundHeight(log.x, log.z);
    const root = new THREE.Group();
    root.name = `FieldLog:${log.id}`;
    root.position.set(log.x, y, log.z);

    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.525;
    post.castShadow = true;
    root.add(post);

    const box = new THREE.Mesh(boxGeo, boxMat);
    box.position.y = 1.07;
    box.rotation.y = (index * 0.7) % (Math.PI * 2);
    box.castShadow = true;
    root.add(box);

    const folio = new THREE.Mesh(folioGeo, folioMat);
    folio.position.y = 1.16;
    folio.rotation.y = box.rotation.y + 0.18;
    root.add(folio);

    const discovered = tracker.has(log.id);
    const beacon = new THREE.Mesh(beaconGeo, discovered ? readBeaconMat : unreadBeaconMat);
    beacon.position.y = 1.56;
    root.add(beacon);

    const ring = new THREE.Mesh(ringGeo, discovered ? readRingMat : unreadRingMat);
    ring.position.y = 0.06;
    root.add(ring);

    group.add(root);
    return { log, root, beacon, ring, phase: index * 1.13, baseY: y };
  });

  function syncMarkerMaterials() {
    for (const marker of markers) {
      const read = tracker.has(marker.log.id);
      marker.beacon.material = read ? readBeaconMat : unreadBeaconMat;
      marker.ring.material = read ? readRingMat : unreadRingMat;
    }
  }

  function update(elapsed = 0, camera = null) {
    const camX = camera?.position?.x ?? 0;
    const camZ = camera?.position?.z ?? 0;
    for (const marker of markers) {
      const distSq = (marker.log.x - camX) ** 2 + (marker.log.z - camZ) ** 2;
      const inRange = distSq < 210 * 210;
      marker.root.visible = inRange;
      if (!inRange) continue;
      const read = tracker.has(marker.log.id);
      const bob = Math.sin(elapsed * (read ? 1.1 : 2.3) + marker.phase);
      marker.beacon.position.y = (read ? 1.48 : 1.58) + bob * 0.075;
      marker.beacon.rotation.y = elapsed * (read ? 0.5 : 1.25) + marker.phase;
      const pulse = read ? 1 : 0.92 + Math.sin(elapsed * 2.8 + marker.phase) * 0.18;
      marker.ring.scale.setScalar(pulse);
      marker.beacon.visible = distSq < 190 * 190;
    }
  }

  function markRead(id) {
    const isNew = tracker.markRead(id);
    if (isNew) syncMarkerMaterials();
    return isNew;
  }

  function reset() {
    tracker.reset();
    syncMarkerMaterials();
    return true;
  }

  function dispose() {
    scene.remove(group);
    postGeo.dispose();
    boxGeo.dispose();
    folioGeo.dispose();
    beaconGeo.dispose();
    ringGeo.dispose();
    postMat.dispose();
    boxMat.dispose();
    folioMat.dispose();
    unreadBeaconMat.dispose();
    readBeaconMat.dispose();
    unreadRingMat.dispose();
    readRingMat.dispose();
  }

  return {
    logs: FIELD_LOGS,
    get discovered() { return tracker.discovered; },
    get count() { return tracker.count; },
    get total() { return tracker.total; },
    get isComplete() { return tracker.isComplete; },
    has: (id) => tracker.has(id),
    nearby: (x, z, maxDistance = 3.2) => tracker.nearby(x, z, maxDistance),
    markRead,
    reset,
    update,
    dispose,
  };
}
