import * as THREE from 'three';

// Shared PBR textures and world-space UV helpers for Greywake Village.
// Combines the repo's bundled CC0 building-textures with crisp procedural
// canvas maps (clapboard siding, coursed stone masonry, scalloped slate roof
// shingles, cobblestones, woven awning canvas, curtained window glow, notice
// board parchment, and feathered smoke puffs). Safely no-ops under headless Node.

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finishTexture(canvas, { srgb = false, repeatX = 1, repeatY = 1, wrap = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Scale every face's UVs on a BoxGeometry to real-world metres per tile. */
export function boxWithWorldUvs(width, height, depth, tileMeters = 2.0) {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i) + width * 0.5;
    const y = pos.getY(i) + height * 0.5;
    const z = pos.getZ(i) + depth * 0.5;
    if (ny > 0.5) uv.setXY(i, x / tileMeters, z / tileMeters);
    else if (nx > 0.5) uv.setXY(i, z / tileMeters, y / tileMeters);
    else uv.setXY(i, x / tileMeters, y / tileMeters);
  }
  uv.needsUpdate = true;
  return geo;
}

/** Build a slate-shingle pitched roof with world-space horizontal UV courses. */
export function createTexturedGableRoof(width, depth, peak, roofMat, trimMat) {
  const group = new THREE.Group();
  const overhangX = 0.42;
  const overhangZ = 0.48;
  const halfW = width * 0.5 + overhangX;
  const halfD = depth * 0.5 + overhangZ;
  const slopeLen = Math.hypot(halfW, peak);
  const slopeAngle = Math.atan2(peak, halfW);
  const roofThickness = 0.14;

  // Two distinct thick sloped roof planes with horizontal shingle courses.
  for (const side of [-1, 1]) {
    const slabGeo = boxWithWorldUvs(slopeLen, roofThickness, halfD * 2, 1.85);
    const slab = new THREE.Mesh(slabGeo, roofMat);
    slab.position.set(side * halfW * 0.5, peak * 0.5 + roofThickness * 0.25, 0);
    slab.rotation.z = -side * slopeAngle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
  }

  // Solid gable end triangles tucked cleanly under the overhanging roof planes.
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-width * 0.5, 0);
  gableShape.lineTo(0, peak);
  gableShape.lineTo(width * 0.5, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth, bevelEnabled: false });
  gableGeo.translate(0, 0, -depth * 0.5);
  const gp = gableGeo.attributes.position;
  const guv = gableGeo.attributes.uv;
  for (let i = 0; i < gp.count; i += 1) {
    guv.setXY(i, gp.getX(i) / 2.2, gp.getY(i) / 2.2);
  }
  guv.needsUpdate = true;
  const gableMesh = new THREE.Mesh(gableGeo, trimMat.userData.gableWallMat || trimMat);
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  group.add(gableMesh);

  // Bargeboards framing the front and back gable triangles.
  for (const zSign of [-1, 1]) {
    const zPos = zSign * (halfD - 0.05);
    for (const side of [-1, 1]) {
      const board = new THREE.Mesh(boxWithWorldUvs(slopeLen + 0.08, 0.22, 0.12, 2.0), trimMat);
      board.position.set(side * halfW * 0.5, peak * 0.5 - 0.01, zPos);
      board.rotation.z = -side * slopeAngle;
      board.castShadow = true;
      group.add(board);
    }
  }

  // Ridge cap beam running the length of the roof crest.
  const ridge = new THREE.Mesh(boxWithWorldUvs(0.32, 0.18, halfD * 2 + 0.12, 1.8), trimMat);
  ridge.position.set(0, peak + 0.09, 0);
  ridge.castShadow = true;
  group.add(ridge);

  return group;
}

