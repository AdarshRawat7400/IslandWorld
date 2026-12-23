// "Forget Me Not" by Kistol, CC0. See CREDITS.md for the source recording.
// Optional user-supplied, legally licensed tracks can be added via
// /assets/music/manifest.json (see public/assets/music/README.md).
// Music loads only after the player starts the game, and volume controls can turn it off.

export const PIANO_TRACK_URL = '/assets/music/forget-me-not-loop.ogg';
export const MUSIC_MANIFEST_URL = '/assets/music/manifest.json';
export const DEFAULT_MUSIC_VOLUME = 0.4;
const MAX_PIANO_GAIN = 0.22;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

export const DEFAULT_TRACK = Object.freeze({
  id: 'forget-me-not',
  title: 'Forget Me Not',
  url: PIANO_TRACK_URL,
  moods: Object.freeze(['all']),
});

function stormStrength(weather) {
  if (typeof weather === 'number') return clamp(weather);
  if (typeof weather === 'string') {
    if (/storm|squall|thunder/i.test(weather)) return 1;
    if (/rain|shower/i.test(weather)) return 0.28;
    return 0;
  }
  if (weather && typeof weather === 'object') {
    const candidate = weather.storm ?? weather.intensity ?? 0;
    return Number.isFinite(Number(candidate)) ? clamp(Number(candidate)) : 0;
  }
  return 0;
}

/** Validate and normalize a manifest payload into safe playable track entries. */
export function parseMusicManifest(payload) {
  const list = Array.isArray(payload) ? payload
    : payload && Array.isArray(payload.tracks) ? payload.tracks : [];
  const normalized = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (!item || typeof item !== 'object') continue;
    const rawUrl = typeof item.url === 'string' ? item.url.trim()
      : typeof item.file === 'string' ? `/assets/music/${item.file.trim().replace(/^\/+/, '')}` : '';
    if (!rawUrl || !/^(?:\/|\.{1,2}\/|https?:\/\/)/i.test(rawUrl)) continue;
    const moods = Array.isArray(item.moods)
      ? item.moods.map((m) => String(m).toLowerCase().trim()).filter(Boolean)
      : ['all'];
    const gain = Number(item.gain);
    normalized.push(Object.freeze({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `track-${i + 1}`,
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : `Track ${i + 1}`,
      url: rawUrl,
      moods: Object.freeze(moods.length ? moods : ['all']),
      gain: Number.isFinite(gain) ? clamp(gain, 0, 1.5) : 1,
    }));
  }
  return normalized.length ? normalized : [DEFAULT_TRACK];
}

/** Choose matching tracks for the active weather/time/interior mood. */
export function pickPlaylistForMood(tracks, { weather = 'mist', indoors = false, night = false } = {}) {
  const source = Array.isArray(tracks) && tracks.length ? tracks : [DEFAULT_TRACK];
  const tags = [];
  if (indoors) tags.push('indoors');
  if (night) tags.push('night');
  const name = typeof weather === 'string' ? weather.toLowerCase() : '';
  if (/storm|squall|thunder/.test(name)) tags.push('storm');
  else if (/rain|shower/.test(name)) tags.push('rain');
  else if (/mist|fog|overcast/.test(name)) tags.push('mist');
  else tags.push('clear');

  const exact = source.filter((track) => track.moods?.some((mood) => tags.includes(mood)));
  if (exact.length) return exact;
  const fallback = source.filter((track) => !track.moods?.length || track.moods.includes('all'));
  return fallback.length ? fallback : source;
}

/** Music remains beneath the weather and is reduced while a panel is open. */
export function selectMusicPlan({ weather = 'mist', indoors = false, dialogue = false } = {}) {
  const storm = stormStrength(weather);
  return Object.freeze({
    storm,
    level: clamp((1 - storm * 0.48) * (indoors ? 0.82 : 1) * (dialogue ? 0.32 : 1)),
  });
}

