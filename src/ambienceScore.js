// Original procedural psychological-thriller underscore synthesized entirely
// with the Web Audio API. No copyrighted film scores, melodies, or recordings
// are used or bundled. AudioContext is created only from start() on a user gesture.

export const DEFAULT_SCORE_VOLUME = 0.55;
export const AMBIENCE_MODES = Object.freeze(['noir', 'piano', 'off']);

const MAX_SCORE_GAIN = 0.24;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

const SITE_TENSION = Object.freeze({
  prison: 0.92,
  tunnel: 0.96,
  archive: 0.78,
  main_lighthouse: 0.72,
  headland: 0.64,
  headland_stake: 0.6,
  pump: 0.68,
  radio: 0.74,
  tower: 0.7,
  east_ridge: 0.52,
  north_jetty: 0.58,
  lake: 0.42,
  village: 0.34,
  lodge: 0.36,
  landing: 0.46,
});

function readStormStrength(weather) {
  if (typeof weather === 'number') return clamp(weather);
  if (typeof weather === 'string') {
    if (/storm|squall|thunder/i.test(weather)) return 1;
    if (/rain|shower/i.test(weather)) return 0.55;
    if (/mist|fog|overcast/i.test(weather)) return 0.42;
    return 0.14;
  }
  if (weather && typeof weather === 'object') {
    const storm = Number(weather.storm ?? weather.intensity ?? 0);
    const rain = Number(weather.rain ?? 0);
    return clamp(Math.max(Number.isFinite(storm) ? storm : 0, Number.isFinite(rain) ? rain * 0.7 : 0));
  }
  return 0.3;
}

function readSiteTension(location) {
  const id = String(
    typeof location === 'string'
      ? location
      : location?.id ?? location?.name ?? 'shore',
  ).toLowerCase();
  if (Object.hasOwn(SITE_TENSION, id)) return SITE_TENSION[id];
  if (/prison|detention|annex|tunnel|bunker|cell/.test(id)) return 0.92;
  if (/archive|lighthouse|radio|signal|tower/.test(id)) return 0.74;
  if (/pump|cliff|headland|jetty|dock|pier/.test(id)) return 0.62;
  if (/lake|mist/.test(id)) return 0.44;
  return 0.4;
}

/**
 * Compute normalized tension and gain targets for the procedural noir score.
 * Pure helper so tests and UI can inspect how weather, time, and site shape mood.
 */
export function computeNoirTension({
  weather = 'mist',
  location = 'landing',
  night = 0,
  twilight = 0,
  cloudCover = 0.5,
  indoors = false,
  dialogue = false,
  elapsed = 0,
  mode = 'noir',
  logProgress = 0,
} = {}) {
  const active = mode === 'noir';
  const storm = readStormStrength(weather);
  const site = readSiteTension(location);
  const dark = clamp(
    (Number.isFinite(Number(night)) ? Number(night) : 0)
    + (Number.isFinite(Number(twilight)) ? Number(twilight) : 0) * 0.55,
  );
  const overcast = clamp(Number.isFinite(Number(cloudCover)) ? Number(cloudCover) : 0.5);
  const mystery = clamp(Number.isFinite(Number(logProgress)) ? Number(logProgress) : 0);

  const tension = clamp(site * 0.44 + storm * 0.27 + dark * 0.21 + overcast * 0.11 + mystery * 0.10);
  const shelterScale = indoors ? 0.76 : 1;
  const duckScale = dialogue ? 0.32 : 1;
  const breathe = 0.84 + 0.16 * Math.sin(elapsed * 0.14);
  const padBreath = 0.68 + 0.32 * Math.sin(elapsed * 0.085 + 1.1);

  if (!active) {
    return Object.freeze({
      active: false,
      tension,
      subLevel: 0,
      padLevel: 0,
      shimmerLevel: 0,
      filterHz: 210,
      tensionRatio: 1,
      swellInterval: 34,
    });
  }

  return Object.freeze({
    active: true,
    tension,
    subLevel: clamp((0.36 + tension * 0.44) * breathe * shelterScale * duckScale),
    padLevel: clamp((0.14 + tension * 0.34) * padBreath * shelterScale * duckScale),
    shimmerLevel: clamp(Math.max(0, tension - 0.34) * 0.24 * shelterScale * duckScale),
    filterHz: 170 + tension * 390 + 48 * Math.sin(elapsed * 0.11),
    // Gently pull the upper tension voice from a hollow fifth toward a minor 6th/b2 edge.
    tensionRatio: tension > 0.62 ? 1.0595 : 1.0,
    swellInterval: Math.max(18, 38 - tension * 16),
  });
}