function makeClapboardMaps(baseHex, seed) {
  const size = 512;
  const rand = seededRandom(seed);
  const color = new THREE.Color(baseHex);
  const r0 = Math.round(color.r * 255);
  const g0 = Math.round(color.g * 255);
  const b0 = Math.round(color.b * 255);

  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size);
  const rows = 10;
  const rowH = size / rows;

  for (let row = 0; row < rows; row += 1) {
    const y = row * rowH;
    const shade = (rand() - 0.5) * 18;
    const grad = ctx.createLinearGradient(0, y, 0, y + rowH);
    const rr = Math.max(0, Math.min(255, r0 + shade));
    const gg = Math.max(0, Math.min(255, g0 + shade));
    const bb = Math.max(0, Math.min(255, b0 + shade));
    grad.addColorStop(0, `rgb(${Math.round(rr * 0.88)},${Math.round(gg * 0.88)},${Math.round(bb * 0.88)})`);
    grad.addColorStop(0.18, `rgb(${Math.round(rr * 1.04)},${Math.round(gg * 1.04)},${Math.round(bb * 1.04)})`);
    grad.addColorStop(0.9, `rgb(${Math.round(rr * 0.94)},${Math.round(gg * 0.93)},${Math.round(bb * 0.92)})`);
    grad.addColorStop(1, `rgb(${Math.round(rr * 0.42)},${Math.round(gg * 0.42)},${Math.round(bb * 0.40)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, rowH);

    // Fine wood grain streaks + subtle coastal weathering.
    for (let s = 0; s < 24; s += 1) {
      const sy = y + rand() * rowH;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,240,0.035)' : 'rgba(25,20,16,0.05)';
      ctx.fillRect(0, sy, size, 1 + rand() * 1.5);
    }
    // Vertical plank butt joint.
    const jointX = Math.floor(rand() * size);
    ctx.fillStyle = 'rgba(20,18,16,0.28)';
    ctx.fillRect(jointX, y, 2, rowH);
    // Tiny weathered iron nails on either side.
    ctx.fillStyle = 'rgba(30,28,26,0.45)';
    ctx.fillRect((jointX - 8 + size) % size, y + rowH * 0.32, 3, 3);
    ctx.fillRect((jointX + 6) % size, y + rowH * 0.72, 3, 3);

    // Bump slope for realistic lap-siding shadow catch.
    const bGrad = bCtx.createLinearGradient(0, y, 0, y + rowH);
    bGrad.addColorStop(0, '#444');
    bGrad.addColorStop(0.14, '#ddd');
    bGrad.addColorStop(0.94, '#9a9a9a');
    bGrad.addColorStop(1, '#151515');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(0, y, size, rowH);
    bCtx.fillStyle = '#1d1d1d';
    bCtx.fillRect(jointX, y, 2, rowH);
  }
  return {
    map: finishTexture(cCol, { srgb: true }),
    bumpMap: finishTexture(cBump),
  };
}

function makeStoneMasonryMaps(baseHex, seed, { darkMortar = true, mossy = true } = {}) {
  const size = 512;
  const rand = seededRandom(seed);
  const color = new THREE.Color(baseHex);
  const r0 = Math.round(color.r * 255);
  const g0 = Math.round(color.g * 255);
  const b0 = Math.round(color.b * 255);

  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size);

  ctx.fillStyle = darkMortar ? '#2d312e' : '#575852';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1c1c1c';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let row = 0; row < rows; row += 1) {
    const y = row * rowH;
    let x = -Math.floor((row % 2) * 42 + rand() * 20);
    while (x < size) {
      const w = 68 + Math.floor(rand() * 58);
      const pad = 4;
      const shade = (rand() - 0.5) * 34;
      const warm = (rand() - 0.5) * 14;
      const rr = Math.max(20, Math.min(240, r0 + shade + warm));
      const gg = Math.max(20, Math.min(240, g0 + shade));
      const bb = Math.max(20, Math.min(240, b0 + shade - warm * 0.6));
      ctx.fillStyle = `rgb(${Math.round(rr)},${Math.round(gg)},${Math.round(bb)})`;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, w - pad * 2, rowH - pad * 2, 6);
      ctx.fill();

      // Speckled granite mineral texture.
      for (let sp = 0; sp < 14; sp += 1) {
        const sx = x + pad + rand() * Math.max(4, w - pad * 2);
        const sy = y + pad + rand() * Math.max(4, rowH - pad * 2);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,250,0.08)' : 'rgba(20,22,20,0.12)';
        ctx.fillRect(sx, sy, 3 + rand() * 5, 2 + rand() * 3);
      }
      if (mossy && rand() > 0.62) {
        ctx.fillStyle = `rgba(68,90,56,${(0.18 + rand() * 0.22).toFixed(2)})`;
        ctx.fillRect(x + pad, y + rowH - pad - 6, w - pad * 2, 6);
      }

      const bVal = 165 + Math.floor(rand() * 75);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x + pad, y + pad, w - pad * 2, rowH - pad * 2, 6);
      bCtx.fill();
      x += w;
    }
  }
  return {
    map: finishTexture(cCol, { srgb: true }),
    bumpMap: finishTexture(cBump),
  };
}

function makeSlateShingleMaps(baseHex, seed) {
  const size = 512;
  const rand = seededRandom(seed);
  const color = new THREE.Color(baseHex);
  const r0 = Math.round(color.r * 255);
  const g0 = Math.round(color.g * 255);
  const b0 = Math.round(color.b * 255);

  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size);
  const { canvas: cRough, ctx: rCtx } = makeCanvas(size);

  ctx.fillStyle = '#181e22';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 8;
  const tileH = size / rows;
  const tileW = size / cols;

  for (let row = 0; row < rows; row += 1) {
    const y = row * tileH;
    const offset = (row % 2) * (tileW * 0.5);
    for (let col = -1; col <= cols; col += 1) {
      const x = col * tileW + offset;
      const shade = (rand() - 0.5) * 34;
      const rr = Math.max(46, Math.min(210, r0 * 1.48 + shade));
      const gg = Math.max(54, Math.min(218, g0 * 1.48 + shade));
      const bb = Math.max(62, Math.min(228, b0 * 1.5 + shade + (rand() - 0.4) * 12));
      const g = ctx.createLinearGradient(x, y, x, y + tileH);
      g.addColorStop(0, `rgb(${Math.round(rr * 0.78)},${Math.round(gg * 0.8)},${Math.round(bb * 0.84)})`);
      g.addColorStop(0.62, `rgb(${Math.round(rr)},${Math.round(gg)},${Math.round(bb)})`);
      g.addColorStop(1, `rgb(${Math.round(Math.min(235, rr * 1.2))},${Math.round(Math.min(240, gg * 1.2))},${Math.round(Math.min(245, bb * 1.22))})`);
      ctx.fillStyle = g;
      ctx.fillRect(x + 2, y + 1, tileW - 4, tileH - 3);
      // Bottom shadow lip of overlapping shingle.
      ctx.fillStyle = 'rgba(10,12,15,0.68)';
      ctx.fillRect(x + 1, y + tileH - 3, tileW - 2, 3);
      if (rand() > 0.72) {
        ctx.fillStyle = 'rgba(72,96,62,0.28)';
        ctx.fillRect(x + 2, y + tileH - 9, tileW - 4, 6);
      }

      const bVal = 140 + Math.floor(rand() * 85);
      const bg = bCtx.createLinearGradient(x, y, x, y + tileH);
      bg.addColorStop(0, '#505050');
      bg.addColorStop(0.9, `rgb(${bVal},${bVal},${bVal})`);
      bg.addColorStop(1, '#121212');
      bCtx.fillStyle = bg;
      bCtx.fillRect(x + 2, y + 1, tileW - 4, tileH - 2);

      const roughV = 115 + Math.floor(rand() * 90);
      rCtx.fillStyle = `rgb(${roughV},${roughV},${roughV})`;
      rCtx.fillRect(x + 2, y + 1, tileW - 4, tileH - 2);
    }
  }
  return {
    map: finishTexture(cCol, { srgb: true }),
    bumpMap: finishTexture(cBump),
    roughnessMap: finishTexture(cRough),
  };
}

function makeCobbleMaps(seed = 77) {
  const size = 512;
  const rand = seededRandom(seed);
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size);
  const { canvas: cRough, ctx: rCtx } = makeCanvas(size);

  ctx.fillStyle = '#2d332c';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let row = 0; row < rows; row += 1) {
    const y = row * rowH;
    let x = -Math.floor((row % 2) * 24);
    while (x < size) {
      const w = 38 + Math.floor(rand() * 24);
      const h = rowH - 6;
      const base = 92 + Math.floor(rand() * 44);
      const olive = Math.floor((rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${base + olive},${base + 4},${base - olive})`;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, w - 6, h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,252,240,0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Occasional mossy crevice between stones.
      if (rand() > 0.65) {
        ctx.fillStyle = 'rgba(58,76,48,0.34)';
        ctx.fillRect(x, y + rowH - 4, w, 4);
      }

      const bv = 165 + Math.floor(rand() * 70);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.beginPath();
      bCtx.roundRect(x + 3, y + 3, w - 6, h, 10);
      bCtx.fill();

      const rv = 110 + Math.floor(rand() * 90);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.beginPath();
      rCtx.roundRect(x + 3, y + 3, w - 6, h, 10);
      rCtx.fill();
      x += w;
    }
  }
  return {
    map: finishTexture(cCol, { srgb: true, repeatX: 5, repeatY: 5 }),
    bumpMap: finishTexture(cBump, { repeatX: 5, repeatY: 5 }),
    roughnessMap: finishTexture(cRough, { repeatX: 5, repeatY: 5 }),
  };
}

