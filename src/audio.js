// CC0 field recordings are layered with original procedural ambience and cues.
// Missing/unsupported recordings fade back to synthesis. Sources: ../CREDITS.md.
// AudioContext is created only from start(), which should be called by a click/key gesture.

const RECORDINGS = {
  waves: ['ocean-wave-1.flac', 'ocean-wave-2.flac', 'ocean-wave-3.flac', 'ocean-wave-4.flac'],
  wind: 'wind.ogg',
  rain: 'rain.ogg',
  window: 'rain-on-window.wav',
};

// Keep the surf in the background; wind, dialogue cues, and soft piano carry
// the foreground. These levels still pass through the player's master volume.
const SEA_WAVE_PEAK = 0.72;
const SEA_BED_LEVEL = { shore: 0.055, inland: 0.04 };
const SEA_RECORDING_LEVEL = { shore: 0.09, inland: 0.065 };
export const DEFAULT_SEA_VOLUME = 1;

export const LANDMARK_AUDIO_SOURCES = Object.freeze({
  lighthouseFoghorn: Object.freeze({ x: -270, y: 42, z: -140 }),
  offshoreBuoy: Object.freeze({ x: 18, y: 2, z: 365 }),
  radioHouse: Object.freeze({ x: 150, y: 42, z: -55 }),
  signalTower: Object.freeze({ x: 59, y: 52, z: -228 }),
  southMooring: Object.freeze({ x: 0, y: 3, z: 315 }),
  northJetty: Object.freeze({ x: -65, y: 2, z: -315 }),
  lodgeStove: Object.freeze({ x: -84.6, y: 32, z: 181.8 }),
  gatehouseBrazier: Object.freeze({ x: -55.8, y: 44, z: 98.2 }),
  villageHearth: Object.freeze({ x: 10, y: 50, z: -130 }),
  pumpHouse: Object.freeze({ x: 125, y: 34, z: 130 }),
});

/** Choose the low-pass muffling frequency for outdoor weather beds. */
export function selectShelterCutoffHz({ indoors = false, inVehicle = false } = {}) {
  if (indoors) return 680;
  if (inVehicle) return 1450;
  return 18000;
}

/** Map player position/context flags into a distinct footstep foley surface. */
export function classifyFootstepSurface({
  onPier = false,
  sheltered = false,
  onRoad = false,
  nearShore = false,
  raining = false,
} = {}) {
  if (onPier) return 'wood';
  if (sheltered) return 'concrete';
  if (onRoad) return raining ? 'wet' : 'gravel';
  if (nearShore || raining) return 'wet';
  return 'grass';
}

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

function level(value, fallback = 0) {
  if (typeof value === 'boolean') return value ? 1 : 0;
  const number = Number(value);
  return Number.isFinite(number) ? clamp(number) : fallback;
}

function readWeather(weather) {
  if (typeof weather === 'number') {
    const intensity = level(weather);
    return { wind: 0.25 + intensity * 0.7, rain: intensity, storm: intensity };
  }

  if (typeof weather === 'string') {
    const name = weather.toLowerCase();
    if (/storm|squall|thunder/.test(name)) return { wind: 1, rain: 1, storm: 1 };
    if (/rain|shower/.test(name)) return { wind: 0.55, rain: 0.72, storm: 0.25 };
    if (/mist|fog|overcast/.test(name)) return { wind: 0.3, rain: 0.07, storm: 0.08 };
    return { wind: 0.22, rain: 0, storm: 0 };
  }

  if (weather && typeof weather === 'object') {
    const intensity = level(weather.intensity, 0);
    return {
      wind: level(weather.wind, 0.25 + intensity * 0.65),
      rain: level(weather.rain, intensity),
      storm: level(weather.storm, intensity),
    };
  }

  return { wind: 0.3, rain: 0.1, storm: 0.08 };
}

function readLocation(location) {
  const name = String(
    typeof location === 'string'
      ? location
      : location?.id ?? location?.name ?? location?.type ?? 'shore',
  ).toLowerCase();
  const inside = typeof location === 'object' && location !== null && 'indoors' in location
    ? Boolean(location.indoors)
    : /inside|interior|house|lodge|archive|room|station|bunker|tunnel/.test(name);
  const nearMachinery = /station|tower|generator|pump|tunnel|bunker|radio/.test(name);
  const shore = /shore|beach|landing|dock|pier|cliff|headland|coast/.test(name);
  const lake = /lake/.test(name);
  return { inside, nearMachinery, shore, lake };
}

