# The Trauma Floor

A first-person browser game for AF2 / COMPSCI2003 propositional logic practice. From a concrete pillar above an abyss, read each proposition and shoot **TRUE** or **FALSE** before time expires. Each correct answer earns one point. An incorrect hit or timeout ends the run.

| Input | Action |
| --- | --- |
| Mouse | Aim within the forward 180° arc |
| Left click | Shoot |
| R | Reload |
| Esc | Pause |
| Space or Enter at game over | Retry |

The cylinder holds six rounds, and misses consume ammunition. Reloading takes 1.5 seconds, during which the clock and targets keep moving. Use a desktop browser with WebGL 2 and a mouse. If pointer lock is denied, click **Resume** to try again.

## Develop

Use Node.js 20.19+ within the 20.x release line, or Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run build` writes a self-contained site to `dist/`. The game uses Web Audio for original procedural sounds and browser storage for scores, survival time, and settings. It needs no application server or account.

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
