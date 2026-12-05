import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAim, updateLook } from '../../src/aim.js';
import { createMotion, difficultyAt, timeAllowance } from '../../src/difficulty.js';
import { atom } from '../../src/logic.js';
import { Run } from '../../src/run.js';
import { lessons } from '../../src/tutorial.js';
import { createTrigger, glock } from '../../src/weapons.js';

function activeRun(duration = 3500) {
  const run = new Run((score) => ({ answer: score % 2 === 0 }), () => duration);
  run.resume(50);
  run.ready(50);
  return run;
}

test('the magazine empties and reloads without interrupting the question clock', () => {
  const run = activeRun(30_000);
  for (let index = 0; index < glock.capacity; index += 1) {
    assert.equal(run.shoot(100 + index * glock.shotInterval, () => undefined), 'miss');
  }
  assert.equal(run.shoot(10_000, () => assert.fail('empty magazine raycast')), 'empty');
  assert.equal(run.reload(10_001), true);
  assert.equal(run.shoot(10_100, () => assert.fail('reloading raycast')), 'blocked');
  assert.equal(run.deadline, 30_000);
  assert.equal(run.shoot(10_001 + glock.reloadTime, () => true), 'correct');
});

test('holding both buttons enables fast shots without reloading on release', () => {
  const trigger = createTrigger();
  assert.equal(trigger.press(2, 20), false);
  assert.equal(trigger.release(2), true);
  assert.equal(trigger.press(0, 30), true);
  assert.equal(trigger.press(2, 40), true);
  assert.equal(trigger.held(1041), 1001);
  assert.equal(trigger.release(2), false);
  assert.equal(trigger.held(1100), 0);
  const run = activeRun();
  assert.equal(run.shoot(100, () => undefined), 'miss');
  assert.equal(run.shoot(100 + glock.autoInterval, () => undefined, true), 'miss');
});

test('automatic aim shake starts after one second and recovers gradually', () => {
  const camera = { rotation: { set(pitch, yaw) { this.pitch = pitch; this.yaw = yaw; } } };
  const aim = createAim(camera, () => .95);
  aim.update(1000, 1000);
  assert.equal(camera.rotation.yaw, 0);
  aim.update(1040, 1040);
  const peak = camera.rotation.yaw;
  assert.ok(peak > .5);
  aim.update(1070, 0);
  assert.ok(camera.rotation.yaw > .3 && camera.rotation.yaw < peak);
  aim.update(2400, 0);
  assert.ok(camera.rotation.yaw < .01);
});

test('Glock cadence gates shots and remains in effect across pauses', () => {
  const run = activeRun();
  assert.equal(run.shoot(100, () => undefined), 'miss');
  assert.equal(run.shoot(100 + glock.shotInterval - 1, () => assert.fail('shot during cooldown')), 'blocked');
  assert.equal(run.shoot(100 + glock.shotInterval, () => undefined), 'miss');
  run.pause(100 + glock.shotInterval + 10);
  run.resume(1_000);
  assert.equal(run.shoot(1_001, () => assert.fail('pause must not clear cooldown')), 'blocked');
  assert.equal(run.shoot(1_000 + glock.shotInterval, () => true), 'correct');
});

test('all tutorial lessons allow unlimited time, incorrect guesses, and advancement after a correct answer', () => {
  const run = new Run(null, () => assert.fail('tutorial must never start a timer'), lessons);
  const answers = [true, true, false, true, false, false, true, true, false, false, true, false, true, true, true, true, false, true, true, true];
  run.resume(0);
  for (const [index, answer] of answers.entries()) {
    const now = index * 100_000;
    assert.equal(run.question.answer, answer);
    run.ready(now);
    assert.equal(run.countdown(), null);
    assert.equal(run.advanceLesson(), false);
    assert.equal(run.shoot(now + 50_000, () => !answer), 'incorrect');
    assert.equal(run.failure, null);
    assert.equal(run.shoot(now + 51_000, () => answer), 'correct');
    assert.equal(run.shoot(now + 52_000, () => assert.fail('already answered')), 'blocked');
    assert.equal(run.advanceLesson(), true);
  }
  assert.equal(run.complete, true);
  assert.equal(run.score, lessons.length);
  assert.equal(run.advanceLesson(), false);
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

test('pause freezes elapsed time and countdown, while timeout ends an active run', () => {
  const run = activeRun(1700);
  run.shoot(100, () => undefined);
  run.pause(210);
  const pausedAt = run.elapsed;
  run.tick(5000);
  assert.equal(run.elapsed, pausedAt);
  run.resume(7000);
  run.tick(8400);
  run.tick(8540);
  assert.equal(run.failure.reason, 'timeout');
  assert.equal(run.elapsed, 1700);
  assert.equal(run.countdown(), 0);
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
    for (const key of ['seconds', 'spin']) {
      assert.ok(Math.abs(difficultyAt(score - 0.001)[key] - difficultyAt(score + 0.001)[key]) < 0.01);
    }
  }
  const slower = createMotion();
  const faster = createMotion();
  for (let step = 1; step <= 30; step += 1) slower(step * (1000 / 30), difficultyAt(30));
  for (let step = 1; step < 144; step += 1) faster(step * (1000 / 144), difficultyAt(30));
  const first = slower(1000, difficultyAt(30));
  const second = faster(1000, difficultyAt(30));
  assert.ok(Math.abs(first - second) < 1e-9);
  const left = atom('p');
  assert.ok(timeAllowance(200, { category: 'tautology', expression: '(p ∧ r) ∨ (p → ¬r) is always true', left }) >
    timeAllowance(200, { category: 'basic', expression: '0 ∧ 1', left }));
});
