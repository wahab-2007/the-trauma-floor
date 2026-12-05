# Asset credits and licences

| Asset | Author and source | Licence and attribution |
| --- | --- | --- |
| Synthesized fallback gunshots, target impact, street ambience, start cue, game-over cue | Original procedural synthesis in `src/audio.js`, created for The Trauma Floor by the project contributors | Original repository material. No third-party samples or attribution requirements. |
| Studio gunshot recordings | The Free Firearm Sound Library by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney. See the source details below. | CC0 1.0 Universal. |
| Night sky, neighborhood props, zombie models, display textures, and target labels | Original procedural materials in `src/environment.js`, `src/display.js`, and `src/zombies.js`, created by the project contributors | Original repository material. No third-party textures. |
| Game-over illustration | Original hand-drawn SVG created for The Trauma Floor by the project contributors | Original repository material. No third-party illustration. |
| Fonts | System fonts installed on the player's device | No font files are distributed. |

The dependency licences for Three.js, Vite, and the test tooling are distributed with their respective npm packages.

## Firearm recordings

The [Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) recordings
were obtained from [Sidekick Sounds at commit 4f3a077](https://github.com/blkpanfa/sidekick-sounds/tree/4f3a077c12057b4f91e14803a7e3c9d564f6afaa).
The two near single-shot takes for each instrument were high-pass filtered, trimmed or padded, faded out,
and encoded to stereo MP3. The original recordings and cuts are available under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

| Game assets in `src/sounds/` | Source recordings |
| --- | --- |
| `pistol-1.mp3`, `pistol-2.mp3` | `gun/pistol/walther-ppq-near-shot{1,2}.flac` |
| `ak-1.mp3`, `ak-2.mp3` | `gun/automatic/ak-47-near-shot{1,2}.flac` |
| `shotgun-1.mp3`, `shotgun-2.mp3` | `gun/shotgun/mossberg-near-shot{1,2}.flac` |
| `revolver-1.mp3`, `revolver-2.mp3` | `gun/revolver/smith-wesson-642-near-shot{1,2}.flac` |
