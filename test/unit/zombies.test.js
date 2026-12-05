import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { Run } from '../../src/run.js';
import { createZombies } from '../../src/zombies.js';

test('zombies spawn, walk toward the player, and get removed when hit', () => {
  const scene = new Scene();
  const zombies = createZombies(scene);
  assert.equal(zombies.advance(3199, 0), undefined);
  assert.equal(zombies.roots.length, 0);
  zombies.advance(3200, 0);
  const [zombie] = zombies.roots;
  const start = zombie.position.length();
  zombies.advance(6900, 0);
  assert.ok(zombie.position.length() < start);
  zombies.hit(zombie.children[0].children[0]);
  assert.equal(zombies.roots.length, 0);
  assert.equal(zombie.parent, null);
  assert.equal(zombies.advance(12000, 0), undefined);
  assert.equal(zombies.roots.length, 1);
  zombies.reset();
  assert.equal(scene.children.length, 0);
});

test('stopping a zombie leaves the logic question and timer in place', () => {
  const question = { answer: true };
  const run = new Run(() => question, () => 15_000);
  run.resume(0);
  run.ready(0);
  assert.equal(run.shoot(3500, () => 'zombie'), 'zombie');
  assert.equal(run.question, question);
  assert.equal(run.score, 0);
  assert.equal(run.stopped, 1);
  assert.equal(run.deadline, 15_000);
});

test('the run ends at zombie contact, and time spent paused does not move them', () => {
  const zombies = createZombies(new Scene());
  const run = new Run(() => ({ answer: true }), () => 15_000, null, zombies);
  run.resume(0);
  run.ready(0);
  run.pause(4000);
  const beforePause = zombies.roots[0].position.clone();
  run.tick(30_000);
  assert.ok(zombies.roots[0].position.equals(beforePause));
  run.resume(30_000);
  run.tick(45_000);
  assert.deepEqual(run.failure, { reason: 'zombie' });
  assert.ok(run.elapsed > 12_000 && run.elapsed < 13_000);
});
