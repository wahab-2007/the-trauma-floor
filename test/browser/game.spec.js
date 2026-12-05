import { expect, test } from '@playwright/test';

async function playing(page) {
  await expect(page.locator('#hud')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('arena');
  await expect(page.locator('#current-question')).not.toBeEmpty();
}

async function aimAt(page, answer) {
  const x = answer ? -118 : 118;
  await move(page, x, 45);
  return x;
}

async function move(page, x, y) {
  await page.evaluate(async ([movementX, movementY]) => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, [x, y]);
}

async function click(page) {
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(175);
}

function answerForStarter(text) {
  const content = text.split('. ').at(-1);
  const given = Object.fromEntries(Array.from(text.matchAll(/([p-t]) = ([01])/g), ([, name, digit]) => [name, Number(digit)]));
  const operators = { '∧': [0, 0, 0, 1], '∨': [0, 1, 1, 1], '⊕': [0, 1, 1, 0], '→': [1, 1, 0, 1], '↔': [1, 0, 0, 1] };

  function valueFor(formula, row) {
    const tokens = formula.match(/[01⊤⊥p-t¬∧∨⊕→↔()]/g);
    let index = 0;
    function unary() {
      const token = tokens[index++];
      if (token === '¬') return Number(!unary());
      if (token === '(') {
        const value = expression();
        expect(tokens[index++]).toBe(')');
        return value;
      }
      return { 0: 0, 1: 1, '⊤': 1, '⊥': 0 }[token] ?? row[token];
    }
    function expression() {
      const left = unary();
      if (!operators[tokens[index]]) return left;
      const op = tokens[index++];
      return operators[op][left * 2 + unary()];
    }
    const value = expression();
    expect(index).toBe(tokens.length);
    expect([0, 1]).toContain(value);
    return value;
  }

  const rows = Array.from({ length: 32 }, (_, index) => Object.fromEntries(
    [...'pqrst'].map((name, position) => [name, (index >> position) & 1]),
  ));
  if (content.includes('≡')) {
    const [left, right] = content.split('≡');
    return rows.every((row) => valueFor(left, row) === valueFor(right, row));
  }
  if (text.startsWith('Is this a tautology?')) return rows.every((row) => valueFor(content, row) === 1);
  if (text.startsWith('Is this a contradiction?')) return rows.every((row) => valueFor(content, row) === 0);
  if (text.startsWith('Is this a contingency?')) return new Set(rows.map((row) => valueFor(content, row))).size === 2;
  const value = valueFor(content, given);
  const proposed = text.match(/Proposed output = ([01])/);
  return proposed ? value === Number(proposed[1]) : Boolean(value);
}

test('production game under a Pages subpath supports aiming, weapon audio, reloading, pause, scoring and retry', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) errors.push(response.url());
  });
  await page.addInitScript(() => {
    window.playedSounds = [];
    window.decodedClips = 0;
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const result = await decode.apply(this, args);
      window.decodedClips += 1;
      return result;
    };
    const connect = AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect = function (...args) {
      this.connectedGain = args[0].gain?.value;
      return connect.apply(this, args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.playedSounds.push({ duration: this.buffer?.duration, channels: this.buffer?.numberOfChannels, gain: this.connectedGain });
      return start.apply(this, args);
    };
  });
  const sounds = (duration) => page.evaluate((match) =>
    window.playedSounds.filter((sound) => Math.abs(sound.duration - match) < 0.001).length, duration);

  await page.goto('./');
  await expect(page).toHaveTitle('The Trauma Floor');
  await expect(page.getByRole('radio', { name: 'Medium' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Easy' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Hard' })).toBeVisible();
  if (process.env.CAPTURE_GAME) await page.screenshot({ path: '/tmp/trauma-menu.png' });
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('Full auto shakes your aim after one second.')).toBeVisible();
  await page.getByLabel('Graphics quality').selectOption('low');
  await page.getByLabel('Mute').check();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel('Graphics quality')).toHaveValue('low');
  await expect(page.getByLabel('Mute')).toBeChecked();
  await page.getByLabel('Mute').uncheck();
  await page.getByRole('button', { name: 'Back' }).click();

  await page.getByRole('button', { name: /^play$/i }).click();
  await playing(page);
  if (process.env.CAPTURE_GAME) await page.screenshot({ path: '/tmp/trauma-arena.png' });
  await expect(page.locator('#weapon-status')).toBeHidden();
  await expect(page.locator('#current-weapon')).toHaveCount(0);
  await expect(page.locator('#score-card')).toHaveClass('sr-only');
  const question = page.locator('#current-question');
  const first = await question.textContent();
  const firstAnswer = answerForStarter(first);
  await expect.poll(() => sounds(8)).toBe(1);
  await expect.poll(() => sounds(0.72)).toBe(1);

  await expect.poll(() => page.evaluate(() => window.decodedClips)).toBe(2);
  for (let i = 0; i < 10; i += 1) await click(page);
  await expect.poll(() => sounds(1.12)).toBe(10);
  expect(await page.evaluate(() => window.playedSounds.filter((sound) => sound.channels === 2 && sound.gain > 2).length)).toBe(10);
  await expect(page.locator('#current-score')).toHaveText('0');
  await expect(question).toHaveText(first);
  expect(await page.locator('#arena').evaluate((canvas) => canvas.width * canvas.height)).toBeLessThanOrEqual(460_000);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await expect(page.locator('#weapon-status')).toHaveText('RELOADING');
  await expect(page.locator('#weapon-status')).toBeHidden();
  await page.mouse.down({ button: 'left' });
  await page.mouse.down({ button: 'right' });
  await page.waitForTimeout(450);
  await page.mouse.up({ button: 'left' });
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => sounds(1.12)).toBeGreaterThan(13);
  await expect(page.locator('#weapon-status')).toBeHidden();

  await page.evaluate(() => document.exitPointerLock());
  await expect(page.getByRole('heading', { name: 'PAUSED' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await playing(page);
  const x = await aimAt(page, firstAnswer);
  await click(page);
  await expect(page.locator('#current-score')).toHaveText('1');
  await expect(question).not.toHaveText(first);
  await expect.poll(() => sounds(0.45)).toBe(1);

  await move(page, -x, -45);
  const second = await question.textContent();
  await aimAt(page, !answerForStarter(second));
  await click(page);
  await expect(page.getByRole('region', { name: 'Game over' })).toBeVisible();
  await expect(page.locator('#arena')).toBeHidden();
  await expect(page.locator('#result-score')).toHaveText('1');
  await expect(page.locator('#result-best')).toHaveText('1');
  await expect(page.locator('#result-answer')).toContainText('YOU SHOT');
  await expect.poll(() => sounds(2.3)).toBe(1);
  if (process.env.CAPTURE_GAME) await page.screenshot({ path: '/tmp/trauma-over.png' });
  await expect.poll(() => page.evaluate(() => Boolean(document.pointerLockElement))).toBe(false);
  // Chromium requires a fresh engagement gesture after some pointer-lock exits.
  await page.keyboard.press('Space');
  await playing(page);
  await expect(page.locator('#current-score')).toHaveText('0');

  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'PAUSED' })).toBeVisible();
  await page.getByRole('button', { name: 'Exit' }).click();
  await page.reload();
  await expect(page.locator('#menu-best')).toHaveText('1');
  expect(errors).toEqual([]);
});