export function musicTargetVolume(volume, muted, plan, trackGain = 1) {
  return muted ? 0 : clamp(MAX_PIANO_GAIN * clamp(volume) * plan.level * clamp(trackGain, 0, 1.5));
}

/** Convert a local audio filename into a clean display title. */
export function formatLocalTrackTitle(filename = '') {
  const base = String(filename).replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return base || 'Local Track';
}

export function createMusic({ manifestUrl = MUSIC_MANIFEST_URL,
  createObjectUrl = (file) => globalThis.URL?.createObjectURL?.(file),
  revokeObjectUrl = (url) => globalThis.URL?.revokeObjectURL?.(url),
} = {}) {
  let track = null;
  let started = false;
  let muted = false;
  let volume = DEFAULT_MUSIC_VOLUME;
  let currentLevel = 0;
  let inputs = {};
  let playlist = [DEFAULT_TRACK];
  let basePlaylist = [DEFAULT_TRACK];
  let localUrls = [];
  let usingLocal = false;
  let trackIndex = 0;
  let activeTrack = DEFAULT_TRACK;
  let manifestLoaded = false;
  let manifestPromise = null;
  const trackListeners = new Set();

  function emitTrackChange() {
    const info = getTrackInfo();
    for (const listener of trackListeners) listener(info);
  }

  function revokeLocalUrls() {
    for (const url of localUrls) {
      try { revokeObjectUrl?.(url); } catch { /* ignore */ }
    }
    localUrls = [];
  }

  function selectTrack(index, autoPlay = false) {
    if (!playlist.length) return null;
    trackIndex = ((index % playlist.length) + playlist.length) % playlist.length;
    activeTrack = playlist[trackIndex];
    if (track) {
      const targetSrc = activeTrack.url;
      if (track.src !== targetSrc && track.getAttribute?.('src') !== targetSrc) {
        track.src = targetSrc;
        track.load?.();
      }
      track.loop = playlist.length === 1;
      if (autoPlay && started && !muted && volume > 0) {
        try {
          Promise.resolve(track.play()).catch(() => {});
        } catch { /* Autoplay blocked or unsupported. */ }
      }
    }
    emitTrackChange();
    return activeTrack;
  }

  function nextTrack() {
    if (playlist.length <= 1) return activeTrack;
    if (usingLocal) return selectTrack(trackIndex + 1, true);
    const candidates = pickPlaylistForMood(playlist, inputs);
    const currentInCandidates = candidates.findIndex((item) => item.id === activeTrack.id);
    const chosen = candidates[(currentInCandidates + 1) % candidates.length];
    const nextIdx = playlist.findIndex((item) => item.id === chosen.id);
    return selectTrack(nextIdx >= 0 ? nextIdx : trackIndex + 1, true);
  }

  function previousTrack() {
    if (playlist.length <= 1) return activeTrack;
    return selectTrack(trackIndex - 1, true);
  }

  function loadLocalFiles(files) {
    const list = Array.from(files || []).filter((file) => file && typeof file === 'object');
    const created = [];
    const nextPlaylist = [];
    for (let i = 0; i < list.length; i += 1) {
      const file = list[i];
      const url = createObjectUrl?.(file);
      if (!url) continue;
      created.push(url);
      nextPlaylist.push(Object.freeze({
        id: `local-${i + 1}`,
        title: formatLocalTrackTitle(file.name),
        url,
        moods: Object.freeze(['all']),
        gain: 1,
        local: true,
      }));
    }
    if (!nextPlaylist.length) return [];
    revokeLocalUrls();
    localUrls = created;
    usingLocal = true;
    playlist = nextPlaylist;
    if (track) track.loop = playlist.length === 1;
    selectTrack(0, started && !muted && volume > 0);
    return [...playlist];
  }

  function clearLocalTracks() {
    if (!usingLocal) return false;
    revokeLocalUrls();
    usingLocal = false;
    playlist = basePlaylist.length ? basePlaylist : [DEFAULT_TRACK];
    selectTrack(0, started && !muted && volume > 0);
    return true;
  }

  function onTrackChange(listener) {
    if (typeof listener !== 'function') return () => {};
    trackListeners.add(listener);
    listener(getTrackInfo());
    return () => trackListeners.delete(listener);
  }

  function ensureManifest() {
    if (manifestLoaded || manifestPromise || typeof globalThis.fetch !== 'function' || !manifestUrl) {
      return manifestPromise ?? Promise.resolve(playlist);
    }
    manifestPromise = Promise.resolve()
      .then(() => globalThis.fetch(manifestUrl))
      .then((res) => {
        if (!res || !res.ok) throw new Error('Manifest unavailable');
        return res.json();
      })
      .then((json) => {
        manifestLoaded = true;
        basePlaylist = parseMusicManifest(json);
        if (usingLocal) return playlist;
        playlist = basePlaylist;
        if (track) {
          track.loop = playlist.length === 1;
          const matching = pickPlaylistForMood(playlist, inputs);
          if (matching.length && !matching.some((item) => item.id === activeTrack.id)) {
            const idx = playlist.findIndex((item) => item.id === matching[0].id);
            selectTrack(idx >= 0 ? idx : 0, started && !muted && volume > 0);
          }
        }
        emitTrackChange();
        return playlist;
      })
      .catch(() => {
        manifestLoaded = true;
        return playlist;
      });
    return manifestPromise;
  }

  function ensureTrack() {
    if (track) return track;
    if (typeof globalThis.Audio !== 'function') return null;
    track = new globalThis.Audio(activeTrack.url);
    track.loop = playlist.length === 1;
    track.preload = 'none';
    track.volume = 0;
    track.addEventListener?.('ended', () => {
      if (playlist.length > 1) nextTrack();
    });
    if (typeof document !== 'undefined') {
      track.id = 'background-piano';
      track.hidden = true;
      document.body.appendChild(track);
    }
    return track;
  }

  function playIfAudible() {
    if (!started || muted || volume <= 0) return Promise.resolve(true);
    const audio = ensureTrack();
    if (!audio) return Promise.resolve(false);
    if (!audio.paused) return Promise.resolve(true);
    try {
      return Promise.resolve(audio.play()).then(() => true, () => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  function update(dt = 0, options = inputs) {
    inputs = options && typeof options === 'object' ? options : {};
    const plan = selectMusicPlan(inputs);
    if (!track) return plan;
    const target = musicTargetVolume(volume, muted, plan, activeTrack.gain ?? 1);
    if (target === 0) {
      currentLevel = 0;
    } else {
      const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 1);
      currentLevel += (target - currentLevel) * (1 - Math.exp(-step / 0.65));
    }
    track.volume = clamp(currentLevel);
    return plan;
  }

  function start() {
    started = true;
    void ensureManifest();
    return playIfAudible();
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (muted && track) {
      currentLevel = 0;
      track.volume = 0;
      track.pause();
    } else if (!muted) {
      void playIfAudible();
    }
  }

  function setVolume(value) {
    const candidate = Number(value);
    if (!Number.isFinite(candidate)) return;
    volume = clamp(candidate);
    if (track && volume <= 0) {
      currentLevel = 0;
      track.volume = 0;
      track.pause();
    } else if (volume > 0) {
      void playIfAudible();
    }
  }

  function getTrackInfo() {
    return Object.freeze({
      id: activeTrack.id,
      title: activeTrack.title,
      url: activeTrack.url,
      index: trackIndex,
      count: playlist.length,
      local: Boolean(usingLocal),
    });
  }

  function dispose() {
    started = false;
    revokeLocalUrls();
    trackListeners.clear();
    if (track) {
      track.pause();
      track.removeAttribute('src');
      track.load();
      track.remove?.();
      track = null;
    }
    currentLevel = 0;
    return Promise.resolve();
  }

  return {
    start, update, nextTrack, previousTrack, loadLocalFiles, clearLocalTracks,
    onTrackChange, getTrackInfo, setMuted, setVolume, dispose,
  };
}