// Keep the sea control downstream of the procedural bed and the wave-recording
// bus. Wind, rain, window rain, and cues have independent paths to the master.
export function selectAmbienceTargets({ weather = 'mist', location = 'shore', elapsed = 0,
  recordings = {}, seaVolume = DEFAULT_SEA_VOLUME } = {}) {
  const conditions = readWeather(weather);
  const place = readLocation(location);
  const seaSwell = 0.84 + 0.14 * Math.sin(elapsed * 0.64) + 0.07 * Math.sin(elapsed * 0.29);
  // Broad squalls sit under shorter gusts, so exposed storm scenes breathe
  // without turning the wind recording into a steady wall of noise.
  const windSwell = 0.76 + 0.12 * Math.sin(elapsed * 0.31 + 1.7)
    + conditions.wind * 0.20 * Math.max(0, Math.sin(elapsed * 0.83 + 0.9));
  const outdoors = place.inside ? 0.3 : 1;
  const hasWaves = Boolean(recordings.waves);
  const hasWind = Boolean(recordings.wind);
  const hasRain = Boolean(recordings.rain);
  const sea = level(seaVolume, DEFAULT_SEA_VOLUME);
  return {
    seaBed: (place.lake ? 0.009 : place.shore ? SEA_BED_LEVEL.shore : SEA_BED_LEVEL.inland)
      * (place.inside ? 0.27 : 1) * seaSwell * (hasWaves ? 0.32 : 1) * sea,
    seaRecording: hasWaves
      ? (place.lake ? 0.012 : place.shore ? SEA_RECORDING_LEVEL.shore : SEA_RECORDING_LEVEL.inland)
        * (place.inside ? 0.2 : 1) * sea : 0,
    windBed: (0.035 + conditions.wind * 0.105) * outdoors * windSwell * (hasWind ? 0.2 : 1),
    rainBed: conditions.rain * 0.085 * (place.inside ? 0.25 : 1) * (hasRain ? 0.18 : 1),
    windRecording: hasWind ? (0.055 + conditions.wind * 0.22) * outdoors * windSwell : 0,
    rainRecording: hasRain ? conditions.rain * 0.15 * (place.inside ? 0.14 : 1) : 0,
    windowRecording: recordings.window && place.inside ? conditions.rain * 0.11 : 0,
    hum: place.nearMachinery ? 0.023 : place.inside ? 0.008 : 0.002,
  };
}

function makeNoiseBuffer(context, seconds = 7) {
  const size = Math.ceil(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, size, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < size; i += 1) samples[i] = Math.random() * 2 - 1;
  // Blend the last few milliseconds toward the start to hide the loop seam.
  const blend = Math.min(2048, Math.floor(size / 8));
  for (let i = 0; i < blend; i += 1) {
    const at = size - blend + i;
    const weight = (i + 1) / blend;
    samples[at] = samples[at] * (1 - weight) + samples[blend - 1 - i] * weight;
  }
  return buffer;
}