export function createAmbienceScore() {
  let context = null;
  let master = null;
  let subGain = null;
  let padGain = null;
  let padFilter = null;
  let tensionVoice = null;
  let shimmerGain = null;
  let shimmerFilter = null;
  let swellGain = null;
  let motifGain = null;

  let mode = 'noir';
  let volume = DEFAULT_SCORE_VOLUME;
  let muted = false;
  let started = false;
  let elapsed = 0;
  let nextSwellAt = 16;
  let nextMotifAt = 11;
  let motifIndex = 0;
  let lastControlTime = -Infinity;
  let lastInputs = {};
  const runningSources = [];

  // Original sparse coastal-noir note fragments in D minor / Phrygian color.
  const MOTIFS = Object.freeze([
    [293.66, 349.23, 329.63],       // D4 · F4 · E4
    [220.0, 233.08, 174.61],        // A3 · Bb3 · F3
    [329.63, 293.66],               // E4 · D4
    [293.66, 311.13, 220.0],        // D4 · Eb4 · A3 (Phrygian edge)
    [440.0, 349.23, 293.66],        // A4 · F4 · D4
  ]);

  function triggerPianoMotif(tension = 0.5) {
    if (!context || !motifGain || context.state !== 'running') return;
    if (mode !== 'noir' || muted || volume <= 0) return;
    const phrase = tension > 0.68 && motifIndex % 2 === 1
      ? MOTIFS[3] : MOTIFS[motifIndex % MOTIFS.length];
    motifIndex += 1;
    const baseAt = context.currentTime + 0.08;
    const spacing = 1.65 + (1 - tension) * 0.65;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1280 - tension * 220;
    filter.Q.value = 0.6;
    filter.connect(motifGain);

    phrase.forEach((hz, noteIdx) => {
      const at = baseAt + noteIdx * spacing;
      const decay = 3.8 + (noteIdx === phrase.length - 1 ? 2.1 : 0);
      const velocity = (0.042 + (noteIdx === 0 ? 0.012 : 0)) * (0.75 + tension * 0.25);

      const fundamental = context.createOscillator();
      const overtone = context.createOscillator();
      const noteEnv = context.createGain();
      const overGain = context.createGain();
      fundamental.type = 'triangle';
      overtone.type = 'sine';
      fundamental.frequency.setValueAtTime(hz, at);
      overtone.frequency.setValueAtTime(hz * 2.002, at);
      overGain.gain.value = 0.24;

      noteEnv.gain.setValueAtTime(0.0001, at);
      noteEnv.gain.linearRampToValueAtTime(velocity, at + 0.045);
      noteEnv.gain.exponentialRampToValueAtTime(0.0001, at + decay);

      fundamental.connect(noteEnv);
      overtone.connect(overGain).connect(noteEnv);
      noteEnv.connect(filter);
      fundamental.start(at);
      overtone.start(at);
      fundamental.stop(at + decay + 0.06);
      overtone.stop(at + decay + 0.06);
    });
  }

  function setTarget(param, value, timeConstant = 0.85) {
    if (!context || context.state === 'closed') return;
    param.setTargetAtTime(Math.max(0, value), context.currentTime, timeConstant);
  }

  function addOscillator(frequency, type, destination, gainLevel = 1, detune = 0) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    if (osc.detune) osc.detune.value = detune;
    gain.gain.value = gainLevel;
    osc.connect(gain).connect(destination);
    osc.start();
    runningSources.push(osc);
    return osc;
  }

  function applyMasterGain(timeConstant = 0.25) {
    if (!context || !master || context.state === 'closed') return;
    const enabled = mode === 'noir' && !muted && volume > 0;
    const target = enabled ? MAX_SCORE_GAIN * volume : 0;
    setTarget(master.gain, target, timeConstant);
  }

  function triggerSwell(tension = 0.5) {
    if (!context || !swellGain || context.state !== 'running') return;
    if (mode !== 'noir' || muted || volume <= 0) return;
    const now = context.currentTime;
    const duration = 6.5 + Math.random() * 3.5;
    // Deep muted bowed-brass / contrabass swell anchored around D1/F1/Eb2.
    const rootHz = tension > 0.65 ? 38.89 : 36.71;
    const fifthHz = rootHz * (tension > 0.7 ? 1.4142 : 1.4983); // tritone edge only at peak dread

    const oscA = context.createOscillator();
    const oscB = context.createOscillator();
    const filter = context.createBiquadFilter();
    const env = context.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(rootHz, now);
    oscB.frequency.setValueAtTime(fifthHz, now);
    oscB.frequency.linearRampToValueAtTime(fifthHz * 0.992, now + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(110, now);
    filter.frequency.exponentialRampToValueAtTime(280 + tension * 260, now + duration * 0.45);
    filter.frequency.exponentialRampToValueAtTime(95, now + duration);
    filter.Q.value = 1.6;

    const peak = 0.14 + tension * 0.16;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(peak, now + duration * 0.42);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(env).connect(swellGain);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + duration + 0.05);
    oscB.stop(now + duration + 0.05);
  }

  function start() {
    started = true;
    if (context && context.state !== 'closed') {
      applyMasterGain(0.45);
      return context.resume().then(() => true).catch(() => false);
    }
    const AudioContextType = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContextType) return Promise.resolve(false);

    try {
      context = new AudioContextType();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);

      // 1. Sub-bass coastal drone (D1 + A1 with subtle beating).
      subGain = context.createGain();
      subGain.gain.value = 0;
      const subFilter = context.createBiquadFilter();
      subFilter.type = 'lowpass';
      subFilter.frequency.value = 140;
      subFilter.Q.value = 0.7;
      subGain.connect(subFilter).connect(master);
      addOscillator(36.71, 'sine', subGain, 0.75);
      addOscillator(55.0, 'triangle', subGain, 0.28, -4);
      addOscillator(73.42, 'sine', subGain, 0.16, 5);

      // 2. Dark bowed-string pad (detuned low saws through a slow moving lowpass).
      padFilter = context.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 240;
      padFilter.Q.value = 1.25;
      padGain = context.createGain();
      padGain.gain.value = 0;
      padFilter.connect(padGain).connect(master);
      addOscillator(73.42, 'sawtooth', padFilter, 0.34, -8);
      addOscillator(110.0, 'sawtooth', padFilter, 0.22, 6);
      tensionVoice = addOscillator(87.31, 'sawtooth', padFilter, 0.18, -3);

      // 3. Faint ghostly upper string harmonic shimmer during fog/night/dread.
      shimmerFilter = context.createBiquadFilter();
      shimmerFilter.type = 'bandpass';
      shimmerFilter.frequency.value = 660;
      shimmerFilter.Q.value = 4.5;
      shimmerGain = context.createGain();
      shimmerGain.gain.value = 0;
      shimmerFilter.connect(shimmerGain).connect(master);
      addOscillator(440.0, 'sine', shimmerFilter, 0.45, -6);
      addOscillator(622.25, 'sine', shimmerFilter, 0.22, 9); // subtle D#/Eb shimmer

      // 4. Dedicated buses for rare low bowed swells and sparse piano echoes.
      swellGain = context.createGain();
      swellGain.gain.value = 1;
      swellGain.connect(master);

      motifGain = context.createGain();
      motifGain.gain.value = 0.85;
      motifGain.connect(master);

      lastControlTime = -Infinity;
      update(0, lastInputs);
      applyMasterGain(1.1);
      return context.resume().then(() => true).catch(() => false);
    } catch {
      if (context && context.state !== 'closed') context.close().catch(() => {});
      context = null;
      return Promise.resolve(false);
    }
  }

  function update(dt = 0, options = lastInputs) {
    lastInputs = options && typeof options === 'object' ? options : {};
    if (Number.isFinite(dt) && dt > 0) elapsed += Math.min(dt, 0.25);
    const plan = computeNoirTension({ ...lastInputs, elapsed, mode });
    if (!context || context.state === 'closed') return plan;

    const now = context.currentTime;
    if (now - lastControlTime < 0.11) return plan;
    lastControlTime = now;

    setTarget(subGain.gain, plan.subLevel, 0.9);
    setTarget(padGain.gain, plan.padLevel, 1.15);
    setTarget(shimmerGain.gain, plan.shimmerLevel, 1.4);
    setTarget(padFilter.frequency, plan.filterHz, 1.25);
    setTarget(shimmerFilter.frequency, 580 + plan.tension * 280 + 40 * Math.sin(elapsed * 0.17), 1.6);
    setTarget(tensionVoice.frequency, 87.31 * plan.tensionRatio, 3.2);

    if (started && plan.active && !muted && volume > 0 && elapsed >= nextSwellAt) {
      triggerSwell(plan.tension);
      nextSwellAt = elapsed + plan.swellInterval + Math.random() * 14;
    }
    if (started && plan.active && !muted && volume > 0 && elapsed >= nextMotifAt) {
      triggerPianoMotif(plan.tension);
      nextMotifAt = elapsed + 16 + Math.random() * 14;
    }

    return plan;
  }

  function setVolume(value) {
    const candidate = Number(value);
    if (!Number.isFinite(candidate)) return;
    volume = clamp(candidate);
    applyMasterGain(0.18);
  }

  function setMuted(value) {
    muted = Boolean(value);
    applyMasterGain(0.18);
  }

  function setMode(nextMode) {
    if (!AMBIENCE_MODES.includes(nextMode)) return;
    mode = nextMode;
    lastControlTime = -Infinity;
    applyMasterGain(0.45);
    if (context && context.state !== 'closed') update(0, lastInputs);
  }

  function getState() {
    return Object.freeze({ started, mode, volume, muted, elapsed });
  }

  function dispose() {
    started = false;
    if (!context) return Promise.resolve();
    const closing = context;
    for (const source of runningSources) {
      try { source.stop(); } catch { /* Already stopped. */ }
    }
    runningSources.length = 0;
    context = null;
    master = subGain = padGain = padFilter = tensionVoice = null;
    shimmerGain = shimmerFilter = swellGain = motifGain = null;
    return closing.state === 'closed' ? Promise.resolve() : closing.close().catch(() => {});
  }

  return { start, update, triggerSwell, triggerPianoMotif, setVolume, setMuted, setMode, getState, dispose };
}
