import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENCE_MODES,
  DEFAULT_SCORE_VOLUME,
  computeNoirTension,
  createAmbienceScore,
} from '../src/ambienceScore.js';

class FakeParam {
  value = 0;
  setTargetAtTime(value) { this.value = value; }
  setValueAtTime(value) { this.value = value; }
  linearRampToValueAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime(value) { this.value = value; }
}

class FakeNode {
  connect(target) { return target; }
  start() {}
  stop() {}
}

class FakeAudioContext {
  static instances = [];

  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.destination = new FakeNode();
    this.oscillatorCount = 0;
    this.gains = [];
    FakeAudioContext.instances.push(this);
  }

  createOscillator() {
    this.oscillatorCount += 1;
    const osc = new FakeNode();
    osc.frequency = new FakeParam();
    osc.detune = new FakeParam();
    return osc;
  }

  createBiquadFilter() {
    const filter = new FakeNode();
    filter.frequency = new FakeParam();
    filter.Q = new FakeParam();
    return filter;
  }

  createGain() {
    const gain = new FakeNode();
    gain.gain = new FakeParam();
    this.gains.push(gain);
    return gain;
  }

  resume() { this.state = 'running'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
}

test('tension rises from calm lodge day to stormy night at detention annex', () => {
  const calm = computeNoirTension({
    weather: 'clear', location: 'lodge', night: 0, twilight: 0, cloudCover: 0.2,
  });
  const dread = computeNoirTension({
    weather: 'storm', location: 'prison', night: 1, twilight: 0, cloudCover: 0.95,
  });
  assert.ok(dread.tension > calm.tension + 0.45);
  assert.ok(dread.filterHz > calm.filterHz);
  assert.ok(dread.tensionRatio > calm.tensionRatio);
  assert.ok(dread.swellInterval < calm.swellInterval);

  const earlyMystery = computeNoirTension({ weather: 'mist', location: 'archive', night: 0.4, logProgress: 0 });
  const lateMystery = computeNoirTension({ weather: 'mist', location: 'archive', night: 0.4, logProgress: 1 });
  assert.ok(lateMystery.tension > earlyMystery.tension + 0.08);
  assert.ok(lateMystery.filterHz > earlyMystery.filterHz);
});

test('dialogue ducking and indoor shelter soften the underscore, and off modes zero gains', () => {
  const open = computeNoirTension({ weather: 'mist', location: 'archive', night: 0.6 });
  const sheltered = computeNoirTension({ weather: 'mist', location: 'archive', night: 0.6, indoors: true });
  const menu = computeNoirTension({ weather: 'mist', location: 'archive', night: 0.6, dialogue: true });
  const pianoOnly = computeNoirTension({ weather: 'storm', location: 'prison', night: 1, mode: 'piano' });

  assert.ok(sheltered.subLevel < open.subLevel);
  assert.ok(menu.subLevel < open.subLevel * 0.4);
  assert.equal(pianoOnly.active, false);
  assert.equal(pianoOnly.subLevel, 0);
  assert.equal(pianoOnly.padLevel, 0);
  assert.equal(pianoOnly.shimmerLevel, 0);
});

test('ambienceScore starts, switches modes, schedules low swells, mutes, and disposes cleanly', async () => {
  const originalContext = globalThis.AudioContext;
  globalThis.AudioContext = FakeAudioContext;
  const score = createAmbienceScore();
  try {
    assert.deepEqual(AMBIENCE_MODES, ['noir', 'piano', 'off']);
    assert.ok(DEFAULT_SCORE_VOLUME > 0 && DEFAULT_SCORE_VOLUME <= 1);
    assert.equal(await score.start(), true);

    const ctx = FakeAudioContext.instances.at(-1);
    const masterGain = ctx.gains[0].gain;
    assert.ok(masterGain.value > 0);
    const baseOscillators = ctx.oscillatorCount;

    for (let i = 0; i < 80; i += 1) {
      ctx.currentTime += 0.25;
      score.update(0.25, { weather: 'storm', location: 'tunnel', night: 1 });
    }
    assert.ok(ctx.oscillatorCount > baseOscillators,
      'sustained dread should schedule at least one bowed swell or piano motif');

    const beforeMotif = ctx.oscillatorCount;
    score.triggerPianoMotif(0.8);
    assert.ok(ctx.oscillatorCount >= beforeMotif + 4,
      'explicit piano motif should synthesize multi-note echoes with overtones');

    score.setMode('piano');
    assert.equal(masterGain.value, 0, 'piano-only mode must silence the procedural drone');

    score.setMode('noir');
    assert.ok(masterGain.value > 0);

    score.setMuted(true);
    assert.equal(masterGain.value, 0);

    score.setMuted(false);
    score.setVolume(0);
    assert.equal(masterGain.value, 0);
  } finally {
    await score.dispose();
    if (originalContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = originalContext;
  }
});

test('ambienceScore degrades gracefully when AudioContext is unavailable', async () => {
  const originalContext = globalThis.AudioContext;
  const originalWebkit = globalThis.webkitAudioContext;
  delete globalThis.AudioContext;
  delete globalThis.webkitAudioContext;
  const score = createAmbienceScore();
  try {
    assert.equal(await score.start(), false);
    const plan = score.update(0.1, { weather: 'mist', location: 'headland' });
    assert.equal(plan.active, true);
    await score.dispose();
  } finally {
    if (originalContext !== undefined) globalThis.AudioContext = originalContext;
    if (originalWebkit !== undefined) globalThis.webkitAudioContext = originalWebkit;
  }
});
