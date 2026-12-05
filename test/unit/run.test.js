import assert from 'node:assert/strict';
import { test } from 'node:test';
import { updateLook } from '../../src/aim.js';
import { createMotion, difficultyAt, timeAllowance } from '../../src/difficulty.js';
import { atom } from '../../src/logic.js';
import { Run } from '../../src/run.js';

function activeRun(duration = 3500) {
  const run = new Run((score) => ({ answer: score % 2 === 0 }), () => duration);
  run.resume(50);
  run.ready(50);
  return run;
}

test('exactly six misses consume all rounds and an empty cylinder dry fires', () => {
  const run = activeRun();
  for (let index = 0; index < 6; index += 1) {
    assert.equal(run.shoot(70 + index, () => undefined), 'miss');
  }
  assert.equal(run.rounds, 0);
  assert.equal(run.shoot(80, () => assert.fail('dry firing raycast')), 'dry');
  assert.equal(run.score, 0);
});

test('reload is manual, takes 1.5 seconds, and never pauses the question timer', () => {
  const run = activeRun();
  assert.equal(run.reload(100), false);
  run.shoot(200, () => undefined);
  assert.equal(run.reload(220), true);
  assert.equal(run.reload(320), false);
  assert.equal(run.shoot(1719, () => assert.fail('shot while reloading')), 'blocked');
  assert.equal(run.rounds, 5);
  assert.ok(run.countdown() < 0.6);
  run.tick(1720);
  assert.equal(run.rounds, 6);
  assert.equal(run.reloadAt, null);
  assert.equal(run.shoot(1750, () => true), 'correct');
  assert.equal(run.score, 1);
  assert.equal(run.rounds, 5);
});

test('correct answers transition once and the next timer starts when ready', () => {
  const run = activeRun();
  assert.equal(run.shoot(1000, () => true), 'correct');
  assert.equal(run.shoot(1001, () => assert.fail('shot during transition')), 'blocked');
  assert.equal(run.question.answer, false);
  run.ready(1100);
  assert.equal(run.countdown(), 1);
  assert.equal(run.shoot(2000, () => true), 'incorrect');
  assert.deepEqual(run.failure, { reason: 'incorrect', hit: true });
  assert.equal(run.shoot(2500, () => false), 'blocked');
  assert.equal(run.score, 1);
});

test('pause freezes elapsed time, countdown and reload, while timeout immediately ends an active run', () => {
  const run = activeRun(1700);
  run.shoot(100, () => undefined);
  run.reload(110);
  run.pause(210);
  const pausedAt = run.elapsed;
  run.tick(5000);
  assert.equal(run.elapsed, pausedAt);
  assert.equal(run.rounds, 5);
  run.resume(7000);
  run.tick(8400);
  assert.equal(run.rounds, 6);
  run.tick(8540);
  assert.equal(run.failure.reason, 'timeout');
  assert.equal(run.elapsed, 1700);
  assert.equal(run.countdown(), 0);
  assert.equal(activeRun().rounds, 6);
});

test('aim never exceeds a 180-degree horizontal arc and obeys pitch inversion and sensitivity', () => {
  const look = { yaw: 0, pitch: 0 };
  updateLook(look, 1e6, -100, 1, false);
  assert.equal(look.yaw, -Math.PI / 2);
  assert.equal(look.pitch, 0.21);
  updateLook(look, -1e6, -100, 2, true);
  assert.equal(look.yaw, Math.PI / 2);
  assert.equal(look.pitch, -0.21);
  updateLook(look, 0, 1e6, 1, false);
  assert.equal(look.pitch, -Math.PI * 0.39);
});

test('difficulty changes smoothly and motion is frame-rate independent', () => {
  const frames = [0, 10, 25, 50, 75, 100, 150, 200];
  assert.deepEqual(frames.map((score) => difficultyAt(score).seconds), [15, 12, 10, 8, 6, 5, 4, 3]);
  assert.deepEqual(frames.map((score) => difficultyAt(score).spin), [5, 12, 25, 45, 75, 120, 180, 270]);
  assert.deepEqual(difficultyAt(250), difficultyAt(200));
  for (const score of frames.slice(1)) {
    for (const key of ['seconds', 'spin', 'amplitude', 'spacing', 'frequency', 'independence']) {
      assert.ok(Math.abs(difficultyAt(score - 0.001)[key] - difficultyAt(score + 0.001)[key]) < 0.01);
    }
  }
  const slower = createMotion();
  const faster = createMotion();
  for (let step = 1; step <= 30; step += 1) slower(step * (1000 / 30), difficultyAt(30));
  for (let step = 1; step < 144; step += 1) faster(step * (1000 / 144), difficultyAt(30));
  const first = slower(1000, difficultyAt(30));
  const second = faster(1000, difficultyAt(30));
  assert.ok(Math.abs(first.phase - second.phase) < 1e-9);
  assert.ok(Math.abs(first.angle - second.angle) < 1e-9);
  const left = atom('p');
  assert.ok(timeAllowance(200, { category: 'tautology', expression: '(p ∧ r) ∨ (p → ¬r) is always true', left }) >
    timeAllowance(200, { category: 'basic', expression: '0 ∧ 1', left }));
});
