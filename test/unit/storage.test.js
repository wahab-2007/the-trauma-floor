import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStorage, defaultSettings } from '../../src/storage.js';

function replaceStorage(t, get) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
}

test('storage survives corrupted JSON and retains validated preferences and records', (t) => {
  let value = '{broken';
  replaceStorage(t, () => ({
    getItem: () => value,
    setItem: (_, data) => { value = data; },
  }));

  const storage = createStorage();
  assert.deepEqual(storage.settings, defaultSettings);
  storage.settings.invert = true;
  storage.settings.volume = 0.29;
  storage.record(4, 3105.52);
  storage.record(3, 4301);
  assert.deepEqual(createStorage().stats, { highScore: 4, longestTime: 4301 });
  assert.equal(createStorage().settings.volume, 0.29);
  assert.equal(createStorage().settings.invert, true);

  value = '{"settings":{"quality":"maximum","volume":3,"sensitivity":-8,"invert":"false"},"highScore":-2}';
  const recovered = createStorage();
  assert.equal(recovered.settings.quality, 'high');
  assert.equal(recovered.settings.volume, 1);
  assert.equal(recovered.settings.sensitivity, 0.15);
  assert.equal(recovered.settings.invert, false);
  assert.equal(recovered.stats.highScore, 0);
});

test('unavailable localStorage leaves an in-memory record', (t) => {
  replaceStorage(t, () => { throw new Error('disabled'); });
  const storage = createStorage();
  storage.record(2, 1520);
  assert.deepEqual(storage.stats, { highScore: 2, longestTime: 1520 });
});