test('pointer lock can be retried and multiple Glock hits stop a zombie', async ({ page }) => {
  const consoleErrors = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /THREE\.WebGL|shader/i.test(message.text())) consoleErrors.push(message.text());
  });
  await page.addInitScript(() => {
    Math.random = () => 0.01;
    localStorage.setItem('the-trauma-floor:v1', JSON.stringify({ settings: { quality: 'low' } }));
    const lock = HTMLCanvasElement.prototype.requestPointerLock;
    HTMLCanvasElement.prototype.requestPointerLock = function (...args) {
      HTMLCanvasElement.prototype.requestPointerLock = lock;
      if (lock) return Promise.reject(new Error('denied by test'));
      return this.dispatchEvent(new Event('pointerlockerror', { bubbles: true }));
    };
  });
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: /^play$/i }).click();
  await expect(page.getByRole('status')).toHaveText(/mouse lock was blocked/i);
  await page.getByRole('button', { name: 'Resume' }).click();
  await playing(page);
  await page.clock.fastForward(3500);
  await move(page, -122, 11);
  await click(page);
  await expect(page.locator('#current-stopped')).toHaveText('0');
  for (let i = 1; i < 5; i += 1) {
    await page.clock.fastForward(170);
    await click(page);
  }
  await expect(page.locator('#current-stopped')).toHaveText('1');
  await page.clock.fastForward(610);
  await expect(page.locator('#current-score')).toHaveText('0');
  expect(consoleErrors).toEqual([]);
  await expect(page.locator('#hud')).not.toContainText(/health|hit points/i);
});

test('unchecked zombies advance, pause with the game, and can end a timed run', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: /^play$/i }).click();
  await playing(page);
  await page.clock.fastForward(4100);
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.getByRole('heading', { name: 'PAUSED' })).toBeVisible();
  await page.clock.fastForward(60_000);
  await page.getByRole('button', { name: 'Resume' }).click();
  await playing(page);
  await page.clock.fastForward(9200);
  await expect(page.getByRole('region', { name: 'Game over' })).toBeVisible();
  await expect(page.locator('#result-answer')).toContainText('A ZOMBIE REACHED YOU');
  await expect(page.locator('#result-time')).toHaveText('00:12');
  await expect(page.locator('#result-stopped')).toHaveText('0');
});

test('tutorial remains active after a minute, allows retries, and teaches each lesson', async ({ page }) => {
  test.setTimeout(75_000);
  await page.setViewportSize({ width: 900, height: 580 });
  await page.addInitScript(() => {
    localStorage.setItem('the-trauma-floor:v1', JSON.stringify({ settings: { quality: 'low' } }));
  });
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: 'Tutorial', exact: false }).click();
  await playing(page);
  await expect(page.locator('#lesson-title')).toHaveText('Aim and shoot');
  await expect(page.locator('#lesson-progress')).toContainText('1 / 20');
  await expect(page.locator('#score-card')).toBeHidden();
  await page.clock.fastForward(60_000);
  await expect(page.locator('#lesson-title')).toHaveText('Aim and shoot');

  const wrong = await aimAt(page, false);
  await click(page);
  await expect(page.locator('#lesson-message')).toContainText('Try again.');
  await page.keyboard.press('Enter');
  await expect(page.locator('#lesson-progress')).toContainText('1 / 20');
  await move(page, -wrong, -45);

  const answers = [true, true, false, true, false, false, true, true, false, false, true, false, true, true, true, true, false, true, true, true];
  for (const [index, answer] of answers.entries()) {
    await expect(page.locator('#lesson-progress')).toContainText(`${index + 1} / 20`);
    const x = await aimAt(page, answer);
    await click(page);
    await expect(page.locator('#lesson-message')).toContainText('Correct.');
    await move(page, -x, -45);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('heading', { name: 'Tutorial complete' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu', exact: false }).click();
  await expect(page.locator('#menu-best')).toHaveText('0');
});
