// Minimal diegetic brass horizon compass matching Island World's coordinate convention:
// +X is East, -Z is North, yaw=0 faces North, positive yaw rotates left (counter-clockwise).

const CARDINALS = Object.freeze([
  { label: 'N', deg: 0 },
  { label: 'NE', deg: 45 },
  { label: 'E', deg: 90 },
  { label: 'SE', deg: 135 },
  { label: 'S', deg: 180 },
  { label: 'SW', deg: 225 },
  { label: 'W', deg: 270 },
  { label: 'NW', deg: 315 },
]);

const FIELD_HALF_DEG = 68;
const positiveMod = (value, modulus) => ((value % modulus) + modulus) % modulus;
const wrapDeltaDeg = (target, heading) => ((target - heading + 540) % 360) - 180;

export function headingDegreesFromYaw(yaw = 0) {
  const numeric = Number.isFinite(yaw) ? yaw : 0;
  return positiveMod((-numeric * 180) / Math.PI, 360);
}

export function bearingDegreesTo(fromX, fromZ, toX, toZ) {
  const rad = Math.atan2(toX - fromX, -(toZ - fromZ));
  return positiveMod((rad * 180) / Math.PI, 360);
}

export function cardinalLabelForHeading(deg) {
  const idx = Math.round(positiveMod(deg, 360) / 45) % 8;
  return CARDINALS[idx].label;
}

/** Pure layout computation for compass ticks, undiscovered log markers, and active waypoint. */
export function computeCompassLayout({
  yaw = 0,
  x = 0,
  z = 0,
  logs = [],
  discovered = null,
  waypoint = null,
  maxLogDistance = 240,
} = {}) {
  const heading = headingDegreesFromYaw(yaw);
  const ticks = [];
  for (const item of CARDINALS) {
    const delta = wrapDeltaDeg(item.deg, heading);
    if (Math.abs(delta) <= FIELD_HALF_DEG) {
      ticks.push({
        label: item.label,
        major: item.label.length === 1,
        offsetPct: 50 + (delta / FIELD_HALF_DEG) * 48,
      });
    }
  }
  const minorTicks = [];
  for (let deg = 0; deg < 360; deg += 15) {
    if (deg % 45 === 0) continue;
    const delta = wrapDeltaDeg(deg, heading);
    if (Math.abs(delta) <= FIELD_HALF_DEG) {
      minorTicks.push({ deg, offsetPct: 50 + (delta / FIELD_HALF_DEG) * 48 });
    }
  }
  const markers = [];
  for (const log of logs) {
    if (discovered?.has?.(log.id)) continue;
    const dist = Math.hypot(log.x - x, log.z - z);
    if (dist > maxLogDistance) continue;
    const bearing = bearingDegreesTo(x, z, log.x, log.z);
    const delta = wrapDeltaDeg(bearing, heading);
    if (Math.abs(delta) <= FIELD_HALF_DEG) {
      markers.push({
        id: log.id,
        distance: Math.round(dist),
        offsetPct: 50 + (delta / FIELD_HALF_DEG) * 48,
        near: dist < 45,
      });
    }
  }
  let pin = null;
  if (waypoint && Number.isFinite(waypoint.x) && Number.isFinite(waypoint.z)) {
    const dist = Math.hypot(waypoint.x - x, waypoint.z - z);
    const bearing = bearingDegreesTo(x, z, waypoint.x, waypoint.z);
    const delta = wrapDeltaDeg(bearing, heading);
    pin = {
      label: waypoint.label || 'PIN',
      distance: Math.round(dist),
      clamped: Math.abs(delta) > FIELD_HALF_DEG,
      offsetPct: 50 + (Math.max(-FIELD_HALF_DEG, Math.min(FIELD_HALF_DEG, delta)) / FIELD_HALF_DEG) * 48,
    };
  }
  return {
    heading,
    roundedHeading: Math.round(heading) % 360,
    cardinal: cardinalLabelForHeading(heading),
    ticks,
    minorTicks,
    markers,
    pin,
  };
}

export function createCompassHud(container) {
  if (!container) return { update() {} };
  const track = document.createElement('div');
  track.className = 'compass-track';
  const readout = document.createElement('div');
  readout.className = 'compass-readout';
  container.replaceChildren(track, readout);
  let lastKey = '';

  function update({ visible = true, yaw = 0, x = 0, z = 0, logs = [], discovered = null, waypoint = null } = {}) {
    container.hidden = !visible;
    if (!visible) return;
    const layout = computeCompassLayout({ yaw, x, z, logs, discovered, waypoint });
    const markerKey = layout.markers.map((m) => `${m.id}:${Math.round(m.offsetPct)}:${m.near ? 1 : 0}`).join(',');
    const pinKey = layout.pin ? `${layout.pin.label}:${Math.round(layout.pin.offsetPct)}:${layout.pin.distance}` : '';
    const key = `${layout.roundedHeading}|${markerKey}|${pinKey}`;
    if (key === lastKey) return;
    lastKey = key;

    const minorHtml = layout.minorTicks.map((tick) =>
      `<span class="compass-tick-minor" style="left:${tick.offsetPct.toFixed(1)}%" aria-hidden="true"></span>`,
    ).join('');
    const tickHtml = layout.ticks.map((tick) =>
      `<span class="compass-tick${tick.major ? ' major' : ''}" style="left:${tick.offsetPct.toFixed(1)}%">${tick.label}</span>`,
    ).join('');
    const markerHtml = layout.markers.map((marker) =>
      `<span class="compass-log-pip${marker.near ? ' near' : ''}" style="left:${marker.offsetPct.toFixed(1)}%" title="Unread field log (${marker.distance} m)">◆</span>`,
    ).join('');
    const pinHtml = layout.pin
      ? `<span class="compass-pin-pip${layout.pin.clamped ? ' clamped' : ''}" style="left:${layout.pin.offsetPct.toFixed(1)}%" title="${layout.pin.label} (${layout.pin.distance} m)">▼</span>`
      : '';
    track.innerHTML = `<span class="compass-center" aria-hidden="true"></span>${minorHtml}${tickHtml}${markerHtml}${pinHtml}`;
    const pinSummary = layout.pin ? ` · ${layout.pin.label.toUpperCase()} ${layout.pin.distance}M` : '';
    readout.textContent = `${String(layout.roundedHeading).padStart(3, '0')}° ${layout.cardinal}${pinSummary}`;
  }

  return { update };
}
