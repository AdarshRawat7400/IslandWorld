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

  // 4. Rising amber embers around both tended island fires (culled beyond 42 m).
  const emberSources = [
    { x: -84.6, y: groundHeight(-90, 185) + 0.9, z: 181.8 }, // lodge stove
    { x: -55.8, y: groundHeight(-55.8, 98.2) + 0.95, z: 98.2 }, // gatehouse brazier
  ];
  const embersPerFire = quality === 'desktop' ? 24 : 12;
  const totalEmbers = emberSources.length * embersPerFire;
  const emberPositions = new Float32Array(totalEmbers * 3);
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    map: moteTex || undefined,
    color: 0xffb35c,
    size: 0.14,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  group.add(embers);

  // 5. Cold-air exhale breath puff in front of the player outdoors in cold/dark/mist.
  const breathMat = new THREE.SpriteMaterial({
    map: mistTex || undefined,
    color: 0xdce8eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const breathSprite = new THREE.Sprite(breathMat);
  breathSprite.scale.set(0.32, 0.24, 1);
  breathSprite.visible = false;
  group.add(breathSprite);
  const breathForward = new THREE.Vector3();
  const breathRight = new THREE.Vector3();

  let breathCooldown = 2.6;
  let breathAge = Infinity;
  const BREATH_LIFE = 1.45;
  let lastMoteCamX = Infinity;
  let lastMoteCamZ = Infinity;
  let lastMoteUpdateElapsed = -Infinity;

  function update(dt = 0, elapsed = 0, {
    weather = 'mist',
    night = 0,
    twilight = 0,
    cloudCover = 0.5,
    tension = 0.4,
    camera = null,
    mood = 'noir',
    sheltered = false,
    active = true,
  } = {}) {
    const step = Number.isFinite(dt) ? Math.min(Math.max(0, dt), 0.2) : 0;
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

    const camX = camera?.position?.x ?? 0;
    const camY = camera?.position?.y ?? 0;
    const camZ = camera?.position?.z ?? 0;

    for (const bank of banks) {
      const distSq = (bank.x - camX) ** 2 + (bank.z - camZ) ** 2;
      bank.mesh.visible = distSq < 420 * 420;
      if (!bank.mesh.visible) continue;
      bank.mesh.position.x = bank.x + Math.sin(elapsed * bank.drift + bank.phase) * 7.5;
      bank.mesh.position.z = bank.z + Math.cos(elapsed * bank.drift * 0.8 + bank.phase) * 5.2;
      bank.mesh.position.y = bank.baseY + Math.sin(elapsed * 0.22 + bank.phase) * 0.45;
      bank.mesh.rotation.y += step * 0.015;
    }

    if (camera?.position) {
      const nextMoteOpacity = clamp(density * 0.42 * noirBoost, 0.06, 0.44);
      moteMat.opacity = nextMoteOpacity;
      const camMoved = Math.abs(camX - lastMoteCamX) > 0.05 || Math.abs(camZ - lastMoteCamZ) > 0.05;
      if (nextMoteOpacity > 0.02 && (camMoved || elapsed - lastMoteUpdateElapsed >= 0.04)) {
        lastMoteCamX = camX;
        lastMoteCamZ = camZ;
        lastMoteUpdateElapsed = elapsed;
        const posAttr = moteGeo.getAttribute('position');
        const arr = posAttr.array;
        for (let i = 0; i < moteCount; i += 1) {
          const ix = i * 3;
          const driftX = (moteOffsets[ix] + elapsed * 1.45) % 48;
          const wrappedX = ((driftX + 72) % 48) - 24;
          const bobY = moteOffsets[ix + 1] + Math.sin(elapsed * 0.6 + i) * 0.9;
          const driftZ = (moteOffsets[ix + 2] + elapsed * 0.7) % 48;
          const wrappedZ = ((driftZ + 72) % 48) - 24;
          arr[ix] = camX + wrappedX;
          arr[ix + 1] = camY + bobY;
          arr[ix + 2] = camZ + wrappedZ;
        }
        posAttr.needsUpdate = true;
      }
    }

    // Update rising amber embers only when camera is close to a fire.
    let nearFire = false;
    const emberAttr = emberGeo.getAttribute('position');
    const eArr = emberAttr.array;
    for (let s = 0; s < emberSources.length; s += 1) {
      const src = emberSources[s];
      const inRange = (src.x - camX) ** 2 + (src.z - camZ) ** 2 < 42 * 42;
      if (inRange) nearFire = true;
      for (let j = 0; j < embersPerFire; j += 1) {
        const idx = (s * embersPerFire + j) * 3;
        if (!inRange) {
          eArr[idx + 1] = -999;
          continue;
        }
        const cycle = (elapsed * (0.45 + (j % 5) * 0.08) + j * 0.37) % 1;
        const angle = j * 2.399 + elapsed * 1.6;
        const spread = 0.08 + cycle * 0.28;
        eArr[idx] = src.x + Math.cos(angle) * spread + Math.sin(elapsed * 2 + j) * 0.06;
        eArr[idx + 1] = src.y + cycle * 2.6;
        eArr[idx + 2] = src.z + Math.sin(angle) * spread;
      }
    }
    embers.visible = nearFire;
    if (nearFire) emberAttr.needsUpdate = true;

    // Cold-air exhale puff when outdoors in mist/storm/night/twilight.
    const coldOutdoors = active && !sheltered && camera?.getWorldDirection
      && (night > 0.3 || twilight > 0.35 || /mist|rain|storm/i.test(String(weather)));
    if (coldOutdoors) {
      breathCooldown -= step;
      if (breathCooldown <= 0) {
        breathCooldown = 4.2 + Math.sin(elapsed * 1.7) * 0.6;
        breathAge = 0;
        camera.getWorldDirection(breathForward);
        breathRight.crossVectors(breathForward, camera.up || THREE.Object3D.DEFAULT_UP).normalize();
        breathSprite.position.set(
          camX + breathForward.x * 0.52 + breathRight.x * 0.04,
          camY - 0.14 + breathForward.y * 0.42,
          camZ + breathForward.z * 0.52 + breathRight.z * 0.04,
        );
      }
    }
    if (breathAge < BREATH_LIFE && camera?.position) {
      breathAge += step;
      const t = clamp(breathAge / BREATH_LIFE);
      breathSprite.visible = true;
      breathSprite.position.y += step * 0.26;
      breathSprite.position.x += breathForward.x * step * 0.38;
      breathSprite.position.z += breathForward.z * step * 0.38;
      const s = 0.22 + t * 0.62;
      breathSprite.scale.set(s, s * 0.72, 1);
      breathMat.opacity = Math.sin(t * Math.PI) * (mood === 'noir' ? 0.17 : 0.11);
    } else {
      breathSprite.visible = false;
      breathMat.opacity = 0;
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

    // Mysterious offshore pale deck lamp (LOG 05 lore) beyond West Headland:
    // appears only at dusk/night and vanishes whenever the lighthouse beam sweeps west.
    const ghostAlpha = computeGhostLightOpacity({ elapsed, night, twilight });
    ghostGroup.visible = ghostAlpha > 0.01;
    if (ghostGroup.visible) {
      ghostGroup.position.y = ghostBaseY + Math.sin(elapsed * 0.95 + 0.6) * 0.32;
      ghostCore.material.opacity = ghostAlpha;
      ghostHalo.material.opacity = ghostAlpha * 0.34;
    }
  }

  // Offshore ghost lamp referenced in LOG 05 (West Headland Lighthouse).
  const ghostBaseY = waterHeight(-385, -165) + 2.4;
  const ghostCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe6f2e8, transparent: true, opacity: 0, depthWrite: false }),
  );
  const ghostHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xbfe2df, transparent: true, opacity: 0, depthWrite: false }),
  );
  const ghostGroup = new THREE.Group();
  ghostGroup.name = 'OffshoreGhostLamp';
  ghostGroup.position.set(-385, ghostBaseY, -165);
  ghostGroup.visible = false;
  ghostGroup.add(ghostCore, ghostHalo);
  group.add(ghostGroup);

  function dispose() {
    scene.remove(group);
    mistGeo.dispose();
    mistMat.dispose();
    mistTex?.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    moteTex?.dispose();
    emberGeo.dispose();
    emberMat.dispose();
    breathMat.dispose();
    skiffLanternMesh.geometry.dispose();
    skiffLanternMesh.material.dispose();
    skiffHalo.geometry.dispose();
    skiffHalo.material.dispose();
    ghostCore.geometry.dispose();
    ghostCore.material.dispose();
    ghostHalo.geometry.dispose();
    ghostHalo.material.dispose();
  }

  return { update, dispose };
}

/**
 * Pure opacity helper for the LOG 05 offshore ghost light.
 * Visible only after dusk and disappears briefly as the 10.5 s lighthouse beam passes.
 */
export function computeGhostLightOpacity({ elapsed = 0, night = 0, twilight = 0 } = {}) {
  const dark = clamp(night + twilight * 0.65);
  if (dark < 0.25) return 0;
  const sweep = Math.sin((elapsed + 1.3) * ((Math.PI * 2) / 10.5));
  if (sweep > 0.72) return 0;
  const flicker = 0.78 + 0.22 * Math.sin(elapsed * 2.3);
  return clamp((dark - 0.25) * 1.15 * flicker, 0, 0.88);
}
