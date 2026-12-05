import { bindPointerLock, createAim } from './aim.js';
import { createAudio } from './audio.js';
import { createMotion, difficultyAt, modes, timeAllowance } from './difficulty.js';
import { createDisplay, createTargets } from './display.js';
import { createStage } from './environment.js';
import { createInterface } from './interface.js';
import { createQuestionSource } from './questions.js';
import { Run } from './run.js';
import { createStorage } from './storage.js';
import { lessons } from './tutorial.js';
import { createTrigger, glock } from './weapons.js';
import { createZombies } from './zombies.js';
import './style.css';

const root = document.querySelector('#app');
const ui = createInterface(root);
const audio = createAudio();
const storage = createStorage();
const prefs = storage.settings;
const trigger = createTrigger();
let stage;
let aim;
let display;
let targets;
let zombies;
let phase = 'menu';
let requested = false;
let contextLost = false;
let run;
let motion;
let rate;
let frameId;
let feedback = '';
let feedbackUntil = 0;

function show(screen, notice) {
  phase = screen;
  ui.show(screen, notice);
}

function updateSettings() {
  ui.settings(prefs);
  audio.settings(prefs.volume, prefs.muted);
  if (phase === 'playing') stage.setQuality(prefs.quality);
}

function prepareQuestion() {
  rate = difficultyAt(run.score);
  if (run.lessons) ui.lesson(run.question, run.score + 1, run.lessons.length);
  ui.score(run.score);
  ui.question(run.question);
  display.draw(run.question);
}

function finish() {
  if (phase === 'over') return;
  cancelAnimationFrame(frameId);
  requested = false;
  trigger.reset();
  audio.ambience(false);
  audio.play('over');
  storage.record(run.score, run.elapsed);
  ui.best(storage.stats.highScore);
  ui.results(run, storage.stats.highScore);
  show('over');
  lock.release();
}

function renderFrame() {
  if (phase !== 'playing') return;
  const now = performance.now();
  run.tick(now);
  if (run.failure) {
    finish();
    return;
  }
  const angle = run.lessons ? 0 : motion(run.elapsed, rate);
  const held = trigger.held(now);
  aim.update(run.elapsed, held);
  if (held) fire(now, true);
  if (phase !== 'playing') return;
  ui.weaponStatus(run.reloadAt !== null ? 'RELOADING' : run.rounds === 0 ? 'RIGHT CLICK TO RELOAD' : '');
  display.countdown(run.countdown());
  ui.crosshair(angle, run.elapsed < feedbackUntil ? feedback : '');
  stage.render();
  if (!run.isReady) run.ready(performance.now());
  frameId = requestAnimationFrame(renderFrame);
}

function pause() {
  if (phase !== 'playing') return;
  cancelAnimationFrame(frameId);
  trigger.reset();
  run.pause(performance.now());
  if (run.failure) {
    finish();
    return;
  }
  audio.ambience(false);
  if (!run.lessons) storage.record(run.score, run.elapsed);
  show('pause');
  lock.release();
}

function pointerError() {
  if (!requested) return;
  requested = false;
  show('pause', 'Mouse lock was blocked. Click Resume to try again.');
}

const lock = bindPointerLock(ui.canvas, {
  onChange(locked) {
    if (!locked) {
      pause();
      return;
    }
    if (!requested || !run) {
      lock.release();
      return;
    }
    requested = false;
    show('playing');
    stage.setQuality(prefs.quality);
    audio.ambience(true);
    if (!run.elapsed) audio.play('start');
    run.resume(performance.now());
    renderFrame();
  },
  onError: pointerError,
  onMove(x, y) {
    if (phase === 'playing') aim.move(x, y, prefs);
  },
});

function resume() {
  if (!run || requested || contextLost || phase !== 'pause') return;
  audio.unlock();
  requested = true;
  lock.request();
}

