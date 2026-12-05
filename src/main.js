import { bindPointerLock, createAim } from './aim.js';
import { createAudio } from './audio.js';
import { createMotion, difficultyAt, timeAllowance } from './difficulty.js';
import { createDisplay, createTargets } from './display.js';
import { createStage } from './environment.js';
import { createInterface } from './interface.js';
import { createQuestionSource } from './questions.js';
import { Run, reloadDuration } from './run.js';
import { createStorage } from './storage.js';
import './style.css';

const root = document.querySelector('#app');
const ui = createInterface(root);
const audio = createAudio();
const storage = createStorage();
const prefs = storage.settings;
let stage;
let aim;
let display;
let targets;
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
  ui.score(run.score);
  ui.question(run.question);
  display.draw(run.question);
}

function finish() {
  if (phase === 'over') return;
  cancelAnimationFrame(frameId);
  requested = false;
  audio.stopReload();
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
  const { phase: targetPhase, angle } = motion(run.elapsed, rate);
  targets.move(targetPhase, rate);
  aim.update(run.elapsed);
  display.countdown(run.countdown());
  ui.crosshair(angle, run.elapsed < feedbackUntil ? feedback : '');
  stage.render();
  if (run.deadline === null) run.ready(performance.now());
  frameId = requestAnimationFrame(renderFrame);
}

function pause() {
  if (phase !== 'playing') return;
  cancelAnimationFrame(frameId);
  run.pause(performance.now());
  if (run.failure) {
    finish();
    return;
  }
  audio.ambience(false);
  audio.stopReload();
  storage.record(run.score, run.elapsed);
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
    if (run.deadline === null && !run.score) audio.play('start');
    if (run.reloadAt !== null) audio.reload((reloadDuration - (run.reloadAt - run.elapsed)) / 1000);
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

function play() {
  if (phase !== 'menu' && phase !== 'over') return;
  if (contextLost) {
    show('menu', 'The graphics context is recovering. Try again in a moment.');
    return;
  }
  if (!stage) {
    try {
      stage = createStage(ui.canvas);
      aim = createAim(stage.camera);
      display = createDisplay(stage.scene);
      targets = createTargets(stage.scene, stage.concrete);
    } catch {
      stage = undefined;
      show('menu', 'WebGL is unavailable. Enable hardware acceleration and try again.');
      return;
    }
  }
  run = new Run(createQuestionSource(), timeAllowance);
  motion = createMotion();
  aim.reset();
  feedback = '';
  feedbackUntil = 0;
  prepareQuestion();
  show('pause');
  resume();
}

function exit() {
  requested = false;
  cancelAnimationFrame(frameId);
  lock.release();
  audio.stopReload();
  audio.ambience(false);
  run = undefined;
  show('menu');
}

root.addEventListener('click', (event) => {
  const action = event.target.closest('button')?.dataset.action;
  if (action === 'play') play();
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

ui.canvas.addEventListener('pointerdown', (event) => {
  if (phase !== 'playing' || !lock.locked() || event.button !== 0) return;
  event.preventDefault();
  const result = run.shoot(performance.now(), () => targets.hit(stage.camera));
  if (result === 'dry') audio.play('dry');
  if (result === 'miss' || result === 'correct' || result === 'incorrect') {
    aim.kick(run.elapsed);
    audio.play('shot');
    feedback = result;
    feedbackUntil = run.elapsed + 115;
  }
  if (run.failure) {
    finish();
  } else if (result === 'correct') {
    storage.record(run.score, run.elapsed);
    ui.best(storage.stats.highScore);
    audio.play('impact');
    prepareQuestion();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (phase === 'playing' && event.code === 'KeyR') {
    if (run.reload(performance.now())) audio.reload();
    if (run.failure) finish();
  }
  if (event.code === 'Escape') {
    if (phase === 'playing') pause();
    if (phase === 'settings') exit();
  }
  if (phase === 'over' && (event.code === 'Space' || event.code === 'Enter')) {
    event.preventDefault();
    play();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('pagehide', () => {
  if (run) storage.record(run.score, run.elapsed);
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
