import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TRACK,
  PIANO_TRACK_URL,
  createMusic,
  formatLocalTrackTitle,
  musicTargetVolume,
  parseMusicManifest,
  pickPlaylistForMood,
  selectMusicPlan,
} from '../src/music.js';

class FakeAudio {
  constructor(src) {
    this.src = src;
    this.loop = false;
    this.preload = 'none';
    this.volume = 0;
    this.paused = true;
    this.listeners = new Map();
  }

  addEventListener(event, handler) {
    this.listeners.set(event, handler);
  }

  getAttribute(name) {
    return name === 'src' ? this.src : null;
  }

  removeAttribute(name) {
    if (name === 'src') this.src = '';
  }

  load() {}
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  emitEnded() { this.listeners.get('ended')?.(); }
}

test('parseMusicManifest normalizes relative filenames and rejects unsafe entries', () => {
  const parsed = parseMusicManifest({
    tracks: [
      { id: 'theme', title: 'Harbor Fog', file: 'harbor-fog.ogg', moods: ['Mist', 'Night'], gain: 0.8 },
      { id: 'bad', url: 'javascript:alert(1)' },
      { id: 'direct', url: '/assets/music/other.ogg', moods: ['storm'] },
    ],
  });
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].url, '/assets/music/harbor-fog.ogg');
  assert.deepEqual(parsed[0].moods, ['mist', 'night']);
  assert.equal(parsed[0].gain, 0.8);
  assert.equal(parsed[1].url, '/assets/music/other.ogg');
  assert.deepEqual(parseMusicManifest({}), [DEFAULT_TRACK]);
});

test('pickPlaylistForMood selects matching mood tracks before falling back', () => {
  const tracks = parseMusicManifest({
    tracks: [
      { id: 'calm', file: 'calm.ogg', moods: ['clear', 'indoors'] },
      { id: 'storm', file: 'storm.ogg', moods: ['storm', 'night'] },
      { id: 'any', file: 'any.ogg', moods: ['all'] },
    ],
  });
  assert.deepEqual(pickPlaylistForMood(tracks, { weather: 'storm' }).map((t) => t.id), ['storm']);
  assert.deepEqual(pickPlaylistForMood(tracks, { weather: 'mist', night: true }).map((t) => t.id), ['storm']);
  assert.deepEqual(pickPlaylistForMood(tracks, { weather: 'mist' }).map((t) => t.id), ['any']);
});

test('music falls back cleanly to the bundled CC0 piano loop and respects volume/mute ducking', async () => {
  const originalAudio = globalThis.Audio;
  const originalFetch = globalThis.fetch;
  globalThis.Audio = FakeAudio;
  globalThis.fetch = () => Promise.reject(new Error('offline'));
  const music = createMusic();
  try {
    assert.equal(await music.start(), true);
    assert.equal(music.getTrackInfo().url, PIANO_TRACK_URL);
    const plan = selectMusicPlan({ weather: 'storm', dialogue: true });
    assert.ok(musicTargetVolume(1, false, plan) < musicTargetVolume(1, false, selectMusicPlan({ weather: 'clear' })));
    assert.equal(musicTargetVolume(1, true, plan), 0);
    music.setMuted(true);
    assert.equal(music.update(0.5, { weather: 'mist' }).level, 1);
  } finally {
    await music.dispose();
    if (originalAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = originalAudio;
    globalThis.fetch = originalFetch;
  }
});

test('music loads multi-track manifest and advances to mood-matching tracks on ended', async () => {
  const originalAudio = globalThis.Audio;
  const originalFetch = globalThis.fetch;
  globalThis.Audio = FakeAudio;
  globalThis.fetch = () => Promise.resolve({
    ok: true,
    json: () => Promise.resolve({
      tracks: [
        { id: 'piano', title: 'Forget Me Not', file: 'forget-me-not-loop.ogg', moods: ['clear'] },
        { id: 'squall', title: 'Harbor Squall', file: 'harbor-squall.ogg', moods: ['storm', 'mist'] },
        { id: 'night', title: 'Lighthouse Watch', file: 'lighthouse-watch.ogg', moods: ['storm', 'night'] },
      ],
    }),
  });
  const music = createMusic();
  try {
    music.update(0, { weather: 'storm', night: false });
    await music.start();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(music.getTrackInfo().count, 3);
    assert.equal(music.getTrackInfo().id, 'squall');
    const next = music.nextTrack();
    assert.equal(next.id, 'night');
  } finally {
    await music.dispose();
    if (originalAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = originalAudio;
    globalThis.fetch = originalFetch;
  }
});

test('music loads local OST files, cycles prev/next, protects from manifest overwrite, and revokes URLs', async () => {
  const originalAudio = globalThis.Audio;
  const originalFetch = globalThis.fetch;
  globalThis.Audio = FakeAudio;
  globalThis.fetch = () => Promise.resolve({
    ok: true,
    json: () => Promise.resolve({
      tracks: [{ id: 'remote', file: 'remote.ogg', moods: ['all'] }],
    }),
  });
  let seq = 0;
  const revoked = [];
  const music = createMusic({
    createObjectUrl: (file) => `blob:local-${++seq}-${file.name}`,
    revokeObjectUrl: (url) => revoked.push(url),
  });
  try {
    assert.equal(formatLocalTrackTitle('01_harbor-fog.mp3'), '01 harbor fog');
    const loaded = music.loadLocalFiles([{ name: '01_harbor-fog.mp3' }, { name: '02_lighthouse.ogg' }]);
    assert.equal(loaded.length, 2);
    assert.equal(music.getTrackInfo().local, true);
    assert.equal(music.getTrackInfo().title, '01 harbor fog');
    await music.start();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(music.getTrackInfo().local, true, 'manifest fetch must not overwrite local OST queue');
    assert.equal(music.nextTrack().title, '02 lighthouse');
    assert.equal(music.previousTrack().title, '01 harbor fog');
    assert.equal(music.clearLocalTracks(), true);
    assert.equal(revoked.length, 2);
    assert.equal(music.getTrackInfo().local, false);
  } finally {
    await music.dispose();
    if (originalAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = originalAudio;
    globalThis.fetch = originalFetch;
  }
});
