import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { Run } from '../../src/run.js';
import { createZombies } from '../../src/zombies.js';

test('zombies spawn, walk toward the player, and get removed when hit', () => {
  const scene = new Scene();
  const zombies = createZombies(scene, () => 0);
  assert.equal(zombies.advance(3199, 0), undefined);
  assert.equal(zombies.roots.length, 0);
  zombies.advance(3200, 0);
  const [zombie] = zombies.roots;
  const start = zombie.position.length();
  zombies.advance(6900, 0);
  assert.ok(zombie.position.length() < start);
  const part = zombie.children[0].children[0];
  assert.equal(zombies.hit(part), 'zombie-hit');
  assert.equal(zombies.hit(part), 'zombie-hit');
  assert.equal(zombies.hit(part), 'zombie-stopped');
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
  assert.equal(run.shoot(3_000, () => 'zombie-hit'), 'zombie-hit');
  assert.equal(run.stopped, 0);
  assert.equal(run.shoot(3500, () => 'zombie-stopped'), 'zombie-stopped');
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

test('standard and purple zombies roll 3–7 hits, red takes 12, and only purple runs faster', () => {
  for (const [roll, expected] of [[0, 3], [0.4, 5], [0.999, 7]]) {
    const zombies = createZombies(new Scene(), () => roll);
    zombies.advance(14_400, 0);
    const [standard, purple, red] = zombies.roots.map((root) => root.userData.zombie);
    assert.deepEqual([standard.kind, purple.kind, red.kind], ['standard', 'purple', 'red']);
    assert.deepEqual([standard.hitsLeft, purple.hitsLeft, red.hitsLeft], [expected, expected, 12]);
    const travel = (zombie) => zombie.arrival - zombie.started;
    assert.ok(travel(purple) < travel(standard));
    assert.ok(Math.abs(travel(red) - travel(standard)) < 0.001);
    const redPart = red.root.children[0].children[0];
    for (let i = 0; i < 11; i += 1) assert.equal(zombies.hit(redPart), 'zombie-hit');
    assert.equal(zombies.hit(redPart), 'zombie-stopped');
  }
});
