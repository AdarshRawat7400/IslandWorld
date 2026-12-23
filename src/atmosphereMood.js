// Dynamic visual mood grading, tension-responsive vignette, and damped thunder
// rumble camera shake. Designed to stay tasteful and preserve daylight clarity.

export const VISUAL_MOODS = Object.freeze(['noir', 'natural']);
export const DEFAULT_VISUAL_MOOD = 'noir';

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function computeVignetteState({
  tension = 0.35,
  night = 0,
  storm = 0,
  indoors = false,
  mood = DEFAULT_VISUAL_MOOD,
  lightningFlash = 0,
} = {}) {
  const t = clamp(Number(tension) || 0);
  const n = clamp(Number(night) || 0);
  const s = clamp(Number(storm) || 0);
  const flash = clamp(Number(lightningFlash) || 0);
  const base = mood === 'noir' ? 0.56 : 0.28;
  const darkness = clamp(base + t * 0.22 + n * 0.14 + s * 0.1 + (indoors ? 0.08 : 0) - flash * 0.28, 0.16, 0.92);
  const innerStopPct = Math.round(clamp(48 - t * 10 - (mood === 'noir' ? 5 : 0), 28, 52));
  return Object.freeze({
    darkness,
    innerStopPct,
    flash,
  });
}

/** Gentle low-frequency camera sway caused by exposed coastal gales (> 10 m/s). */
export function computeGaleSway({
  elapsed = 0,
  windSpeed = 0,
  sheltered = false,
  aiming = false,
} = {}) {
  if (sheltered || aiming || !Number.isFinite(windSpeed) || windSpeed <= 10) {
    return Object.freeze({ pitch: 0, roll: 0 });
  }
  const strength = clamp((windSpeed - 10) / 14, 0, 1);
  return Object.freeze({
    pitch: Math.sin(elapsed * 1.15) * 0.0018 * strength,
    roll: (Math.sin(elapsed * 0.85 + 0.7) * 0.65 + Math.cos(elapsed * 2.1) * 0.35) * 0.0042 * strength,
  });
}

/** Subtle peripheral pulse when health is low (< 40%) or stamina is exhausted. */
export function computeVitalOverlay({ health = 100, exhausted = false, elapsed = 0 } = {}) {
  const hp = clamp(Number.isFinite(Number(health)) ? Number(health) : 100, 0, 100);
  const pulse = 0.72 + 0.28 * Math.sin(elapsed * 4.2);
  const injuryAlpha = hp < 40 ? clamp(((40 - hp) / 40) * 0.42 * pulse, 0, 0.46) : 0;
  const fatigueAlpha = exhausted ? clamp(0.18 * (0.7 + 0.3 * Math.sin(elapsed * 2.6)), 0, 0.24) : 0;
  return Object.freeze({ injuryAlpha, fatigueAlpha });
}

export function createAtmosphereMood() {
  let mood = DEFAULT_VISUAL_MOOD;
  let flashLevel = 0;
  let shakeTime = 0;
  let shakeStrength = 0;
  let smoothedDarkness = 0.55;

  function triggerThunder(strength = 0.8) {
    flashLevel = Math.max(flashLevel, clamp(strength, 0.2, 1));
    shakeStrength = Math.max(shakeStrength, clamp(strength, 0.2, 1));
    shakeTime = 0.9;
  }

  function setMood(nextMood) {
    if (!VISUAL_MOODS.includes(nextMood)) return;
    mood = nextMood;
  }

  function getMood() {
    return mood;
  }

  function update(dt = 0, options = {}) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
    flashLevel = Math.max(0, flashLevel * Math.exp(-step / 0.14) - step * 0.08);
    let shakePitch = 0;
    let shakeRoll = 0;
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - step);
      const decay = (shakeTime / 0.9) * shakeStrength;
      shakePitch = Math.sin(shakeTime * 34) * 0.0032 * decay;
      shakeRoll = Math.cos(shakeTime * 27.5) * 0.0022 * decay;
    }

    const target = computeVignetteState({ ...options, mood, lightningFlash: flashLevel });
    const blend = 1 - Math.exp(-step / 0.8);
    smoothedDarkness += (target.darkness - smoothedDarkness) * (step > 0 ? blend : 1);
    return {
      mood,
      darkness: smoothedDarkness,
      innerStopPct: target.innerStopPct,
      flash: flashLevel,
      shakePitch,
      shakeRoll,
    };
  }

  return { setMood, getMood, triggerThunder, update };
}
