import * as THREE from 'three';

/*
 * Oblique near-clip-plane planar mirror camera math adapted from Three.js
 * Water (MIT License, https://threejs.org/docs/#examples/en/objects/Water),
 * extended with a shared global recursion guard so multiple reflective water
 * planes (highland lake + open ocean) never trigger nested mirror passes, plus
 * per-frame token deduplication so near/far ocean meshes share one pass.
 */

let renderingPlanarReflection = false;

/** True while any planar water mirror camera is actively rendering the scene. */
export function isRenderingPlanarReflection() {
  return renderingPlanarReflection;
}

/** Execute a callback with the shared planar reflection recursion guard active. */
export function withPlanarReflectionGuard(fn) {
  if (renderingPlanarReflection) return false;
  renderingPlanarReflection = true;
  try {
    fn();
    return true;
  } finally {
    renderingPlanarReflection = false;
  }
}

/**
 * Reusable single-target horizontal planar reflection camera for y = waterY.
 * Multiple meshes at the same elevation can call render() in the same frame
 * and share one WebGLRenderTarget update.
 */
export function createPlanarReflection({
  waterY = 0,
  textureSize = 512,
  clipBias = 0.004,
  enabled = true,
  hiddenObjects = [],
} = {}) {
  const size = Math.max(64, Math.floor(textureSize));
  const renderTarget = new THREE.WebGLRenderTarget(size, size);
  renderTarget.texture.name = 'Planar water reflection target';

  const textureMatrix = new THREE.Matrix4();
  const mirrorCamera = new THREE.PerspectiveCamera();
  const mirrorPlane = new THREE.Plane();
  const normal = new THREE.Vector3(0, 1, 0);
  const mirrorWorldPosition = new THREE.Vector3(0, waterY, 0);
  const cameraWorldPosition = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const lookAtPosition = new THREE.Vector3();
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const clipPlane = new THREE.Vector4();
  const q = new THREE.Vector4();
  const lastCamMatrix = new THREE.Matrix4();
  const savedVisibility = [];

  let active = Boolean(enabled);
  let lastRenderToken = -1;
  let hasRenderedOnce = false;

  function render(renderer, scene, camera, renderToken = 0) {
    if (!active || renderingPlanarReflection || !renderer || !scene || !camera) {
      return false;
    }

    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    if (cameraWorldPosition.y <= waterY + 0.05) {
      return false;
    }

    // Deduplicate when nearMesh and farMesh share the same reflection pass in one frame.
    if (
      hasRenderedOnce
      && renderToken === lastRenderToken
      && lastCamMatrix.equals(camera.matrixWorld)
    ) {
      return true;
    }

    mirrorWorldPosition.set(cameraWorldPosition.x, waterY, cameraWorldPosition.z);
    view.subVectors(mirrorWorldPosition, cameraWorldPosition);
    if (view.dot(normal) > 0) return false;

    view.reflect(normal).negate().add(mirrorWorldPosition);

    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);

    target.subVectors(mirrorWorldPosition, lookAtPosition)
      .reflect(normal)
      .negate()
      .add(mirrorWorldPosition);

    mirrorCamera.position.copy(view);
    mirrorCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
    mirrorCamera.lookAt(target);
    mirrorCamera.far = camera.far;
    mirrorCamera.near = camera.near;
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);

    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0,
    );
    textureMatrix.multiply(mirrorCamera.projectionMatrix);
    textureMatrix.multiply(mirrorCamera.matrixWorldInverse);

    // Lengyel oblique near-clip-plane keeps geometry below waterY out of the reflection.
    mirrorPlane.setFromNormalAndCoplanarPoint(normal, mirrorWorldPosition);
    mirrorPlane.applyMatrix4(mirrorCamera.matrixWorldInverse);
    clipPlane.set(
      mirrorPlane.normal.x,
      mirrorPlane.normal.y,
      mirrorPlane.normal.z,
      mirrorPlane.constant,
    );

    const projectionMatrix = mirrorCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0];
    q.y = (Math.sign(clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5];
    q.z = -1.0;
    q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14];

    const denom = clipPlane.dot(q);
    if (Math.abs(denom) > 1e-6) {
      clipPlane.multiplyScalar(2.0 / denom);
      projectionMatrix.elements[2] = clipPlane.x;
      projectionMatrix.elements[6] = clipPlane.y;
      projectionMatrix.elements[10] = clipPlane.z + 1.0 - clipBias;
      projectionMatrix.elements[14] = clipPlane.w;
    }

    const currentRenderTarget = renderer.getRenderTarget();
    const currentXrEnabled = renderer.xr ? renderer.xr.enabled : false;
    const currentShadowAutoUpdate = renderer.shadowMap ? renderer.shadowMap.autoUpdate : false;

    savedVisibility.length = hiddenObjects.length;
    for (let i = 0; i < hiddenObjects.length; i++) {
      const obj = hiddenObjects[i];
      savedVisibility[i] = obj ? obj.visible : false;
      if (obj) obj.visible = false;
    }

    renderingPlanarReflection = true;
    try {
      if (renderer.xr) renderer.xr.enabled = false;
      if (renderer.shadowMap) renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(renderTarget);
      if (renderer.state?.buffers?.depth?.setMask) {
        renderer.state.buffers.depth.setMask(true);
      }
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, mirrorCamera);
      lastRenderToken = renderToken;
      lastCamMatrix.copy(camera.matrixWorld);
      hasRenderedOnce = true;
    } finally {
      renderingPlanarReflection = false;
      for (let i = 0; i < hiddenObjects.length; i++) {
        const obj = hiddenObjects[i];
        if (obj) obj.visible = savedVisibility[i];
      }
      if (renderer.xr) renderer.xr.enabled = currentXrEnabled;
      if (renderer.shadowMap) renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
      renderer.setRenderTarget(currentRenderTarget);
      if (camera.viewport !== undefined && renderer.state?.viewport) {
        renderer.state.viewport(camera.viewport);
      }
    }
    return true;
  }

  function setEnabled(nextEnabled) {
    active = Boolean(nextEnabled);
  }

  function setHiddenObjects(objects) {
    hiddenObjects = Array.isArray(objects) ? objects : [];
  }

  function dispose() {
    active = false;
    renderTarget.dispose();
  }

  return {
    get texture() { return renderTarget.texture; },
    textureMatrix,
    get enabled() { return active; },
    setEnabled,
    setHiddenObjects,
    render,
    dispose,
  };
}
