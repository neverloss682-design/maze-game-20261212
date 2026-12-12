# Lantern Cartographer

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/neverloss682-design/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/neverloss682-design/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A maze-mapping adventure in six seeded chambers. You are the cartographer:
your lantern lights the stone around you, and the map on the right **fills in
tile by tile as you explore**. Every chamber hides a brass key behind wrong
turns, a locked gate guarding the glowing EXIT, spike traps that cost oil and
score, and dead ends that pay the curious with echo shards and oil flasks.

Steps and time burn lantern oil — when the oil dies, so does the light.
Chambers grow from 15×11 to 31×21, each with its own palette: Flooded Steps,
Mossbound Gallery, Ember Vault, Frost Archive, Thorn Hollow and the Crown of
Echoes. Earn up to three stars per chamber for speed, few steps and oil to
spare.

## How to play

Open `game/index.html` in a browser (or serve the `game/` folder). No network,
no assets — everything is drawn on one canvas, sound is synthesized live.

- **WASD / arrow keys** — walk (each step burns a little oil)
- **Mouse click** — pathfind to a corridor; routes avoid spike traps
- **C** — chalk mark: set your recall point
- **F** — flare: ink a wide circle of the map around you
- **R** — recall rope: slide back to your chalk mark (limited)
- **Space** — compass pulse: arrow to the exit for 4s, costs 3% oil
- **P** pause · **H** help · **M** mute · **Shift+R** restart chamber
- **Enter** — start / continue

Find the key, unlock the coloured gate, and reach the teal EXIT beacon before
the oil runs out. Add `?seed=N` to the URL to reshuffle every chamber, or
`?shot=1..4` for the deterministic screenshot states.

## Source layout

`game/src/` is split by responsibility: `maze-generator.js` (seeded
backtracker + braid, gate/key/trap placement), `game-state.js` (run state,
fog of war, screenshot states), `player-movement.js` (glides, click
pathfinding, pickups and traps), `tools.js`, `sound-synth.js`,
`render-maze.js`, `render-minimap.js`, `hud.js`, `chambers.js`, `config.js`,
`seeded-rng.js` and `main.js` (input + frame loop). `main.ts` packages
`game/` + `screenshots/` into `/output` with the vendored kit dossier builder.