function makeWindowGlowTexture() {
  const { canvas, ctx } = makeCanvas(128);
  const bg = ctx.createRadialGradient(64, 72, 8, 64, 64, 78);
  bg.addColorStop(0, '#fff0c2');
  bg.addColorStop(0.5, '#f2b868');
  bg.addColorStop(0.88, '#8d5324');
  bg.addColorStop(1, '#3b2416');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 128);

  // Faint woven curtain drapes along left/right edges for domestic warmth.
  ctx.fillStyle = 'rgba(52,32,20,0.42)';
  ctx.fillRect(0, 0, 20, 128);
  ctx.fillRect(108, 0, 20, 128);
  ctx.fillStyle = 'rgba(70,42,24,0.22)';
  ctx.fillRect(20, 0, 10, 128);
  ctx.fillRect(98, 0, 10, 128);
  return finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

function makeDoorTexture() {
  const { canvas, ctx } = makeCanvas(256);
  ctx.fillStyle = '#4a3525';
  ctx.fillRect(0, 0, 256, 256);
  const planks = 4;
  for (let i = 0; i < planks; i += 1) {
    const px = i * (256 / planks);
    ctx.fillStyle = i % 2 === 0 ? '#503928' : '#443020';
    ctx.fillRect(px + 2, 0, 256 / planks - 4, 256);
    ctx.fillStyle = 'rgba(15,10,8,0.5)';
    ctx.fillRect(px, 0, 3, 256);
  }
  // Recessed plank cross-braces & iron strap hinges.
  ctx.fillStyle = '#3c2b1e';
  ctx.fillRect(8, 36, 240, 24);
  ctx.fillRect(8, 194, 240, 24);
  ctx.fillStyle = '#23282b';
  ctx.fillRect(0, 44, 118, 12);
  ctx.fillRect(0, 200, 118, 12);
  // Brass knob.
  ctx.fillStyle = '#d4af68';
  ctx.beginPath();
  ctx.arc(214, 134, 9, 0, Math.PI * 2);
  ctx.fill();
  return finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

function makeAwningTexture() {
  const { canvas, ctx } = makeCanvas(256);
  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#7d4f38' : '#cfc3a7';
    ctx.fillRect(i * sw, 0, sw, 256);
  }
  ctx.fillStyle = 'rgba(30,24,18,0.14)';
  for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 2);
  return finishTexture(canvas, { srgb: true, repeatX: 2, repeatY: 1 });
}

