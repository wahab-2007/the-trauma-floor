const key = 'the-trauma-floor:v1';

export const defaultSettings = Object.freeze({
  sensitivity: 1, volume: 0.65, muted: false, invert: false, quality: 'high',
});

function inRange(value, min, max, fallback) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

function read() {
  try {
    const state = JSON.parse(localStorage.getItem(key));
    return state && typeof state === 'object' ? state : {};
  } catch {
    return {};
  }
}

function validRecord(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function createStorage() {
  const saved = read();
  const settings = {
    sensitivity: inRange(saved.settings?.sensitivity, 0.15, 3, defaultSettings.sensitivity),
    volume: inRange(saved.settings?.volume, 0, 1, defaultSettings.volume),
    muted: saved.settings?.muted === true,
    invert: saved.settings?.invert === true,
    quality: ['low', 'medium', 'high'].includes(saved.settings?.quality)
      ? saved.settings.quality : defaultSettings.quality,
  };
  const stats = { highScore: validRecord(saved.highScore), longestTime: validRecord(saved.longestTime) };

  function save() {
    const latest = read();
    stats.highScore = Math.max(stats.highScore, validRecord(latest.highScore));
    stats.longestTime = Math.max(stats.longestTime, validRecord(latest.longestTime));
    try {
      localStorage.setItem(key, JSON.stringify({ settings, ...stats }));
    } catch {
      // Keep preferences and records in memory if the browser blocks storage.
    }
  }

  return {
    settings, stats, save,
    record(score, milliseconds) {
      const time = Math.floor(milliseconds);
      if (score <= stats.highScore && time <= stats.longestTime) return;
      stats.highScore = Math.max(stats.highScore, score);
      stats.longestTime = Math.max(stats.longestTime, time);
      save();
    },
  };
}
