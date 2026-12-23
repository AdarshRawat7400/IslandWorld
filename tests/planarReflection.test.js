import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createPlanarReflection,
  isRenderingPlanarReflection,
  withPlanarReflectionGuard,
} from '../src/planarReflection.js';
import { createWorld } from '../src/world.js';

function makeMockRenderer(onRender) {
  let activeTarget = null;
  return {
    xr: { enabled: true },
    shadowMap: { autoUpdate: true },
    autoClear: true,
    state: { buffers: { depth: { setMask() {} } }, viewport() {} },
    getRenderTarget: () => activeTarget,
    setRenderTarget: (target) => { activeTarget = target; },
    clear() {},
    render(scene, camera) {
      if (onRender) onRender(scene, camera, activeTarget);
    },
  };
}

test('planar reflection recursion guard blocks nested calls and recovers from exceptions', () => {
  assert.equal(isRenderingPlanarReflection(), false);
  let innerEntered = false;
  const ok = withPlanarReflectionGuard(() => {
    assert.equal(isRenderingPlanarReflection(), true);
    const innerOk = withPlanarReflectionGuard(() => { innerEntered = true; });
    assert.equal(innerOk, false);
  });
  assert.equal(ok, true);
  assert.equal(innerEntered, false);
  assert.equal(isRenderingPlanarReflection(), false);

  assert.throws(() => {
    withPlanarReflectionGuard(() => {
      throw new Error('boom');
    });
  }, /boom/);
  assert.equal(isRenderingPlanarReflection(), false);
});

test('planar reflection deduplicates per-frame passes, hides/restores meshes, and exits below water', () => {
  const hidden = new THREE.Object3D();
  hidden.visible = true;
  const alreadyHidden = new THREE.Object3D();
  alreadyHidden.visible = false;

  const reflection = createPlanarReflection({
    waterY: 0.055,
    textureSize: 128,
    hiddenObjects: [hidden, alreadyHidden],
  });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 1000);
  camera.position.set(0, 12, 50);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  let calls = 0;
  let hiddenDuringRender = null;
  let alreadyHiddenDuringRender = null;
  const renderer = makeMockRenderer(() => {
    calls += 1;
    hiddenDuringRender = hidden.visible;
    alreadyHiddenDuringRender = alreadyHidden.visible;
    assert.equal(isRenderingPlanarReflection(), true);
  });

  // Same frame token + camera should only render once (shared between nearMesh & farMesh).
  assert.equal(reflection.render(renderer, scene, camera, 1), true);
  assert.equal(reflection.render(renderer, scene, camera, 1), true);
  assert.equal(calls, 1);
  assert.equal(hiddenDuringRender, false);
  assert.equal(alreadyHiddenDuringRender, false);
  assert.equal(hidden.visible, true);
  assert.equal(alreadyHidden.visible, false);
  assert.equal(renderer.xr.enabled, true);
  assert.equal(renderer.shadowMap.autoUpdate, true);
  assert.equal(renderer.getRenderTarget(), null);

  // Advancing renderToken triggers a fresh reflection pass.
  assert.equal(reflection.render(renderer, scene, camera, 2), true);
  assert.equal(calls, 2);

  // Below water level skips cleanly without rendering.
  camera.position.set(0, 0.02, 50);
  camera.updateMatrixWorld(true);
  assert.equal(reflection.render(renderer, scene, camera, 3), false);
  assert.equal(calls, 2);

  // Disabled reflection always returns false.
  reflection.setEnabled(false);
  camera.position.set(0, 12, 50);
  camera.updateMatrixWorld(true);
  assert.equal(reflection.render(renderer, scene, camera, 4), false);
  assert.equal(calls, 2);

  reflection.dispose();
});

test('world wires shared planar reflection across near and far sea meshes and respects mobile-constrained tier', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 1000);
  camera.position.set(0, 15, 250);
  const world = createWorld(scene, camera);
  const far = scene.getObjectByName('Distant open sea');
  const near = scene.getObjectByName('Moving nearshore swells');
  assert.equal(far.material.uniforms.uMirrorMap.value, near.material.uniforms.uMirrorMap.value);
  assert.equal(far.material.uniforms.uTextureMatrix.value, near.material.uniforms.uTextureMatrix.value);
  assert.match(far.material.fragmentShader, /uMirrorMap/);
  assert.match(near.material.vertexShader, /vMirrorCoord/);
  world.update(1 / 60, 1 / 60, 'mist');
  assert.ok(near.material.uniforms.uWaveHeight.value > 0);
  assert.doesNotThrow(() => world.dispose());

  // mobile-constrained profile skips planar mirror pass and falls back gracefully.
  const lowScene = new THREE.Scene();
  const lowWorld = createWorld(lowScene, camera, {
    renderProfile: {
      tier: 'mobile-constrained',
      pixelRatioCap: 0.85,
      grassQuality: 18000,
      grassDensityMultiplier: 4,
      shadowMapSize: 512,
      cloudStepCap: 4,
    },
  });
  const lowSea = lowScene.getObjectByName('Moving nearshore swells');
  const mockRenderer = makeMockRenderer(() => {
    throw new Error('mobile-constrained must not run ocean planar mirror pass');
  });
  assert.doesNotThrow(() => lowSea.onBeforeRender(mockRenderer, lowScene, camera));
  assert.equal(lowSea.material.uniforms.uReflectionMix.value, 0);
  lowWorld.dispose();
});
