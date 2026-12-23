import * as THREE from 'three';

const DEFAULT_SIZE = 256;
const TAU = Math.PI * 2;

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function createPeriodicGradientGrid(period, seed) {
  const rng = makeRng(seed);
  const gx = new Float32Array(period * period);
  const gy = new Float32Array(period * period);
  for (let i = 0; i < period * period; i++) {
    const angle = rng() * TAU;
    gx[i] = Math.cos(angle);
    gy[i] = Math.sin(angle);
  }
  return { period, gx, gy };
}

function samplePeriodicNoise(grid, u, v) {
  const { period, gx, gy } = grid;
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fade(fx);
  const sy = fade(fy);

  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;

  const i00 = iy0 * period + ix0;
  const i10 = iy0 * period + ix1;
  const i01 = iy1 * period + ix0;
  const i11 = iy1 * period + ix1;

  const n00 = gx[i00] * fx + gy[i00] * fy;
  const n10 = gx[i10] * (fx - 1) + gy[i10] * fy;
  const n01 = gx[i01] * fx + gy[i01] * (fy - 1);
  const n11 = gx[i11] * (fx - 1) + gy[i11] * (fy - 1);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function buildWorleyCells(cellCount, seed) {
  const rng = makeRng(seed);
  const px = new Float32Array(cellCount * cellCount);
  const py = new Float32Array(cellCount * cellCount);
  for (let cy = 0; cy < cellCount; cy++) {
    for (let cx = 0; cx < cellCount; cx++) {
      const idx = cy * cellCount + cx;
      px[idx] = cx + 0.15 + rng() * 0.7;
      py[idx] = cy + 0.15 + rng() * 0.7;
    }
  }
  return { cellCount, px, py };
}

function samplePeriodicWorley(cells, u, v) {
  const { cellCount, px, py } = cells;
  const x = u * cellCount;
  const y = v * cellCount;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let minDist = 10;
  for (let oy = -1; oy <= 1; oy++) {
    const cy = ((iy + oy) % cellCount + cellCount) % cellCount;
    const wrapY = (iy + oy - cy);
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ((ix + ox) % cellCount + cellCount) % cellCount;
      const wrapX = (ix + ox - cx);
      const idx = cy * cellCount + cx;
      const dx = (px[idx] + wrapX) - x;
      const dy = (py[idx] + wrapY) - y;
      const d = Math.hypot(dx, dy);
      if (d < minDist) minDist = d;
    }
  }
  // Inverted cellular domes yield rounded troughs and sharper capillary ridges
  // similar to natural wind-chopped water normal maps.
  return 1 - Math.min(1, minDist * 0.92);
}

/**
 * Generates a mathematically seamless RGBA tangent-space water normal texture.
 * Works identically in browser WebGL and headless Node tests (no DOM canvas needed).
 */
export function buildWaterNormalData(size = DEFAULT_SIZE, {
  seed = 0x51a7e209,
  strength = 4.6,
} = {}) {
  const n = Math.max(32, Math.floor(size));
  const heights = new Float32Array(n * n);

  const octaves = [
    { grid: createPeriodicGradientGrid(4, seed ^ 0x11f3), weight: 0.44 },
    { grid: createPeriodicGradientGrid(8, seed ^ 0x29a7), weight: 0.25 },
    { grid: createPeriodicGradientGrid(16, seed ^ 0x4c1d), weight: 0.14 },
    { grid: createPeriodicGradientGrid(32, seed ^ 0x7e83), weight: 0.08 },
    { grid: createPeriodicGradientGrid(64, seed ^ 0x9b2f), weight: 0.035 },
  ];
  const worleyBroad = buildWorleyCells(6, seed ^ 0x35d1);
  const worleyFine = buildWorleyCells(13, seed ^ 0x67b5);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      let h = 0;
      for (const octave of octaves) {
        h += samplePeriodicNoise(octave.grid, u, v) * octave.weight;
      }
      // Subtle inverted capillary cell ridges break up smooth noise softness.
      const wb = samplePeriodicWorley(worleyBroad, u, v);
      const wf = samplePeriodicWorley(worleyFine, u, v);
      h += (wb * wb * 0.16 + wf * wf * 0.075);
      heights[y * n + x] = h;
    }
  }

  const data = new Uint8Array(n * n * 4);
  const invSpan = strength * (n / 256);
  for (let y = 0; y < n; y++) {
    const ym = (y - 1 + n) % n;
    const yp = (y + 1) % n;
    for (let x = 0; x < n; x++) {
      const xm = (x - 1 + n) % n;
      const xp = (x + 1) % n;

      // Central wrapped differences guarantee exact seam continuity across tile edges.
      const dx = (heights[y * n + xp] - heights[y * n + xm]) * 0.5 * invSpan;
      const dy = (heights[yp * n + x] - heights[ym * n + x]) * 0.5 * invSpan;

      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const out = (y * n + x) * 4;
      data[out] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      data[out + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      data[out + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      data[out + 3] = 255;
    }
  }
  return data;
}

/**
 * Creates a repeating linear-filtered Three.js DataTexture of seamless water normals.
 */
export function createWaterNormalTexture(size = DEFAULT_SIZE, options = {}) {
  const n = Math.max(32, Math.floor(size));
  const data = buildWaterNormalData(n, options);
  const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  texture.name = 'Procedural seamless water normals';
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}
