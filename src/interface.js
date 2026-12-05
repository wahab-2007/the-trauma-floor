const sadFace = `
  <svg class="face" viewBox="0 0 180 180" role="img" aria-label="A scratched, sad face">
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      <path stroke-width="2.7" d="M103 16C72 9 41 23 25 48 8 74 10 112 25 136c13 22 43 34 68 31 27-2 51-13 64-37 13-23 16-57-1-83-11-18-28-27-53-31Z"/>
      <path opacity=".58" stroke-width="1.1" d="M20 57C34 26 65 12 95 15m17 2c19 4 34 14 44 28m12 35c2 24-6 49-21 65m-9 8c-23 15-48 17-66 14m-16-4c-14-6-25-14-35-28m-5-10c-7-20-10-36-2-56"/>
      <path stroke-width="2.3" d="M57 57c-8 1-12 11-11 22 1 8 5 14 11 13 8-1 11-10 10-20-1-9-5-16-10-15Zm62 1c-7 0-10 10-10 20 0 8 3 14 9 15 7 1 12-9 12-19 0-9-5-17-11-16Z"/>
      <path opacity=".64" stroke-width="1.25" d="M46 71c0-9 5-15 10-16m9 13 1 11-3 9m48-18c2-10 6-13 12-10m7 16-4 12-6 5"/>
      <path stroke-width="2.8" d="M51 133c7-11 16-21 31-25 19-7 38 6 49 24"/>
      <path opacity=".63" stroke-width="1.2" d="M52 136c7-13 22-27 37-28 16-1 30 10 39 23m-65-12c8-10 20-14 30-13"/>
      <path opacity=".51" stroke-width="1" d="m20 78 4-13m-4 21 2-7m13 63 6 5m89-121 7 4m21 88-4 9m-3 7-7 8m-93 12 8 3m42 4 9-1"/>
    </g>
  </svg>`;