export function createAudio() {
  let context = null;
  let noise = null;
  let master = null;
  let ambienceFilter = null;
  let seaGain = null;
  let windGain = null;
  let rainGain = null;
  let humGain = null;
  let engineGain = null;
  let engineLow = null;
  let engineHigh = null;
  let recordedGains = null;
  let recordedBuffers = null;
  let waveBuffers = [];
  let waveIndex = 0;
  let nextWaveTime = 0;
  let loadingController = null;
  let muted = false;
  let volume = 1;
  let seaVolume = DEFAULT_SEA_VOLUME;
  let elapsed = 0;
  let nextCreakAt = 27;
  let nextFoghornAt = 36;
  let nextBuoyAt = 52;
  let nextRadioAt = 44;
  let nextMooringAt = 60;
  let nextFireCrackleAt = 0.8;
  let nextHeartbeatAt = 0;
  let nextPumpAt = 1.6;
  let lastControlTime = -Infinity;
  let lastListenerAt = -Infinity;
  let lastListenerX = Infinity;
  let lastListenerY = Infinity;
  let lastListenerZ = Infinity;
  let lastListenerYaw = Infinity;
  let currentWeather = 'mist';
  let currentLocation = 'shore';
  let vehicleEngine = { running: false, effort: 0, proximity: 1 };
  const runningSources = [];
  const activeWaves = new Set();

  function noiseLayer(filters, rate, destination = master) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    let output = source;
    for (const [type, frequency, q] of filters) {
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      output.connect(filter);
      output = filter;
    }
    const gain = context.createGain();
    gain.gain.value = 0;
    output.connect(gain);
    gain.connect(destination);
    source.start();
    runningSources.push(source);
    return gain;
  }

  function oscillator(frequency, type, destination, volume = 1) {
    const source = context.createOscillator();
    const gain = context.createGain();
    source.type = type;
    source.frequency.value = frequency;
    gain.gain.value = volume;
    source.connect(gain).connect(destination);
    source.start();
    runningSources.push(source);
    return source;
  }

  function setTarget(gain, value, timeConstant = 0.34) {
    gain.gain.setTargetAtTime(Math.max(0, value), context.currentTime, timeConstant);
  }

  function startRecordedLoop(name, buffer, expectedContext) {
    if (context !== expectedContext || !recordedGains || context.state === 'closed') return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(recordedGains[name]);
    source.start();
    runningSources.push(source);
    recordedBuffers[name] = buffer;
    lastControlTime = -Infinity;
  }

  function scheduleWaves() {
    if (!context || !recordedGains || context.state === 'closed') return;
    if (seaVolume <= 0) return;
    const available = waveBuffers.filter(Boolean);
    if (!available.length) return;
    if (nextWaveTime < context.currentTime + 0.04) nextWaveTime = context.currentTime + 0.04;

    // Crossfade individual field recordings rather than hard-looping a short wave.
    for (let count = 0; nextWaveTime < context.currentTime + 5 && count < 5; count += 1) {
      const buffer = available[waveIndex % available.length];
      const source = context.createBufferSource();
      const gain = context.createGain();
      const playbackRate = 0.94 + Math.random() * 0.12;
      const duration = buffer.duration / playbackRate;
      const startAt = nextWaveTime;
      const endAt = startAt + duration;
      const fade = Math.min(0.6, duration * 0.22);
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(SEA_WAVE_PEAK, startAt + fade);
      gain.gain.setValueAtTime(SEA_WAVE_PEAK, endAt - fade);
      gain.gain.linearRampToValueAtTime(0.0001, endAt);
      source.connect(gain).connect(recordedGains.sea);
      source.onended = () => activeWaves.delete(source);
      source.start(startAt);
      source.stop(endAt + 0.02);
      activeWaves.add(source);
      nextWaveTime = endAt - fade;
      waveIndex += 1;
    }
  }

  function loadRecordings(expectedContext) {
    loadingController = new AbortController();
    const signal = loadingController.signal;
    const decode = async (file) => {
      const url = new URL(`assets/audio/${file}`, document.baseURI);
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`Audio asset unavailable: ${file}`);
      return expectedContext.decodeAudioData(await response.arrayBuffer());
    };

    RECORDINGS.waves.forEach((file, index) => {
      void decode(file).then((buffer) => {
        if (context !== expectedContext) return;
        waveBuffers[index] = buffer;
        lastControlTime = -Infinity;
        scheduleWaves();
      }).catch(() => { /* Procedural surf remains available. */ });
    });
    for (const name of ['wind', 'rain', 'window']) {
      void decode(RECORDINGS[name])
        .then((buffer) => startRecordedLoop(name, buffer, expectedContext))
        .catch(() => { /* Procedural ambience remains available. */ });
    }
  }

  function update(dt = 0, weather = currentWeather, location = currentLocation) {
    currentWeather = weather ?? currentWeather;
    currentLocation = location ?? currentLocation;
    if (Number.isFinite(dt) && dt > 0) elapsed += Math.min(dt, 0.25);
    if (!context || context.state === 'closed') return;

    scheduleWaves();

    // Throttle AudioParam automation if the game calls update every frame.
    const now = context.currentTime;
    if (now - lastControlTime < 0.09) return;
    lastControlTime = now;

    const mix = selectAmbienceTargets({ weather: currentWeather, location: currentLocation,
      elapsed, seaVolume, recordings: { waves: waveBuffers.some(Boolean),
        wind: recordedBuffers.wind, rain: recordedBuffers.rain,
        window: recordedBuffers.window } });
    setTarget(seaGain, mix.seaBed);
    setTarget(windGain, mix.windBed);
    setTarget(rainGain, mix.rainBed);
    setTarget(recordedGains.sea, mix.seaRecording);
    setTarget(recordedGains.wind, mix.windRecording);
    setTarget(recordedGains.rain, mix.rainRecording);
    setTarget(recordedGains.window, mix.windowRecording);
    setTarget(humGain, mix.hum, 0.65);
    const effort = clamp(vehicleEngine.effort);
    setTarget(engineGain, vehicleEngine.running
      ? (0.014 + effort * 0.012) * clamp(vehicleEngine.proximity) : 0, 0.18);
    engineLow.frequency.setTargetAtTime(40 + effort * 72, now, 0.12);
    engineHigh.frequency.setTargetAtTime(81 + effort * 144, now, 0.12);
    const place = readLocation(currentLocation);
    const conditions = readWeather(currentWeather);
    if (ambienceFilter) {
      const inVehicle = typeof currentLocation === 'object' && Boolean(currentLocation?.inVehicle);
      const cutoff = selectShelterCutoffHz({ indoors: place.inside, inVehicle });
      ambienceFilter.frequency.setTargetAtTime(cutoff, now, 0.38);
    }
    if (elapsed > nextCreakAt && place.inside) {
      playCreak();
      nextCreakAt = elapsed + 24 + Math.random() * 24;
    }
    if (!place.inside && elapsed > nextFoghornAt && (conditions.storm > 0.05 || conditions.rain > 0.04)) {
      playFoghorn(-0.55 + Math.random() * 0.45);
      nextFoghornAt = elapsed + (conditions.storm > 0.6 ? 42 : 64) + Math.random() * 34;
    }
    if (!place.inside && place.shore && elapsed > nextBuoyAt) {
      playBuoyBell(0.25 + Math.random() * 0.45);
      nextBuoyAt = elapsed + 38 + Math.random() * 44;
    }
    const locId = String(typeof currentLocation === 'string'
      ? currentLocation : currentLocation?.id ?? '').toLowerCase();
    if (elapsed > nextRadioAt && /radio|tower/.test(locId)) {
      const src = locId.includes('tower')
        ? LANDMARK_AUDIO_SOURCES.signalTower : LANDMARK_AUDIO_SOURCES.radioHouse;
      playRadioDrift(-0.35 + Math.random() * 0.7, src);
      nextRadioAt = elapsed + 26 + Math.random() * 24;
    }
    if (!place.inside && elapsed > nextMooringAt && /landing|jetty|dock|pier/.test(locId)) {
      const src = locId.includes('jetty')
        ? LANDMARK_AUDIO_SOURCES.northJetty : LANDMARK_AUDIO_SOURCES.southMooring;
      playMooringCreak(-0.4 + Math.random() * 0.8, src);
      nextMooringAt = elapsed + 34 + Math.random() * 32;
    }
    if (elapsed > nextFireCrackleAt && Number.isFinite(lastListenerX) && Number.isFinite(lastListenerZ)) {
      const stove = LANDMARK_AUDIO_SOURCES.lodgeStove;
      const brazier = LANDMARK_AUDIO_SOURCES.gatehouseBrazier;
      const village = LANDMARK_AUDIO_SOURCES.villageHearth;
      const dStove = Math.hypot(lastListenerX - stove.x, lastListenerZ - stove.z);
      const dBrazier = Math.hypot(lastListenerX - brazier.x, lastListenerZ - brazier.z);
      const dVillage = Math.hypot(lastListenerX - village.x, lastListenerZ - village.z);
      let nearestPos = stove;
      let nearestDist = dStove;
      if (dBrazier < nearestDist) { nearestPos = brazier; nearestDist = dBrazier; }
      if (dVillage < nearestDist) { nearestPos = village; nearestDist = dVillage; }
      if (nearestDist < 18) {
        playFireCrackle(nearestPos, clamp(1 - nearestDist / 18, 0.15, 1));
        nextFireCrackleAt = elapsed + 0.42 + Math.random() * 0.85;
      } else {
        nextFireCrackleAt = elapsed + 1.2;
      }
    }
    if (elapsed > nextPumpAt && Number.isFinite(lastListenerX) && Number.isFinite(lastListenerZ)) {
      const pump = LANDMARK_AUDIO_SOURCES.pumpHouse;
      const dPump = Math.hypot(lastListenerX - pump.x, lastListenerZ - pump.z);
      if (dPump < 45) {
        playPumpThrum(pump, clamp(1 - dPump / 45, 0.15, 1));
        nextPumpAt = elapsed + 1.65;
      } else {
        nextPumpAt = elapsed + 2.5;
      }
    }
  }

  function start() {
    if (context && context.state !== 'closed') return context.resume().then(() => true).catch(() => false);
    const AudioContextType = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContextType) return Promise.resolve(false);

    try {
      context = new AudioContextType();
      noise = makeNoiseBuffer(context);
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);

      ambienceFilter = context.createBiquadFilter();
      ambienceFilter.type = 'lowpass';
      ambienceFilter.frequency.value = 18000;
      ambienceFilter.Q.value = 0.55;
      ambienceFilter.connect(master);

      seaGain = noiseLayer([['lowpass', 1150, 0.45], ['highpass', 55, 0.4]], 0.93, ambienceFilter);
      windGain = noiseLayer([['bandpass', 330, 0.42]], 1.07, ambienceFilter);
      rainGain = noiseLayer([['highpass', 1300, 0.7], ['lowpass', 7600, 0.7]], 1.19, ambienceFilter);

      humGain = context.createGain();
      humGain.gain.value = 0;
      humGain.connect(master);
      oscillator(55, 'sine', humGain, 0.65);
      oscillator(110, 'sine', humGain, 0.22);

      // A restrained, original engine layer gives the period cars a low idle
      // and rising harmonic pulse without masking dialogue or soft piano.
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineGain.connect(master);
      engineLow = oscillator(40, 'triangle', engineGain, 0.72);
      engineHigh = oscillator(81, 'sawtooth', engineGain, 0.12);

      recordedGains = {};
      recordedBuffers = { wind: null, rain: null, window: null };
      waveBuffers = new Array(RECORDINGS.waves.length).fill(null);
      waveIndex = 0;
      nextWaveTime = 0;
      for (const name of ['sea', 'wind', 'rain', 'window']) {
        const gain = context.createGain();
        gain.gain.value = 0;
        // Rain on window glass bypasses the exterior roof muffling filter.
        gain.connect(name === 'window' ? master : ambienceFilter);
        recordedGains[name] = gain;
      }

      lastControlTime = -Infinity;
      lastListenerAt = -Infinity;
      update(0, currentWeather, currentLocation);
      master.gain.setTargetAtTime(muted ? 0 : 0.82 * volume, context.currentTime, 0.55);
      loadRecordings(context);
      return context.resume().then(() => true).catch(() => false);
    } catch {
      if (context && context.state !== 'closed') context.close().catch(() => {});
      context = null;
      return Promise.resolve(false);
    }
  }

  function burst({ frequency = 800, duration = 0.12, volume = 0.1, highpass = false }) {
    if (!context || context.state !== 'running') return;
    const when = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = highpass ? 'highpass' : 'lowpass';
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(when, Math.random() * Math.max(0.1, noise.duration - duration - 0.1), duration);
    source.stop(when + duration + 0.01);
  }

  function tone(frequency, duration, volume, type = 'sine', endFrequency = frequency) {
    if (!context || context.state !== 'running') return;
    const when = context.currentTime;
    const source = context.createOscillator();
    const gain = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(frequency, when);
    source.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), when + duration);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(gain).connect(master);
    source.start(when);
    source.stop(when + duration + 0.01);
  }

  function playInteraction() {
    burst({ frequency: 850, duration: 0.11, volume: 0.07 });
    tone(140, 0.1, 0.035, 'sine', 85);
  }

  function playRadio() {
    burst({ frequency: 1050, duration: 0.3, volume: 0.11, highpass: true });
    tone(218, 0.24, 0.018, 'triangle', 174);
  }

  function spatialOutput(position, panFallback = 0, refDistance = 32, maxDistance = 520) {
    if (position && typeof context?.createPanner === 'function') {
      const panner = context.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = refDistance;
      panner.maxDistance = maxDistance;
      panner.rolloffFactor = 0.65;
      if (panner.positionX) {
        panner.positionX.value = position.x;
        panner.positionY.value = position.y;
        panner.positionZ.value = position.z;
      } else {
        panner.setPosition?.(position.x, position.y, position.z);
      }
      panner.connect(master);
      return panner;
    }
    const stereo = typeof context?.createStereoPanner === 'function'
      ? context.createStereoPanner() : null;
    if (stereo) {
      stereo.pan.value = clamp(Number.isFinite(panFallback) ? panFallback : 0, -0.85, 0.85);
      stereo.connect(master);
      return stereo;
    }
    return master;
  }

  function setListener(x = 0, y = 0, z = 0, yaw = 0) {
    const listener = context?.listener;
    if (!listener || context.state === 'closed') return;
    const now = context.currentTime;
    const moved = !Number.isFinite(lastListenerX)
      || Math.abs(x - lastListenerX) > 0.08
      || Math.abs(y - lastListenerY) > 0.08
      || Math.abs(z - lastListenerZ) > 0.08
      || Math.abs(yaw - lastListenerYaw) > 0.01;
    if (lastListenerAt !== -Infinity && (!moved || now - lastListenerAt < 0.05)) return;
    lastListenerAt = now;
    lastListenerX = x;
    lastListenerY = y;
    lastListenerZ = z;
    lastListenerYaw = yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    if (listener.positionX) {
      listener.positionX.value = x;
      listener.positionY.value = y;
      listener.positionZ.value = z;
      listener.forwardX.value = fx;
      listener.forwardY.value = 0;
      listener.forwardZ.value = fz;
      listener.upX.value = 0;
      listener.upY.value = 1;
      listener.upZ.value = 0;
    } else {
      listener.setPosition?.(x, y, z);
      listener.setOrientation?.(fx, 0, fz, 0, 1, 0);
    }
  }

  function playFootstep(surface = 'grass') {
    const name = String(surface).toLowerCase();
    const jitter = (Math.random() - 0.5) * 18;
    if (name.includes('wood') || name.includes('pier') || name.includes('boardwalk')) {
      burst({ frequency: 540, duration: 0.08, volume: 0.045 });
      tone(142 + jitter, 0.095, 0.022, 'triangle', 74);
    } else if (name.includes('concrete') || name.includes('floor') || name.includes('stone')) {
      burst({ frequency: 1450, duration: 0.06, volume: 0.038, highpass: true });
      tone(168 + jitter, 0.05, 0.015, 'sine', 96);
    } else if (name.includes('gravel') || name.includes('road')) {
      burst({ frequency: 1650, duration: 0.115, volume: 0.044, highpass: true });
      burst({ frequency: 820, duration: 0.08, volume: 0.03 });
      tone(98 + jitter * 0.5, 0.075, 0.01, 'sine', 62);
    } else if (name.includes('wet') || name.includes('mud') || name.includes('shore')) {
      burst({ frequency: 1200, duration: 0.11, volume: 0.055 });
      tone(92 + jitter * 0.7, 0.085, 0.013, 'sine', 55);
    } else {
      burst({ frequency: 610, duration: 0.095, volume: 0.032 });
      tone(86 + jitter * 0.5, 0.08, 0.009, 'sine', 52);
    }
  }

  function playCreak() {
    burst({ frequency: 520, duration: 0.38, volume: 0.015 });
    tone(165, 0.45, 0.008, 'triangle', 112);
  }

  function playFallStart() {
    burst({ frequency: 1350, duration: 0.64, volume: 0.058, highpass: true });
  }

  function playFallImpact() {
    burst({ frequency: 1700, duration: 0.47, volume: 0.11 });
    burst({ frequency: 430, duration: 0.62, volume: 0.052 });
    tone(74, 0.36, 0.023, 'sine', 48);
  }

  function playBirdCall(distance = 24) {
    if (!context || context.state !== 'running') return;
    // Two quiet, uneven gull notes. The bird renderer decides when a flock is
    // active; its distance controls level in the ambient mix.
    const proximity = clamp(1 - Math.max(0, distance - 8) / 105);
    if (proximity <= 0) return;
    const now = context.currentTime;
    for (const [delay, startHz, endHz, seconds, strength] of [
      [0, 760, 490, 0.23, 0.014],
      [0.31, 650, 890, 0.17, 0.008],
    ]) {
      const at = now + delay;
      const source = context.createOscillator();
      const gain = context.createGain();
      source.type = 'triangle';
      source.frequency.setValueAtTime(startHz, at);
      source.frequency.exponentialRampToValueAtTime(endHz, at + seconds);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(strength * proximity, at + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      source.connect(gain).connect(master);
      source.start(at);
      source.stop(at + seconds + 0.01);
    }
  }

  function playThunder(pan = 0) {
    if (!context || context.state !== 'running' || !noise) return;
    // A short, distant crack follows the flash, then a rolling low-frequency
    // rumble. Both are synthesized from the same in-memory noise as the wind.
    const stereo = typeof context.createStereoPanner === 'function'
      ? context.createStereoPanner() : null;
    if (stereo) {
      stereo.pan.value = clamp(Number.isFinite(pan) ? pan : 0, -0.8, 0.8);
      stereo.connect(master);
    }
    const output = stereo ?? master;
    const startAt = context.currentTime + 0.45 + Math.random() * 0.65;
    const crack = context.createBufferSource();
    crack.buffer = noise;
    const crackFilter = context.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.value = 1050;
    crackFilter.Q.value = 0.45;
    const crackGain = context.createGain();
    crackGain.gain.setValueAtTime(0.0001, startAt);
    crackGain.gain.exponentialRampToValueAtTime(0.13, startAt + 0.013);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.31);
    crack.connect(crackFilter).connect(crackGain).connect(output);
    crack.start(startAt, Math.random() * 3, 0.32);

    const rumble = context.createBufferSource();
    rumble.buffer = noise;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.setValueAtTime(290, startAt);
    low.frequency.exponentialRampToValueAtTime(95, startAt + 4.8);
    const rumbleGain = context.createGain();
    rumbleGain.gain.setValueAtTime(0.0001, startAt);
    rumbleGain.gain.exponentialRampToValueAtTime(0.16, startAt + 0.11);
    rumbleGain.gain.exponentialRampToValueAtTime(0.09, startAt + 0.8);
    rumbleGain.gain.exponentialRampToValueAtTime(0.12, startAt + 1.5);
    rumbleGain.gain.exponentialRampToValueAtTime(0.05, startAt + 2.9);
    rumbleGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 4.8);
    rumble.connect(low).connect(rumbleGain).connect(output);
    rumble.start(startAt, Math.random() * 1.6, 4.85);
  }

  function playFoghorn(pan = -0.35, position = LANDMARK_AUDIO_SOURCES.lighthouseFoghorn) {
    if (!context || context.state !== 'running') return;
    // Distant two-tone nautical foghorn rolling across misty water.
    const output = spatialOutput(position, pan, 65, 900);
    const now = context.currentTime;
    const duration = 3.8;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(210, now);
    filter.frequency.linearRampToValueAtTime(295, now + 0.9);
    filter.frequency.linearRampToValueAtTime(160, now + duration);
    filter.Q.value = 1.4;
    const env = context.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.042, now + 0.55);
    env.gain.setValueAtTime(0.036, now + 2.35);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    filter.connect(env).connect(output);

    for (const [hz, type, weight] of [
      [69.3, 'sawtooth', 0.68],
      [103.8, 'triangle', 0.34],
      [68.4, 'sine', 0.3],
    ]) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.linearRampToValueAtTime(hz * 0.985, now + duration);
      gain.gain.value = weight;
      osc.connect(gain).connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }
  }

  function playBuoyBell(pan = 0.35, position = LANDMARK_AUDIO_SOURCES.offshoreBuoy) {
    if (!context || context.state !== 'running') return;
    // Faint, weathered brass bell rocking on an offshore buoy.
    const output = spatialOutput(position, pan, 45, 700);
    const now = context.currentTime;
    const strikes = [0, 1.35 + Math.random() * 0.55];
    for (const offset of strikes) {
      const at = now + offset;
      const strength = offset === 0 ? 1 : 0.62;
      for (const [hz, decay, levelGain] of [
        [293.66, 2.4, 0.014],
        [442.5, 1.75, 0.008],
        [698.4, 1.15, 0.0045],
      ]) {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(levelGain * strength, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
        osc.connect(gain).connect(output);
        osc.start(at);
        osc.stop(at + decay + 0.04);
      }
    }
  }

  function playRadioDrift(pan = 0, position = LANDMARK_AUDIO_SOURCES.radioHouse) {
    if (!context || context.state !== 'running' || !noise) return;
    // Faint shortwave static sweep + distant 3-pulse carrier whisper near aerials.
    const output = spatialOutput(position, pan, 26, 260);
    const now = context.currentTime;
    const hiss = context.createBufferSource();
    hiss.buffer = noise;
    const bp = context.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.7);
    bp.frequency.exponentialRampToValueAtTime(980, now + 1.6);
    bp.Q.value = 3.2;
    const hissEnv = context.createGain();
    hissEnv.gain.setValueAtTime(0.0001, now);
    hissEnv.gain.linearRampToValueAtTime(0.014, now + 0.35);
    hissEnv.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
    hiss.connect(bp).connect(hissEnv).connect(output);
    hiss.start(now, Math.random() * 2, 1.7);

    for (const [offset, hz, len] of [[0.2, 880, 0.16], [0.55, 880, 0.14], [0.95, 784, 0.34]]) {
      const at = now + offset;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.006, at + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
      osc.connect(gain).connect(output);
      osc.start(at);
      osc.stop(at + len + 0.03);
    }
  }

  function playMooringCreak(pan = 0, position = LANDMARK_AUDIO_SOURCES.southMooring) {
    if (!context || context.state !== 'running') return;
    // Low weathered timber/rope groan beside the landing pier.
    const output = spatialOutput(position, pan, 18, 180);
    const now = context.currentTime;
    const duration = 0.9 + Math.random() * 0.45;
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const env = context.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(64 + Math.random() * 14, now);
    osc.frequency.linearRampToValueAtTime(48, now + duration);
    filter.type = 'bandpass';
    filter.frequency.value = 185;
    filter.Q.value = 4.2;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.016, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(filter).connect(env).connect(output);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  function playPageTurn() {
    burst({ frequency: 2400, duration: 0.14, volume: 0.032, highpass: true });
    burst({ frequency: 1150, duration: 0.09, volume: 0.018 });
  }

  function playFireCrackle(position = LANDMARK_AUDIO_SOURCES.lodgeStove, intensity = 0.7) {
    if (!context || context.state !== 'running' || !noise) return;
    const output = spatialOutput(position, 0, 3.2, 22);
    const strength = clamp(intensity, 0.1, 1);
    const now = context.currentTime;
    const pops = Math.random() > 0.45 ? 2 : 1;
    for (let i = 0; i < pops; i += 1) {
      const at = now + i * (0.04 + Math.random() * 0.09);
      const src = context.createBufferSource();
      src.buffer = noise;
      const bp = context.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1900 + Math.random() * 1900;
      bp.Q.value = 2.6;
      const env = context.createGain();
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime((0.035 + Math.random() * 0.04) * strength, at + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.035 + Math.random() * 0.04);
      src.connect(bp).connect(env).connect(output);
      src.start(at, Math.random() * 2.5, 0.09);
    }
  }

  function playHeartbeat(strength = 0.5) {
    if (!context || context.state !== 'running') return;
    if (elapsed < nextHeartbeatAt) return;
    const level = clamp(strength, 0.1, 1);
    nextHeartbeatAt = elapsed + (1.05 - level * 0.35);
    const now = context.currentTime;
    for (const [offset, hz, amp, len] of [
      [0, 58, 0.065 * level, 0.16],
      [0.19, 49, 0.042 * level, 0.2],
    ]) {
      const at = now + offset;
      const osc = context.createOscillator();
      const env = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, at);
      osc.frequency.exponentialRampToValueAtTime(34, at + len);
      env.gain.setValueAtTime(0.0001, at);
      env.gain.linearRampToValueAtTime(amp, at + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, at + len);
      osc.connect(env).connect(master);
      osc.start(at);
      osc.stop(at + len + 0.03);
    }
  }

  function playPumpThrum(position = LANDMARK_AUDIO_SOURCES.pumpHouse, intensity = 0.6) {
    if (!context || context.state !== 'running') return;
    const output = spatialOutput(position, 0, 8, 46);
    const strength = clamp(intensity, 0.1, 1);
    const now = context.currentTime;
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const env = context.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, now);
    osc.frequency.linearRampToValueAtTime(44, now + 0.72);
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    filter.Q.value = 2.0;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.022 * strength, now + 0.12);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
    osc.connect(filter).connect(env).connect(output);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  function setVolume(value) {
    volume = level(value, volume);
    if (context && context.state !== 'closed') {
      master.gain.setTargetAtTime(muted ? 0 : 0.82 * volume, context.currentTime, 0.07);
    }
  }

  function setSeaVolume(value) {
    seaVolume = level(value, seaVolume);
    if (context && context.state !== 'closed') {
      lastControlTime = -Infinity;
      update(0, currentWeather, currentLocation);
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (context && context.state !== 'closed') {
      master.gain.setTargetAtTime(muted ? 0 : 0.82 * volume, context.currentTime, 0.07);
    }
  }

  function setVehicleEngine(running, effort = 0, proximity = 1) {
    vehicleEngine = { running: Boolean(running), effort: clamp(Number(effort) || 0),
      proximity: clamp(Number(proximity) || 0) };
  }

  function dispose() {
    if (!context) return Promise.resolve();
    const closing = context;
    loadingController?.abort();
    loadingController = null;
    for (const source of runningSources) {
      try { source.stop(); } catch { /* Already stopped. */ }
    }
    for (const source of activeWaves) {
      try { source.stop(); } catch { /* Already stopped. */ }
    }
    activeWaves.clear();
    runningSources.length = 0;
    context = null;
    noise = null;
    master = ambienceFilter = seaGain = windGain = rainGain = humGain = engineGain = null;
    engineLow = engineHigh = null;
    recordedGains = recordedBuffers = null;
    waveBuffers = [];
    lastListenerAt = -Infinity;
    lastListenerX = lastListenerY = lastListenerZ = lastListenerYaw = Infinity;
    return closing.state === 'closed' ? Promise.resolve() : closing.close().catch(() => {});
  }

  return { start, update, setListener, playInteraction, playRadio, playFootstep,
    playCreak, playFallStart, playFallImpact, playBirdCall, playThunder,
    playFoghorn, playBuoyBell, playRadioDrift, playMooringCreak, playPageTurn,
    playFireCrackle, playHeartbeat, playPumpThrum,
    setVehicleEngine, setVolume, setSeaVolume, setMuted, dispose };
}