function play(tutorial = false) {
  if (!['menu', 'over', 'complete'].includes(phase)) return;
  if (contextLost) {
    show('menu', 'The graphics context is recovering. Try again in a moment.');
    return;
  }
  if (!stage) {
    try {
      stage = createStage(ui.canvas);
      aim = createAim(stage.camera);
      display = createDisplay(stage.scene);
      targets = createTargets(stage.scene);
      zombies = createZombies(stage.scene);
    } catch {
      stage = undefined;
      show('menu', 'WebGL is unavailable. Enable hardware acceleration and try again.');
      return;
    }
  }
  const mode = modes[ui.mode()];
  zombies.reset(mode);
  trigger.reset();
  run = new Run(tutorial ? null : createQuestionSource(),
    (score, question) => timeAllowance(score, question) * mode.time,
    tutorial ? lessons : null, tutorial ? null : zombies);
  ui.stopped(0);
  ui.loadout(tutorial);
  ui.weaponStatus('');
  motion = createMotion();
  aim.reset();
  feedback = '';
  feedbackUntil = 0;
  prepareQuestion();
  show('pause');
  resume();
}

function exit() {
  trigger.reset();
  requested = false;
  cancelAnimationFrame(frameId);
  lock.release();
  audio.ambience(false);
  run = undefined;
  zombies?.reset();
  show('menu');
}

root.addEventListener('click', (event) => {
  const action = event.target.closest('button')?.dataset.action;
  if (action === 'play') play();
  if (action === 'tutorial') play(true);
  if (action === 'resume') resume();
  if (action === 'menu') exit();
  if (action === 'settings') show('settings');
});

ui.form.addEventListener('input', (event) => {
  const field = event.target;
  if (field.type === 'range') prefs[field.name] = field.valueAsNumber;
  if (field.type === 'checkbox') prefs[field.name] = field.checked;
  if (field.name === 'quality') prefs.quality = field.value;
  updateSettings();
  storage.save();
});

function fire(now, automatic) {
  const result = run.shoot(now, () => targets.hit(stage.camera, run.zombies), automatic);
  if (result !== 'blocked' && result !== 'empty') {
    aim.kick(run.elapsed, glock.recoil);
    audio.shot();
    feedback = result;
    feedbackUntil = run.elapsed + 115;
  }
  if (run.failure) {
    finish();
  } else if (result === 'zombie-stopped') {
    ui.stopped(run.stopped);
    audio.play('impact');
  } else if (run.lessons && ['correct', 'incorrect'].includes(result)) {
    if (result === 'correct') audio.play('impact');
    ui.lesson(run.question, run.score + 1, run.lessons.length, result);
  } else if (result === 'correct') {
    storage.record(run.score, run.elapsed);
    ui.best(storage.stats.highScore);
    audio.play('impact');
    prepareQuestion();
  }
}

document.addEventListener('contextmenu', (event) => {
  if (phase === 'playing' && lock.locked()) event.preventDefault();
});
document.addEventListener('mousedown', (event) => {
  if (phase !== 'playing' || !lock.locked() || ![0, 2].includes(event.button)) return;
  event.preventDefault();
  const now = performance.now();
  if (trigger.press(event.button, now)) fire(now, Boolean(trigger.held(now)));
});

document.addEventListener('mouseup', (event) => {
  if (phase !== 'playing' || !lock.locked()) return;
  if (trigger.release(event.button) && run.reload(performance.now())) audio.play('reload');
});

document.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'Escape') {
    if (phase === 'playing') pause();
    if (phase === 'settings') exit();
  }
  if (event.code !== 'Space' && event.code !== 'Enter') return;
  if (phase === 'over') {
    event.preventDefault();
    play();
  }
  if (phase === 'playing' && run.advanceLesson()) {
    event.preventDefault();
    if (run.complete) {
      trigger.reset();
      cancelAnimationFrame(frameId);
      audio.ambience(false);
      show('complete');
      lock.release();
    } else {
      prepareQuestion();
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('pagehide', () => {
  if (run && !run.lessons) storage.record(run.score, run.elapsed);
});
window.addEventListener('resize', () => {
  if (phase === 'playing') stage.resize();
});

ui.canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  contextLost = true;
  pause();
  if (phase === 'pause') show('pause', 'Waiting for the graphics context to recover.');
});
ui.canvas.addEventListener('webglcontextrestored', () => {
  contextLost = false;
  if (phase === 'pause') show('pause');
  if (phase === 'menu') show('menu');
});

updateSettings();
ui.best(storage.stats.highScore);
show('menu');