export function formatTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function createInterface(root) {
  root.innerHTML = `
    <canvas id="arena" aria-label="First-person arena" hidden></canvas>
    <div id="hud" hidden>
      <div class="sr-only" id="score-card">
        <div>SCORE <span id="current-score">0</span></div>
        <div>ZOMBIES STOPPED <span id="current-stopped">0</span></div>
      </div>
      <p id="weapon-status" class="weapon-status" role="status" hidden></p>
      <aside id="lesson-card" class="lesson-card" aria-live="polite" hidden>
        <p id="lesson-progress"></p>
        <h2 id="lesson-title"></h2>
        <p id="lesson-message"></p>
        <p id="lesson-instruction"></p>
      </aside>
      <div id="crosshair" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="sr-only" id="current-question" aria-live="polite"></p>
    </div>
    <section class="screen menu" id="menu" aria-labelledby="title">
      <div class="menu-landscape" aria-hidden="true"><i></i><i></i></div>
      <div class="menu-content">
        <h1 id="title"><span>THE TRAUMA</span><span>FLOOR</span></h1>
        <fieldset class="mode-picker">
          <legend>Difficulty</legend>
          <label><input type="radio" name="difficulty" value="easy"><span>Easy</span></label>
          <label><input type="radio" name="difficulty" value="medium" checked><span>Medium</span></label>
          <label><input type="radio" name="difficulty" value="hard"><span>Hard</span></label>
        </fieldset>
        <div class="menu-actions">
          <button type="button" class="primary" data-action="play">PLAY</button>
          <button type="button" data-action="tutorial">TUTORIAL</button>
          <button type="button" data-action="settings">SETTINGS</button>
        </div>
        <p class="game-notice">Answer before time runs out. Shoot approaching zombies.</p>
        <p class="record">HIGH SCORE <span id="menu-best">0</span></p>
      </div>
    </section>
    <section class="screen" id="settings" aria-labelledby="settings-title" hidden>
      <div class="settings-content">
        <h2 id="settings-title">SETTINGS</h2>
        <form id="preferences">
          <label for="sensitivity">Mouse sensitivity <output id="sensitivity-value" for="sensitivity"></output></label>
          <input id="sensitivity" name="sensitivity" type="range" min=".15" max="3" step=".05">
          <label for="volume">Master volume <output id="volume-value" for="volume"></output></label>
          <input id="volume" name="volume" type="range" min="0" max="1" step=".01">
          <label class="toggle">Mute <input name="muted" type="checkbox"></label>
          <label class="toggle">Invert vertical mouse <input name="invert" type="checkbox"></label>
          <label class="toggle">Graphics quality
            <select name="quality"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
          </label>
        </form>
        <dl class="controls">
          <div><dt>MOUSE</dt><dd>AIM</dd></div>
          <div><dt>LEFT CLICK</dt><dd>SHOOT</dd></div>
          <div><dt>RIGHT CLICK</dt><dd>RELOAD</dd></div>
          <div><dt>HOLD BOTH</dt><dd>FULL AUTO</dd></div>
          <div><dt>ESC</dt><dd>PAUSE</dd></div>
        </dl>
        <p class="warning">Full auto shakes your aim after one second.</p>
        <button type="button" data-action="menu">BACK</button>
      </div>
    </section>
    <section class="screen" id="pause" aria-labelledby="pause-title" hidden>
      <div class="narrow">
        <h2 id="pause-title">PAUSED</h2>
        <p id="pause-notice" role="status" hidden></p>
        <div class="paired-actions">
          <button type="button" class="primary" data-action="resume">RESUME</button>
          <button type="button" data-action="menu">EXIT</button>
        </div>
      </div>
    </section>
    <section class="screen over" id="over" aria-label="Game over" hidden>
      <div class="over-content">
        ${sadFace}
        <dl class="results">
          <div><dt>SCORE</dt><dd id="result-score"></dd></div>
          <div><dt>HIGH SCORE</dt><dd id="result-best"></dd></div>
          <div><dt>TIME</dt><dd id="result-time"></dd></div>
          <div><dt>ZOMBIES STOPPED</dt><dd id="result-stopped"></dd></div>
        </dl>
        <div class="review">
          <p id="result-context"></p>
          <p id="result-question"></p>
          <p id="result-answer"></p>
          <p id="result-explanation"></p>
        </div>
        <div class="paired-actions">
          <button type="button" class="primary" data-action="play">RETRY</button>
          <button type="button" data-action="menu">EXIT</button>
        </div>
      </div>
    </section>
    <section class="screen" id="complete" aria-labelledby="complete-title" hidden>
      <div class="narrow">
        <h2 id="complete-title">Tutorial complete</h2>
        <p>In a timed run, each correct hit earns a point. A wrong answer, time running out, or a zombie reaching you ends the run.</p>
        <div class="paired-actions">
          <button type="button" class="primary" data-action="play">PLAY</button>
          <button type="button" data-action="menu">MENU</button>
        </div>
      </div>
    </section>
    <p id="menu-notice" class="menu-notice" role="alert" hidden></p>`;

  const select = (id) => root.querySelector(`#${id}`);
  const write = (id, value) => { select(id).textContent = value; };
  const screens = [...root.querySelectorAll('.screen')];
  const canvas = select('arena');
  const hud = select('hud');
  const reticle = select('crosshair');
  const weaponStatus = select('weapon-status');
  const form = select('preferences');

  return {
    canvas, form,
    show(screen, notice = '') {
      screens.forEach((item) => { item.hidden = item.id !== screen; });
      const active = screen === 'playing';
      canvas.hidden = !active && screen !== 'pause';
      hud.hidden = !active;
      write('pause-notice', screen === 'pause' ? notice : '');
      select('pause-notice').hidden = screen !== 'pause' || !notice;
      write('menu-notice', screen === 'menu' ? notice : '');
      select('menu-notice').hidden = screen !== 'menu' || !notice;
      if (!active) select(screen)?.querySelector('button')?.focus({ preventScroll: true });
    },
    best(score) { write('menu-best', score); },
    score(score) { write('current-score', score); },
    stopped(count) { write('current-stopped', count); },
    mode() { return root.querySelector('input[name="difficulty"]:checked').value; },
    weaponStatus(text) {
      if (weaponStatus.textContent === text) return;
      weaponStatus.textContent = text;
      weaponStatus.hidden = !text;
    },
    loadout(tutorial) {
      select('score-card').hidden = tutorial;
      select('lesson-card').hidden = !tutorial;
    },
    lesson(lesson, step, count, feedback) {
      write('lesson-progress', `TUTORIAL · ${step} / ${count} · NO TIMER`);
      write('lesson-title', lesson.title);
      const text = {
        correct: `Correct. ${lesson.summary}`,
        incorrect: `Try again. ${lesson.hint}`,
      };
      write('lesson-message', text[feedback] ?? lesson.hint);
      write('lesson-instruction', feedback === 'correct' ? 'ENTER OR SPACE TO CONTINUE' : '');
      select('lesson-card').dataset.feedback = feedback ?? '';
    },
    question(question) {
      write('current-question', [question.instruction, question.prompt, question.expression].filter(Boolean).join('. '));
    },
    crosshair(angle, feedback) {
      reticle.style.setProperty('--spin', `${angle}deg`);
      if (reticle.dataset.feedback !== feedback) reticle.dataset.feedback = feedback;
    },
    settings(prefs) {
      for (const name of ['sensitivity', 'volume', 'quality']) form.elements[name].value = prefs[name];
      for (const name of ['muted', 'invert']) form.elements[name].checked = prefs[name];
      write('sensitivity-value', `${prefs.sensitivity.toFixed(2)}×`);
      write('volume-value', `${Math.round(prefs.volume * 100)}%`);
    },
    results(run, highScore) {
      const { question, failure } = run;
      const label = (value) => value ? 'TRUE' : 'FALSE';
      write('result-score', run.score);
      write('result-best', highScore);
      write('result-time', formatTime(run.elapsed));
      write('result-stopped', run.stopped);
      write('result-context', [question.instruction, question.prompt].filter(Boolean).join('  '));
      write('result-question', question.expression);
      const reason = {
        timeout: 'TIME EXPIRED',
        zombie: 'A ZOMBIE REACHED YOU',
        incorrect: `YOU SHOT ${label(failure.hit)}`,
      }[failure.reason];
      write('result-answer', `${reason} · CORRECT ANSWER: ${label(question.answer)}`);
      write('result-explanation', [question.law, question.explanation].filter(Boolean).join(' · '));
    },
  };
}
