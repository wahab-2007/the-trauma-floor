import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Scene } from 'three';
import { createTargets } from '../../src/display.js';

test('the arena uses two fixed, independently hittable target panels', (t) => {
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createLinearGradient: () => ({ addColorStop() {} }),
        fillRect() {},
        strokeRect() {},
        fillText() {},
      }),
    }),
  };
  t.after(() => { delete globalThis.document; });

  const scene = new Scene();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 1.72, 0);
  const targets = createTargets(scene);
  scene.updateMatrixWorld(true);
  const [left, right] = scene.children;
  assert.ok(left.position.x < 0 && right.position.x > 0);
  assert.equal(left.position.y, right.position.y);
  assert.equal(left.position.z, right.position.z);
  const initial = [left.position.clone(), right.position.clone()];

  for (let index = 0; index < 10; index += 1) {
    camera.lookAt(left.position);
    assert.equal(targets.hit(camera), true);
    camera.lookAt(right.position);
    assert.equal(targets.hit(camera), false);
    camera.lookAt(0, 1.72, -9);
    assert.equal(targets.hit(camera), undefined);
  }
  assert.ok(left.position.equals(initial[0]));
  assert.ok(right.position.equals(initial[1]));
});
