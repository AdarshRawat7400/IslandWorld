import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { createWaterNormalTexture } from './waterTextures.js';
import { isRenderingPlanarReflection, withPlanarReflectionGuard } from './planarReflection.js';

// A highland tarn in the open ground between the prison and west coast road.
// Its entire graded bank stays clear of the authored trails and structures.
export const INLAND_LAKE = Object.freeze({
  x: -70, z: -75, radiusX: 60, radiusZ: 48,
  waterLevel: 49, bankWidth: 16,
});

const WATER_SURFACE_Y = INLAND_LAKE.waterLevel + 0.04;
const LAKE_REFLECTION_MAX_DISTANCE = 260;
const LAKE_REFLECTION_FADE_START = 200;
const G = 9.81;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, value) => {
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const averageRadius = Math.sqrt(INLAND_LAKE.radiusX * INLAND_LAKE.radiusZ);

// Shared 8-component deep-water Gerstner wave spectrum for the highland tarn.
// Drives both GPU vertex displacement and CPU lakeWaterHeight/Normal queries.
const LAKE_WAVE_SPECS = [
  { angle: 0.22, wavelength: 19.5, weight: 0.24, steepness: 0.16, phase: 0.4 },
  { angle: -0.48, wavelength: 14.2, weight: 0.18, steepness: 0.18, phase: 1.9 },
  { angle: 0.85, wavelength: 11.4, weight: 0.14, steepness: 0.17, phase: 3.1 },
  { angle: 1.68, wavelength: 8.8, weight: 0.12, steepness: 0.19, phase: 0.8 },
  { angle: -1.12, wavelength: 6.7, weight: 0.10, steepness: 0.20, phase: 4.5 },
  { angle: 2.34, wavelength: 5.1, weight: 0.09, steepness: 0.21, phase: 2.2 },
  { angle: -2.05, wavelength: 3.9, weight: 0.07, steepness: 0.18, phase: 5.3 },
  { angle: 0.56, wavelength: 2.8, weight: 0.06, steepness: 0.16, phase: 1.3 },
];

export const LAKE_WAVES = Object.freeze(LAKE_WAVE_SPECS.map((spec) => {
  const k = (Math.PI * 2) / spec.wavelength;
  const omega = Math.sqrt(G * k);
  return Object.freeze({
    dx: Math.cos(spec.angle),
    dz: Math.sin(spec.angle),
    k,
    omega,
    weight: spec.weight,
    steepness: spec.steepness,
    phase: spec.phase,
  });
}));

function lakeAmplitude(wind = 0) {
  // Keeps calm-to-storm vertical range bounded while reacting visibly to gusts.
  return 0.019 + clamp(wind, 0, 1) * 0.032;
}

function shoreRadius(angle) {
  return 1 + 0.024 * Math.sin(angle * 3 + 0.52)
    + 0.018 * Math.sin(angle * 7 - 0.7)
    + 0.013 * Math.sin(angle * 11 + 1.1)
    + 0.007 * Math.sin(angle * 17 - 0.36)
    + 0.004 * Math.sin(angle * 29 + 0.82);
}

/** Approximate metres from the irregular waterline; negative is in the lake. */
export function lakeSignedDistance(x, z) {
  const dx = (x - INLAND_LAKE.x) / INLAND_LAKE.radiusX;
  const dz = (z - INLAND_LAKE.z) / INLAND_LAKE.radiusZ;
  const angle = Math.atan2(dz, dx);
  return (Math.hypot(dx, dz) - shoreRadius(angle)) * averageRadius;
}

export function isLake(x, z, margin = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const reach = Math.max(0, margin);
  if (x < INLAND_LAKE.x - INLAND_LAKE.radiusX - reach - 5
    || x > INLAND_LAKE.x + INLAND_LAKE.radiusX + reach + 5
    || z < INLAND_LAKE.z - INLAND_LAKE.radiusZ - reach - 5
    || z > INLAND_LAKE.z + INLAND_LAKE.radiusZ + reach + 5) return false;
  return lakeSignedDistance(x, z) <= margin;
}

/** Carve a shallow basin with a narrow, raised bank; preserve distant terrain. */
export function sculptLakeTerrain(originalHeight, x, z) {
  // The coarse 790 m island grid and dense vegetation both query this often.
  if (x < -160 || x > 20 || z < -150 || z > 5) return originalHeight;
  const distance = lakeSignedDistance(x, z);
  if (distance <= 0) {
    // Floor rises from 44.6 m to the 49 m waterline. All water remains above
    // ground; the outermost shallow edge is readable from foot level.
    const floor = 44.6 + 4.4 * smooth(-20, 0, distance);
    return Math.min(originalHeight, floor);
  }
  if (distance >= INLAND_LAKE.bankWidth + 8) return originalHeight;
  const bank = 49 + (Math.max(originalHeight, 50.1) - 49)
    * smooth(0, INLAND_LAKE.bankWidth, distance);
  if (distance <= INLAND_LAKE.bankWidth) return bank;
  return bank + (originalHeight - bank)
    * smooth(INLAND_LAKE.bankWidth, INLAND_LAKE.bankWidth + 8, distance);
}

/** Multi-directional Gerstner surface elevation matching the lake vertex shader. */
export function lakeWaterHeight(x, z, time = 0, wind = 0) {
  const distance = lakeSignedDistance(x, z);
  if (distance > 0) return null;
  const amp = lakeAmplitude(wind);
  const shoreMask = 1 - smooth(-5.0, 0.25, distance);
  let h = 0;
  for (let i = 0; i < LAKE_WAVES.length; i++) {
    const w = LAKE_WAVES[i];
    const phase = w.k * (w.dx * x + w.dz * z) - w.omega * time + w.phase;
    h += w.weight * Math.sin(phase);
  }
  return WATER_SURFACE_Y + h * amp * shoreMask;
}

/** Analytical Gerstner wave normal on the inland tarn (unit vector, y > 0). */
export function lakeWaterNormalAt(x, z, time = 0, wind = 0, out = new THREE.Vector3()) {
  const distance = lakeSignedDistance(x, z);
  if (distance > 0) return out.set(0, 1, 0);
  const amp = lakeAmplitude(wind);
  const shoreMask = 1 - smooth(-5.0, 0.25, distance);
  let nx = 0;
  let ny = 1;
  let nz = 0;
  for (let i = 0; i < LAKE_WAVES.length; i++) {
    const w = LAKE_WAVES[i];
    const phase = w.k * (w.dx * x + w.dz * z) - w.omega * time + w.phase;
    const ka = w.k * w.weight * amp * shoreMask;
    const c = Math.cos(phase);
    const s = Math.sin(phase);
    nx -= w.dx * ka * c;
    nz -= w.dz * ka * c;
    ny -= w.steepness * ka * s;
  }
  return out.set(nx, Math.max(0.05, ny), nz).normalize();
}

/**
 * Local XY lake disc (normal = +Z) so Three.js Water reflects vertically once
 * rotated -PI/2 around X and positioned at (INLAND_LAKE.x, WATER_SURFACE_Y, INLAND_LAKE.z).
 */
function lakeGeometry() {
  // The shoreline needs sub-metre angular spacing when viewed from the drone.
  const segments = 384;
  const rings = 22;
  const positions = new Float32Array((segments + 1) * (rings + 1) * 3);
  const shoreDistances = new Float32Array((segments + 1) * (rings + 1));
  const indices = [];
  const stride = rings + 1;
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const maxRadius = shoreRadius(angle) + (INLAND_LAKE.bankWidth + 1) / averageRadius;
    for (let j = 0; j <= rings; j++) {
      const radial = (j / rings) * maxRadius;
      const lx = Math.cos(angle) * radial * INLAND_LAKE.radiusX;
      // Rotate(-PI/2, X) maps local (lx, ly, 0) -> world (cx + lx, WATER_SURFACE_Y, cz - ly).
      const ly = -Math.sin(angle) * radial * INLAND_LAKE.radiusZ;
      const index = i * stride + j;
      positions.set([lx, ly, 0], index * 3);
      shoreDistances[index] = (radial - shoreRadius(angle)) * averageRadius;
      if (i < segments && j < rings) {
        const a = i * stride + j;
        // Winding yields +Z local normal -> +Y world normal after Rx(-PI/2).
        indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aShoreDistance', new THREE.BufferAttribute(shoreDistances, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

const LAKE_VERTEX_SHADER = /* glsl */`
  uniform mat4 textureMatrix;
  uniform float uTime;
  uniform float uWind;
  uniform vec4 uLakeWaveDirs[8];
  uniform vec4 uLakeWaveParams[8];

  attribute float aShoreDistance;

  varying vec4 mirrorCoord;
  varying vec4 worldPosition;
  varying float vShoreDistance;
  varying vec3 vWaveSlope;

  #include <common>
  #include <shadowmap_pars_vertex>
  #include <logdepthbuf_pars_vertex>

  void main() {
    vec4 baseWorld = modelMatrix * vec4(position, 1.0);
    // Project reflection coordinates onto the flat mirror plane y = WATER_SURFACE_Y.
    mirrorCoord = textureMatrix * baseWorld;

    float amp = 0.019 + clamp(uWind, 0.0, 1.0) * 0.032;
    float shoreMask = 1.0 - smoothstep(-5.0, 0.25, aShoreDistance);

    vec3 displaced = position;
    vec2 slope = vec2(0.0);
    float dispY = 0.0;
    vec2 dispXZ = vec2(0.0);
    for (int i = 0; i < 8; i++) {
      vec4 dir = uLakeWaveDirs[i];
      vec4 wave = uLakeWaveParams[i];
      float phase = dir.z * dot(dir.xy, baseWorld.xz) - dir.w * uTime + wave.z;
      float wa = wave.x * amp * shoreMask;
      float c = cos(phase);
      float s = sin(phase);
      dispXZ += dir.xy * (wave.y * wa * c);
      dispY += wa * s;
      slope += dir.xy * (dir.z * wa * c);
    }

    // In local XY space rotated -PI/2 around X: local +X = world +X, local +Y = world -Z, local +Z = world +Y.
    displaced.x += dispXZ.x;
    displaced.y -= dispXZ.y;
    displaced.z += dispY;

    worldPosition = modelMatrix * vec4(displaced, 1.0);
    vShoreDistance = aShoreDistance;
    vWaveSlope = vec3(-slope.x, 1.0, -slope.y);

    vec4 mvPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * mvPosition;

    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <logdepthbuf_vertex>
    #include <shadowmap_vertex>
  }
`;

const LAKE_FRAGMENT_SHADER = /* glsl */`
  uniform sampler2D mirrorSampler;
  uniform sampler2D normalSampler;
  uniform float time;
  uniform float size;
  uniform float distortionScale;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  uniform vec3 eye;
  uniform vec3 waterColor;

  uniform float uTime;
  uniform float uWind;
  uniform vec2 uWindDir;
  uniform vec3 uFog;
  uniform float uFogDensity;
  uniform vec3 uSkyZenith;
  uniform float uReflectionMix;
  uniform float uRain;

  varying vec4 mirrorCoord;
  varying vec4 worldPosition;
  varying float vShoreDistance;
  varying vec3 vWaveSlope;

  // Four rotated, non-harmonic UV octaves eliminate all parallel tiling stripes.
  vec3 sampleLakeNormal(vec2 xz) {
    float t = uTime * (0.38 + clamp(uWind, 0.0, 1.0) * 0.55);
    vec2 drift = uWindDir * t;

    vec2 uv0 = xz * 0.072 + drift * 0.12;
    vec2 uv1 = mat2(0.80, -0.60, 0.60, 0.80) * (xz * 0.135) - drift * 0.10 + vec2(0.17, 0.43);
    vec2 uv2 = mat2(0.36, 0.93, -0.93, 0.36) * (xz * 0.25) + vec2(t * 0.08, -t * 0.06);
    vec2 uv3 = mat2(-0.66, 0.75, -0.75, -0.66) * (xz * 0.46) + vec2(-t * 0.11, t * 0.09);

    vec3 n0 = texture2D(normalSampler, uv0).xyz * 2.0 - 1.0;
    vec3 n1 = texture2D(normalSampler, uv1).xyz * 2.0 - 1.0;
    vec3 n2 = texture2D(normalSampler, uv2).xyz * 2.0 - 1.0;
    vec3 n3 = texture2D(normalSampler, uv3).xyz * 2.0 - 1.0;

    // Fade very fine capillary chop at distance to prevent horizon shimmering.
    float dist = length(eye - worldPosition.xyz);
    float fineFade = 1.0 - smoothstep(40.0, 185.0, dist);
    float chop = mix(0.16, 0.52, clamp(uWind, 0.0, 1.0)) + uRain * 0.22;

    vec2 grad = (n0.xy * 0.36 + n1.xy * 0.30 + n2.xy * (0.22 * fineFade + 0.06)
      + n3.xy * (0.14 * fineFade)) * chop;
    return normalize(vec3(grad.x + vWaveSlope.x * 0.65, 1.0, grad.y + vWaveSlope.z * 0.65));
  }

  #include <common>
  #include <packing>
  #include <bsdfs>
  #include <logdepthbuf_pars_fragment>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>

  void main() {
    #include <logdepthbuf_fragment>

    float shoreFade = 1.0 - smoothstep(-1.7, 0.55, vShoreDistance);
    if (shoreFade <= 0.004) discard;

    vec3 surfaceNormal = sampleLakeNormal(worldPosition.xz);
    vec3 worldToEye = eye - worldPosition.xyz;
    float camDist = length(worldToEye);
    vec3 viewDir = worldToEye / max(camDist, 0.001);
    vec3 lightDir = normalize(sunDirection);

    // Subtle distortion keeps planar reflections of trees, sky, and cottages crisp.
    float distScale = 0.008 + 0.45 / max(camDist, 10.0);
    vec2 mirrorUv = mirrorCoord.xy / max(mirrorCoord.w, 0.0001);
    vec2 distortion = surfaceNormal.xz * distScale * distortionScale * 0.34;
    vec2 sampleUv = clamp(mirrorUv + distortion, vec2(0.004), vec2(0.996));
    vec3 planarReflection = texture2D(mirrorSampler, sampleUv).rgb;

    // Smooth atmospheric fallback reflection when camera is far from the lake.
    vec3 reflectDir = reflect(-viewDir, surfaceNormal);
    float skyElev = clamp(reflectDir.y, 0.0, 1.0);
    vec3 fallbackSky = mix(uFog, uSkyZenith, pow(skyElev, 0.58));
    vec3 reflection = mix(fallbackSky, planarReflection, clamp(uReflectionMix, 0.0, 1.0));
    // Darken bright overcast sky reflection slightly to preserve moody Shutter Island depth.
    reflection *= mix(0.62, 0.80, clamp(1.0 - skyElev * 0.45, 0.0, 1.0));

    // Real water IOR 1.333 -> low F0 overhead, smooth mirror ramp at grazing angles.
    float ndotv = clamp(dot(surfaceNormal, viewDir), 0.0, 1.0);
    float fresnel = 0.03 + 0.72 * pow(1.0 - ndotv, 3.6);

    // Deep cold highland tarn body with subtle damp pebble transition at the edge.
    float depthFactor = smoothstep(-0.2, -9.5, vShoreDistance);
    vec3 deepTint = waterColor * mix(0.82, 0.60, clamp(uWind, 0.0, 1.0));
    vec3 shallowTint = waterColor * vec3(1.28, 1.35, 1.24);
    vec3 bodyColor = mix(shallowTint, deepTint, depthFactor);

    // Subtle sunlight scatter in shadowed vs sunlit water; keep shadows atmospheric, never black.
    float shadowMask = mix(0.45, 1.0, getShadowMask());
    float ndotl = max(dot(surfaceNormal, lightDir), 0.0);
    vec3 diffuse = sunColor * ndotl * 0.08 * shadowMask;

    // Dual-lobe specular glint (soft sheen + crisp capillary sun/moon sparkles).
    vec3 halfVec = normalize(lightDir + viewDir);
    float ndoth = max(dot(surfaceNormal, halfVec), 0.0);
    float specBroad = pow(ndoth, 56.0) * 0.14;
    float specTight = pow(ndoth, 360.0) * 1.45;
    vec3 specular = sunColor * (specBroad + specTight) * shadowMask * (1.0 - uRain * 0.45);

    // Blend deep tarn body and real planar mirror via physical Fresnel.
    vec3 color = mix(bodyColor + diffuse, reflection, clamp(fresnel, 0.08, 0.68));
    color += specular;

    // Delicate wind-lapped shoreline meniscus/foam broken up by normal map ripples.
    float foamNoise = 0.50 + 0.50 * texture2D(normalSampler,
      worldPosition.xz * 0.24 + vec2(uTime * 0.025, -uTime * 0.019)).r;
    float lapWave = sin(vShoreDistance * 4.2 + uTime * (1.1 + uWind * 0.9)
      + foamNoise * 4.8);
    float shoreBand = (1.0 - smoothstep(-1.7, -0.05, vShoreDistance))
      * smoothstep(-2.2, -0.35, vShoreDistance);
    float foamMask = shoreBand * (0.20 + 0.80 * smoothstep(0.32, 0.94, lapWave))
      * foamNoise * (0.07 + 0.16 * clamp(uWind, 0.0, 1.0));
    vec3 foamColor = mix(vec3(0.70, 0.78, 0.80), uFog, 0.25);
    color = mix(color, foamColor, clamp(foamMask, 0.0, 0.34));

    // Match Three.js FogExp2 in linear space before tone mapping & sRGB encoding.
    float visibility = exp(-pow(camDist * uFogDensity, 2.0));
    color = mix(uFog, color, visibility);

    // Soften outermost shoreline alpha slightly for a wet feathered bank edge.
    float alpha = shoreFade * mix(0.78, 1.0, smoothstep(-0.15, -2.6, vShoreDistance));
    gl_FragColor = vec4(color, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Highland tarn rendered with Three.js planar-reflection Water, multi-directional
 * Gerstner waves, seamless normal-map chop, physical Fresnel, and shoreline foam.
 */
export function createInlandLake({
  renderProfile = null,
  normalTexture = null,
} = {}) {
  const ownsNormalTexture = !normalTexture;
  const waterNormals = normalTexture || createWaterNormalTexture(256);
  const reflectionSize = renderProfile && renderProfile.tier !== 'desktop' ? 256 : 512;

  const geometry = lakeGeometry();
  const water = new Water(geometry, {
    textureWidth: reflectionSize,
    textureHeight: reflectionSize,
    waterNormals,
    sunDirection: new THREE.Vector3(-0.32, 0.84, -0.43).normalize(),
    sunColor: 0xe4ece2,
    waterColor: 0x0a1e28,
    distortionScale: 0.42,
    clipBias: 0.004,
    side: THREE.DoubleSide,
    fog: false,
  });

  water.rotation.x = -Math.PI / 2;
  water.position.set(INLAND_LAKE.x, WATER_SURFACE_Y, INLAND_LAKE.z);
  water.name = 'Wind-rippled highland lake';
  water.frustumCulled = false;

  const material = water.material;
  material.transparent = true;
  material.depthWrite = false;
  material.vertexShader = LAKE_VERTEX_SHADER;
  material.fragmentShader = LAKE_FRAGMENT_SHADER;

  const waveDirs = LAKE_WAVES.map((w) => new THREE.Vector4(w.dx, w.dz, w.k, w.omega));
  const waveParams = LAKE_WAVES.map((w) => new THREE.Vector4(w.weight, w.steepness, w.phase, 0));

  // Add custom uniforms while retaining Water's built-in mirror/sun/eye uniforms.
  material.uniforms.uTime = { value: 0 };
  material.uniforms.uWind = { value: 0 };
  material.uniforms.uWindDir = { value: new THREE.Vector2(1, 0.18).normalize() };
  material.uniforms.uFog = { value: new THREE.Color(0x899b9b) };
  material.uniforms.uFogDensity = { value: 0.0027 };
  material.uniforms.uSkyZenith = { value: new THREE.Color(0x879797) };
  material.uniforms.uReflectionMix = { value: 1 };
  material.uniforms.uRain = { value: 0 };
  material.uniforms.uLakeWaveDirs = { value: waveDirs };
  material.uniforms.uLakeWaveParams = { value: waveParams };
  material.needsUpdate = true;

  // Wrap Water.onBeforeRender to skip expensive planar reflection passes when
  // the lake is far away or outside the camera frustum.
  const baseOnBeforeRender = water.onBeforeRender;
  const lakeCenter = new THREE.Vector3(INLAND_LAKE.x, WATER_SURFACE_Y, INLAND_LAKE.z);
  const lakeSphere = new THREE.Sphere(lakeCenter, 78);
  const frustum = new THREE.Frustum();
  const projScreenMatrix = new THREE.Matrix4();
  const camPos = new THREE.Vector3();

  water.onBeforeRender = function renderLakeReflection(renderer, scene, camera, ...rest) {
    if (isRenderingPlanarReflection()) return;
    camPos.setFromMatrixPosition(camera.matrixWorld);
    const dist = camPos.distanceTo(lakeCenter);
    if (dist > LAKE_REFLECTION_MAX_DISTANCE || camPos.y <= WATER_SURFACE_Y) {
      material.uniforms.uReflectionMix.value = 0;
      material.uniforms.eye.value.copy(camPos);
      return;
    }
    projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreenMatrix);
    if (!frustum.intersectsSphere(lakeSphere)) {
      material.uniforms.uReflectionMix.value = 0;
      material.uniforms.eye.value.copy(camPos);
      return;
    }
    material.uniforms.uReflectionMix.value = 1 - smooth(
      LAKE_REFLECTION_FADE_START, LAKE_REFLECTION_MAX_DISTANCE, dist,
    );
    withPlanarReflectionGuard(() => {
      baseOnBeforeRender.call(this, renderer, scene, camera, ...rest);
    });
  };

  function updateAtmosphere({
    elapsed = 0,
    wind = 0,
    windDirection = null,
    rain = 0,
    fogColor = null,
    fogDensity = null,
    skyColor = null,
    lightDirection = null,
    lightColor = null,
    waterTint = null,
  } = {}) {
    const u = material.uniforms;
    const clampedWind = clamp(wind, 0, 1);
    const clampedRain = clamp(rain, 0, 1);
    u.uTime.value = elapsed;
    u.time.value = elapsed;
    u.uWind.value = clampedWind;
    u.uRain.value = clampedRain;
    u.distortionScale.value = 0.28 + clampedWind * 0.82 + clampedRain * 0.32;
    if (windDirection) u.uWindDir.value.copy(windDirection);
    if (fogColor) u.uFog.value.copy(fogColor);
    if (fogDensity != null) u.uFogDensity.value = fogDensity;
    if (skyColor) u.uSkyZenith.value.copy(skyColor);
    if (lightDirection) u.sunDirection.value.copy(lightDirection).normalize();
    if (lightColor) u.sunColor.value.copy(lightColor);
    if (waterTint) u.waterColor.value.copy(waterTint);
  }

  function dispose() {
    geometry.dispose();
    material.dispose();
    const mirrorTex = material.uniforms.mirrorSampler?.value;
    if (mirrorTex?.dispose) mirrorTex.dispose();
    if (ownsNormalTexture && waterNormals?.dispose) waterNormals.dispose();
  }

  return {
    mesh: water,
    uniforms: material.uniforms,
    updateAtmosphere,
    dispose,
  };
}
