import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createInlandLake,
  INLAND_LAKE,
  isLake,
  LAKE_WAVES,
  lakeSignedDistance,
  lakeWaterHeight,
  lakeWaterNormalAt,
  sculptLakeTerrain,
} from '../src/inlandLake.js';
import { buildWaterNormalData, createWaterNormalTexture } from '../src/waterTextures.js';

test('highland lake occupies the open plateau without reaching authored routes', () => {
  assert.equal(isLake(INLAND_LAKE.x, INLAND_LAKE.z), true);
  assert.equal(isLake(-70, -27), false);
  for (const [x, z] of [
    [-190, -28], [-210, -120], [-120, -176], [-24, -207],
    [-90, 185], [-170, 60], [59, -228], [-58, 105],
  ]) assert.equal(isLake(x, z, 16), false, `${x},${z} should stay dry`);
  assert.ok(lakeSignedDistance(-70, -75) < -40);
});

test('basin is below the waterline and outside terrain is unchanged', () => {
  const centre = sculptLakeTerrain(54.6, -70, -75);
  assert.ok(centre >= 44 && centre <= 46);
  assert.ok(centre < INLAND_LAKE.waterLevel);
  assert.equal(sculptLakeTerrain(37.5, 200, 200), 37.5);
  assert.equal(sculptLakeTerrain(55, -70, 0), 55);
  assert.ok(sculptLakeTerrain(55, -70, -75 + 48) >= centre);
});

test('sampled lake height follows Gerstner spectrum and is absent on dry ground', () => {
  assert.equal(lakeWaterHeight(200, 200, 7), null);
  assert.equal(LAKE_WAVES.length, 8);
  const calm = lakeWaterHeight(-70, -75, 7, 0);
  const storm = lakeWaterHeight(-70, -75, 7, 1);
  assert.ok(calm > 48.98 && calm < 49.1);
  assert.ok(storm > 48.98 && storm < 49.1);
  assert.notEqual(calm, storm);

  const later = lakeWaterHeight(-70, -75, 11.4, 0.8);
  assert.notEqual(later, lakeWaterHeight(-70, -75, 7, 0.8));

  const normal = lakeWaterNormalAt(-70, -75, 7, 0.9);
  assert.ok(Number.isFinite(normal.x) && Number.isFinite(normal.y) && Number.isFinite(normal.z));
  assert.ok(Math.abs(normal.length() - 1) < 1e-6);
  assert.ok(normal.y > 0.8);
  assert.deepEqual(lakeWaterNormalAt(200, 200, 7, 0.9).toArray(), [0, 1, 0]);
});

test('inland lake uses Three.js planar Water with upward world orientation and safe disposal', () => {
  const lake = createInlandLake();
  assert.equal(lake.mesh.isWater, true);
  assert.ok(lake.mesh.geometry.getAttribute('position').count > 2000);
  assert.equal(lake.mesh.name, 'Wind-rippled highland lake');

  // Local +Z normals become world +Y after rotation.x = -PI/2 so planar reflection faces up.
  lake.mesh.updateMatrixWorld(true);
  const normalAttr = lake.mesh.geometry.getAttribute('normal');
  assert.ok(normalAttr.getZ(1) > 0.99);
  const worldNormal = new THREE.Vector3(0, 0, 1)
    .applyQuaternion(lake.mesh.quaternion);
  assert.ok(worldNormal.y > 0.99);

  lake.updateAtmosphere({ elapsed: 12.5, wind: 0, rain: 0 });
  const calmDistortion = lake.uniforms.distortionScale.value;
  lake.updateAtmosphere({
    elapsed: 12.5,
    wind: 0.72,
    rain: 0.5,
    fogDensity: 0.004,
  });
  assert.equal(lake.uniforms.uTime.value, 12.5);
  assert.equal(lake.uniforms.uWind.value, 0.72);
  assert.equal(lake.uniforms.uFogDensity.value, 0.004);
  assert.ok(lake.uniforms.distortionScale.value > calmDistortion);
  assert.ok(lake.uniforms.distortionScale.value > 0.9);
  assert.doesNotThrow(() => lake.dispose());
});

test('procedural water normal map generates unit tangent normals seamlessly across edges', () => {
  const size = 64;
  const data = buildWaterNormalData(size);
  assert.equal(data.length, size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    const nx = (data[i] / 255) * 2 - 1;
    const ny = (data[i + 1] / 255) * 2 - 1;
    const nz = (data[i + 2] / 255) * 2 - 1;
    const len = Math.hypot(nx, ny, nz);
    assert.ok(len > 0.95 && len < 1.05, `invalid normal length ${len}`);
    assert.ok(nz > 0, `tangent normal z must face upward, got ${nz}`);
    assert.equal(data[i + 3], 255);
  }
  const texture = createWaterNormalTexture(size);
  assert.equal(texture.wrapS, THREE.RepeatWrapping);
  assert.equal(texture.wrapT, THREE.RepeatWrapping);
  assert.equal(texture.colorSpace, THREE.NoColorSpace);
  texture.dispose();
});