function makeSmokeSpriteTexture() {
  const { canvas, ctx } = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(232,235,233,0.75)');
  grad.addColorStop(0.42, 'rgba(206,212,212,0.38)');
  grad.addColorStop(0.75, 'rgba(175,184,186,0.12)');
  grad.addColorStop(1, 'rgba(160,170,172,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

function makeFlameSpriteTexture() {
  const { canvas, ctx } = makeCanvas(128);
  const grad = ctx.createRadialGradient(64, 96, 4, 64, 72, 58);
  grad.addColorStop(0, 'rgba(255,250,210,0.95)');
  grad.addColorStop(0.32, 'rgba(255,178,64,0.85)');
  grad.addColorStop(0.68, 'rgba(235,84,22,0.42)');
  grad.addColorStop(1, 'rgba(180,40,10,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finishTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping });
}

function loadBundledPbr(stem, tint, { repeat = 1.6, roughness = 0.9, metalness = 0, normalScale = 0.55 } = {}, trackedTextures) {
  const loader = new THREE.TextureLoader();
  const load = (kind) => {
    const tex = loader.load(`/assets/building-textures/${stem}_${kind}.jpg`);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 4;
    if (kind === 'diffuse') tex.colorSpace = THREE.SRGBColorSpace;
    trackedTextures.push(tex);
    return tex;
  };
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: load('diffuse'),
    normalMap: load('nor_gl'),
    roughnessMap: load('rough'),
    roughness,
    metalness,
    normalScale: new THREE.Vector2(normalScale, normalScale),
  });
}

export function createVillageMaterials() {
  const textures = [];
  const materials = [];
  const trackTex = (t) => { if (t) textures.push(t); return t; };
  const trackMat = (m) => { materials.push(m); return m; };
  const hasDom = typeof document !== 'undefined';

  let cobbleMat;
  let stoneMat;
  let darkStoneMat;
  let woodMat;
  let darkWoodMat;
  let doorMat;
  let awningMat;
  let windowBaseTex = null;
  let smokeTex = null;
  let flameTex = null;

  if (hasDom) {
    const cobble = makeCobbleMaps(77);
    trackTex(cobble.map); trackTex(cobble.bumpMap); trackTex(cobble.roughnessMap);
    cobbleMat = trackMat(new THREE.MeshStandardMaterial({
      map: cobble.map, bumpMap: cobble.bumpMap, bumpScale: 0.08,
      roughnessMap: cobble.roughnessMap, roughness: 0.88, metalness: 0.04,
    }));

    const plinth = makeStoneMasonryMaps(0x888d86, 41);
    trackTex(plinth.map); trackTex(plinth.bumpMap);
    stoneMat = trackMat(new THREE.MeshStandardMaterial({
      map: plinth.map, bumpMap: plinth.bumpMap, bumpScale: 0.09, roughness: 0.93,
    }));

    const darkMasonry = makeStoneMasonryMaps(0x5e635f, 99, { mossy: true });
    trackTex(darkMasonry.map); trackTex(darkMasonry.bumpMap);
    darkStoneMat = trackMat(new THREE.MeshStandardMaterial({
      map: darkMasonry.map, bumpMap: darkMasonry.bumpMap, bumpScale: 0.1, roughness: 0.95,
    }));

    woodMat = trackMat(loadBundledPbr('wood', 0xc2ab90, { repeat: 1.5, roughness: 0.86 }, textures));
    darkWoodMat = trackMat(loadBundledPbr('timber', 0x6f5a46, { repeat: 1.8, roughness: 0.9 }, textures));

    const doorTex = trackTex(makeDoorTexture());
    doorMat = trackMat(new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.84 }));

    const awningTex = trackTex(makeAwningTexture());
    awningMat = trackMat(new THREE.MeshStandardMaterial({
      map: awningTex, roughness: 0.92, side: THREE.DoubleSide,
    }));

    windowBaseTex = trackTex(makeWindowGlowTexture());
    smokeTex = trackTex(makeSmokeSpriteTexture());
    flameTex = trackTex(makeFlameSpriteTexture());
  } else {
    cobbleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x565a55, roughness: 0.92 }));
    stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5d625e, roughness: 0.94 }));
    darkStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x454a48, roughness: 0.96 }));
    woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.88 }));
    darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.9 }));
    doorMat = darkWoodMat;
    awningMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5a44, roughness: 0.92, side: THREE.DoubleSide }));
  }

  function makeCottageMaterials(spec, index) {
    if (!hasDom) {
      return {
        wallMat: trackMat(new THREE.MeshStandardMaterial({ color: spec.wallColor, roughness: 0.91 })),
        trimMat: trackMat(new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.88 })),
        shutterMat: trackMat(new THREE.MeshStandardMaterial({ color: spec.shutterColor || 0x2f4338, roughness: 0.84 })),
        roofMat: trackMat(new THREE.MeshStandardMaterial({ color: spec.roofColor, roughness: 0.86 })),
        winMat: trackMat(new THREE.MeshStandardMaterial({
          color: 0x3b484d, emissive: 0xffbe6d, emissiveIntensity: 0.15, roughness: 0.24,
        })),
      };
    }

    let wallMat;
    if (spec.style === 'stone') {
      const m = makeStoneMasonryMaps(spec.wallColor, 200 + index * 37, { mossy: true });
      trackTex(m.map); trackTex(m.bumpMap);
      wallMat = trackMat(new THREE.MeshStandardMaterial({
        map: m.map, bumpMap: m.bumpMap, bumpScale: 0.085, roughness: 0.93,
      }));
    } else {
      const m = makeClapboardMaps(spec.wallColor, 100 + index * 31);
      trackTex(m.map); trackTex(m.bumpMap);
      wallMat = trackMat(new THREE.MeshStandardMaterial({
        map: m.map, bumpMap: m.bumpMap, bumpScale: 0.065, roughness: 0.87,
      }));
    }

    const roofMaps = makeSlateShingleMaps(spec.roofColor, 300 + index * 43);
    trackTex(roofMaps.map); trackTex(roofMaps.bumpMap); trackTex(roofMaps.roughnessMap);
    const roofMat = trackMat(new THREE.MeshStandardMaterial({
      map: roofMaps.map, bumpMap: roofMaps.bumpMap, bumpScale: 0.09,
      roughnessMap: roofMaps.roughnessMap, roughness: 0.84, metalness: 0.1,
    }));

    const trimMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.86 }));
    trimMat.userData.gableWallMat = wallMat;

    const shutterMat = trackMat(new THREE.MeshStandardMaterial({
      color: spec.shutterColor || 0x2f4338, roughness: 0.82,
    }));

    const winMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x384246,
      map: windowBaseTex,
      emissive: 0xffc16e,
      emissiveMap: windowBaseTex,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.12,
    }));

    return { wallMat, trimMat, shutterMat, roofMat, winMat };
  }

  function dispose() {
    for (const tex of textures) tex.dispose?.();
    for (const mat of materials) mat.dispose?.();
  }

  return {
    cobbleMat,
    stoneMat,
    darkStoneMat,
    woodMat,
    darkWoodMat,
    doorMat,
    awningMat,
    smokeTex,
    flameTex,
    makeCottageMaterials,
    trackMat,
    dispose,
  };
}
