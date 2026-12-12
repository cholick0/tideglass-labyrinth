# Tideglass Labyrinth

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/cholick0/tideglass-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/cholick0/tideglass-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A tidal maze game built for the [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200)
"best maze game" bounty.

You are the dawn courier crossing a labyrinth of glass walls built over the
sea at sunrise. Reach the **golden EXIT gate** before the level clock runs
out. The chart in the corner fills in as you walk — it remembers your route,
not the whole maze — so a wrong turn costs time and steps, and chalk marks
(click the maze) are how you avoid making it twice.

## How it plays

- **WASD / arrow keys** — glide cell to cell through the glass corridors
- **Shift** — dash down the straights (watch the wake)
- **Space** — compass pulse: a golden ring and arrow point at the EXIT,
  three per level, so spend them at the forks that fool you
- **Mouse click** — drop or lift a chalk ✕ mark on any cell
- **R** — restart the level

## Depth

- Procedural mazes that grow level by level, braided with loops so detours
  cost time instead of ending the run
- **Locked tide-doors** on the route from level 2, with brass keys hidden in
  dead-end branches — detour, remember, come back
- **Tide channels**: shortcut passages that flood shut at high tide and open
  again as the water falls; the HUD tide gauge warns you before they seal
- **Dawn-gems** in the dead ends, worth score if you dare the detour
- Every run is **timed and counted**: countdown clock, step counter, gems,
  keys, pulses and score, with a win screen that breaks the run down
- Procedural WebAudio — splashing steps, glass bumps, brass keys, the sea
  breathing underneath — no audio files, no network, static files only

## Layout

- `game/` — the static game (`index.html` + `src/` modules: maze generator,
  player, tide, renderer, minimap chart, HUD, audio)
- `screenshots/` — renders of the game itself
- `main.ts` — Node 22 hand-in program: copies `game/` + `screenshots/` to
  the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

Open `game/index.html` through any static file server in desktop Chrome to
play. MIT licensed.
