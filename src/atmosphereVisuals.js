import * as THREE from 'three';

// Lightweight 3D atmospheric enhancements layered over Island World without
// altering terrain, collision, or weather color-transition contracts:
// - Soft drifting coastal/lake mist wisps
// - Subtle foreground air/mist motes around the camera for depth parallax
// - Swaying North Inlet mooring lantern glow + generator-linked Detention Annex flicker

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

function makeMistTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 256, 256);
  const blobs = [
    [128, 128, 118, 0.34],
    [92, 112, 86, 0.24],
    [164, 144, 82, 0.22],
    [138, 96, 68, 0.16],
  ];
  for (const [cx, cy, r, alpha] of blobs) {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    grad.addColorStop(0, `rgba(218, 232, 234, ${alpha})`);
    grad.addColorStop(0.55, `rgba(176, 198, 204, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(130, 155, 162, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function makeMoteTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(232, 240, 240, 0.9)');
  grad.addColorStop(0.45, 'rgba(186, 205, 210, 0.36)');
  grad.addColorStop(1, 'rgba(186, 205, 210, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function computeMistDensity({ weather = 'mist', night = 0, twilight = 0, cloudCover = 0.5 } = {}) {
  const name = typeof weather === 'string' ? weather.toLowerCase() : 'mist';
  const base = /storm|squall/.test(name) ? 0.52
    : /rain|shower/.test(name) ? 0.42
      : /mist|fog/.test(name) ? 0.62
        : /dawn/.test(name) ? 0.48
          : 0.16;
  return clamp(base + clamp(night) * 0.14 + clamp(twilight) * 0.16 + (clamp(cloudCover) - 0.4) * 0.14, 0.08, 0.85);
}

export function createAtmosphereVisuals(scene, groundHeight, { waterHeight = () => 0, quality = 'desktop' } = {}) {
  const group = new THREE.Group();
  group.name = 'Coastal noir atmosphere visuals';
  scene.add(group);

  const mistTex = makeMistTexture();
  const moteTex = makeMoteTexture();

  // 1. Soft drifting low mist banks positioned across atmospheric landmarks.
  const bankSpecs = [
    // Inland lake surface fog
    { x: -65, z: -75, yOffset: 1.8, scale: 62, drift: 0.08, water: true },
    { x: -82, z: -60, yOffset: 2.3, scale: 48, drift: 0.11, water: true },
    { x: -48, z: -88, yOffset: 2.6, scale: 54, drift: 0.09, water: true },
    // South Landing cove & pier drift
    { x: -16, z: 306, yOffset: 2.8, scale: 58, drift: 0.1, water: true },
    { x: 22, z: 328, yOffset: 3.1, scale: 64, drift: 0.075, water: true },
    // North Inlet moody shroud
    { x: -68, z: -312, yOffset: 2.6, scale: 58, drift: 0.09, water: true },
    // West Headland lighthouse bluff mist
    { x: -252, z: -136, yOffset: 3.5, scale: 56, drift: 0.12, water: false },
    { x: -218, z: -116, yOffset: 3.2, scale: 48, drift: 0.1, water: false },
    // Detention Annex yard fog
    { x: -58, z: 72, yOffset: 2.9, scale: 52, drift: 0.07, water: false },
    { x: -46, z: 42, yOffset: 3.2, scale: 46, drift: 0.085, water: false },
    // Survey Archive hollow
    { x: -164, z: 62, yOffset: 2.7, scale: 44, drift: 0.09, water: false },
  ];
  const mistGeo = new THREE.PlaneGeometry(1, 1);
  mistGeo.rotateX(-Math.PI / 2);
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex || undefined,
    color: 0xb9ced1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const banks = bankSpecs.map((spec, idx) => {
    const baseY = (spec.water ? waterHeight(spec.x, spec.z) : groundHeight(spec.x, spec.z)) + spec.yOffset;
    const mesh = new THREE.Mesh(mistGeo, mistMat);
    mesh.position.set(spec.x, baseY, spec.z);
    mesh.scale.set(spec.scale, 1, spec.scale * 0.85);
    mesh.rotation.y = idx * 0.9;
    group.add(mesh);
    return { ...spec, mesh, baseY, phase: idx * 1.47 };
  });

  // 2. Subtle camera-centered drifting coastal haze motes for foreground depth.
  const moteCount = quality === 'desktop' ? 140 : 64;
  const motePositions = new Float32Array(moteCount * 3);
  const moteOffsets = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i += 1) {
    moteOffsets[i * 3] = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 48 - 24;
    moteOffsets[i * 3 + 1] = (Math.sin(i * 78.233) * 19341.173 % 1 + 1) % 1 * 14 - 3;
    moteOffsets[i * 3 + 2] = (Math.sin(i * 37.719) * 28411.531 % 1 + 1) % 1 * 48 - 24;
    motePositions[i * 3] = moteOffsets[i * 3];
    motePositions[i * 3 + 1] = moteOffsets[i * 3 + 1];
    motePositions[i * 3 + 2] = moteOffsets[i * 3 + 2];
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: moteTex || undefined,
    color: 0xd3e4e6,
    size: 0.42,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);

  // 3. World-linked practical lights: swaying North Inlet skiff lantern + Annex voltage flicker.
  const skiffBaseY = waterHeight(-63.5, -310.5) + 1.35;
  const skiffLanternMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd58f, transparent: true, opacity: 0.9 }),
  );
  const skiffHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xf7b963, transparent: true, opacity: 0.16, depthWrite: false }),
  );
  const skiffLanternGroup = new THREE.Group();
  skiffLanternGroup.position.set(-63.5, skiffBaseY, -310.5);
  skiffLanternGroup.add(skiffLanternMesh, skiffHalo);
  group.add(skiffLanternGroup);

  // Warm flickered corridor glow near Detention Annex holding wing.
  const annexLight = new THREE.PointLight(0xf3bc72, 0, 18, 1.8);
  annexLight.position.set(-48, groundHeight(-48, 28) + 2.9, 28);
  group.add(annexLight);

  function update(dt = 0, elapsed = 0, {
    weather = 'mist',
    night = 0,
    twilight = 0,
    cloudCover = 0.5,
    tension = 0.4,
    camera = null,
    mood = 'noir',
  } = {}) {
    const density = computeMistDensity({ weather, night, twilight, cloudCover });
    const noirBoost = mood === 'noir' ? 1.18 : 0.72;
    mistMat.opacity = clamp(density * 0.34 * noirBoost, 0.04, 0.38);
    // Shift fog tint cooler at night / in noir mode.
    const coolness = clamp(night * 0.7 + (mood === 'noir' ? 0.25 : 0));
    mistMat.color.setRGB(
      0.72 - coolness * 0.22,
      0.8 - coolness * 0.19,
      0.82 - coolness * 0.12,
    );

    for (const bank of banks) {
      bank.mesh.position.x = bank.x + Math.sin(elapsed * bank.drift + bank.phase) * 7.5;
      bank.mesh.position.z = bank.z + Math.cos(elapsed * bank.drift * 0.8 + bank.phase) * 5.2;
      bank.mesh.position.y = bank.baseY + Math.sin(elapsed * 0.22 + bank.phase) * 0.45;
      bank.mesh.rotation.y += (Number.isFinite(dt) ? Math.min(dt, 0.2) : 0) * 0.015;
    }

    if (camera?.position) {
      const cx = camera.position.x;
      const cy = camera.position.y;
      const cz = camera.position.z;
      const posAttr = moteGeo.getAttribute('position');
      const arr = posAttr.array;
      for (let i = 0; i < moteCount; i += 1) {
        const ix = i * 3;
        const driftX = (moteOffsets[ix] + elapsed * 1.45) % 48;
        const wrappedX = ((driftX + 72) % 48) - 24;
        const bobY = moteOffsets[ix + 1] + Math.sin(elapsed * 0.6 + i) * 0.9;
        const driftZ = (moteOffsets[ix + 2] + elapsed * 0.7) % 48;
        const wrappedZ = ((driftZ + 72) % 48) - 24;
        arr[ix] = cx + wrappedX;
        arr[ix + 1] = cy + bobY;
        arr[ix + 2] = cz + wrappedZ;
      }
      posAttr.needsUpdate = true;
      moteMat.opacity = clamp(density * 0.42 * noirBoost, 0.06, 0.44);
    }

    // Gentle boat-lantern bob + dark-hour visibility.
    const darkFactor = clamp(night + twilight * 0.75);
    skiffLanternGroup.position.x = -63.5 + Math.sin(elapsed * 1.15) * 0.35;
    skiffLanternGroup.position.y = skiffBaseY + Math.sin(elapsed * 1.65) * 0.16;
    const pulse = 0.82 + Math.sin(elapsed * 3.1) * 0.12 + Math.sin(elapsed * 7.4) * 0.06;
    skiffLanternMesh.material.opacity = clamp(0.28 + darkFactor * 0.68 * pulse);
    skiffHalo.material.opacity = clamp(0.04 + darkFactor * 0.24 * pulse);

    // Occasional generator-linked flicker in the Detention Annex holding corridor.
    const dip = Math.sin(elapsed * 0.43) > 0.92 && Math.sin(elapsed * 19.7) > 0.35 ? 0.32 : 1;
    const stormJitter = /storm/i.test(String(weather)) ? (0.82 + Math.sin(elapsed * 29) * 0.12) : 1;
    annexLight.intensity = darkFactor * (0.95 + tension * 0.5) * dip * stormJitter;
  }

  function dispose() {
    scene.remove(group);
    mistGeo.dispose();
    mistMat.dispose();
    mistTex?.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    moteTex?.dispose();
    skiffLanternMesh.geometry.dispose();
    skiffLanternMesh.material.dispose();
    skiffHalo.geometry.dispose();
    skiffHalo.material.dispose();
  }

  return { update, dispose };
}
