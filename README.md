# The Trauma Floor

A first-person browser game for AF2 / COMPSCI2003 propositional logic practice. You stand on an empty road in heavy night fog. Shoot the stationary green **TRUE** or red **FALSE** target before time runs out, and stop zombies as they approach along the street. Each correct answer earns one point. An incorrect answer, a timeout, or a zombie reaching you ends the run. Stopped zombies dissolve into dust and add two seconds to the current question. Zombie stops are tracked separately from your logic score.

| Input | Action |
| --- | --- |
| Mouse | Aim within the forward 180° arc |
| Left click | Shoot |
| Right click | Reload |
| Hold left and right | Full auto. Aim starts jerking after one second and settles after release. |
| Enter or Space after a correct tutorial answer | Continue the lesson |
| Esc | Pause |
| Space or Enter at game over | Retry |

Choose Easy, Medium, or Hard to change the timer and zombie pressure. The Glock has a fictional 40-round magazine and unlimited reserve ammunition. Standard zombies and faster purple runners each take 3–7 hits, rolled when they spawn. Red zombies move at standard speed and take 12 hits. Crawlers move slower and take two hits. **Tutorial** has 20 guided lessons with unlimited time, explanations, and retries. Zombies appear only in timed runs. Tutorial answers do not count toward timed high scores. Use a desktop browser with WebGL 2 and a mouse. If pointer lock is denied, click **Resume** to try again.

## Develop

Use Node.js 20.19+ within the 20.x release line, or Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run build` writes a self-contained site to `dist/`. The game uses Web Audio for locally bundled CC0 gunshot recordings and original ambience and browser storage for scores, survival time, and settings. It needs no application server or account.

## Verify

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The unit suite checks all 2,304 fixed questions and 12,000 procedural samples against an independent truth-table evaluator. The Chromium suite serves the production build at `/the-trauma-floor/` and exercises the game through the browser. The suite can use system Chromium or an executable selected with `CHROMIUM_PATH`.

## Publish to GitHub Pages

1. In the GitHub repository, open **Settings → Pages** and select **GitHub Actions** as the source.
2. Push to `main` or run **Deploy The Trauma Floor** from the **Actions** tab.
3. Open the URL shown in the successful workflow's `github-pages` deployment.

The workflow tests the logic and builds the static site before publishing. Relative assets support repository subpaths. See [asset credits](ASSET_LICENSES.md).
