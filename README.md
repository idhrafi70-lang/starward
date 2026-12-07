# STARWARD — Expedition of the Kestrel

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/idhrafi70-lang/starward/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/idhrafi70-lang/starward/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An original 2D space-exploration game for the [make.fun "Make the best space exploration game" bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). Plain static files, no build step, no network: open `game/index.html` in desktop Chrome and fly.

## The game

You are the captain of the survey ship **Kestrel**, charting the seeded Veyra system: seven planets, an asteroid belt, the home station HELIOS GATE, and a signal at the edge of the charts — **THE ECHO** — that repeats your ship's name back at you.

- **Fly with thrust and drift** — W to burn the main engine, A/D to steer, S to retro-brake, or click anywhere to set an autopilot waypoint.
- **Fuel is a decision** — thrust burns it, docking at HELIOS GATE refills it, and ice can be converted into fuel (C) mid-route.
- **Scan and mine** — press E near a planet to survey it, hold E to mine ore, ice and data into a limited hold. While you mine, a gold beam tethers the ship to the planet and the running total rides beside you.
- **Objective compass** — a gold marker always points at the place the current mission wants next: the nearest unsurveyed world, the nearest planet holding the ore or ice you still need, THE ECHO, then the way home — with its distance in units.
- **An expedition log** records every discovery, flare warning and stage.
- **Three missions** — survey 3 worlds, stock the hold (30 ore + 20 ice), then scan THE ECHO, recover its artifact and bring it home.
- **Solar flares** sweep the system on a timer: shelter near HELIOS GATE or take hull damage.
- **Synthesised sound** (WebAudio, no audio files) and a live minimap of the whole system.

## Play

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser.

## Layout

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (constants & content), `random.js` (seeded RNG), `world.js` (the Veyra system), `ship.js` (flight physics), `input.js` (keyboard + mouse), `scan.js` (scanning, mining, log), `missions.js` (mission chain & flares), `objectives.js` (mission target & compass), `audio.js` (synth SFX), `render.js` (all canvas drawing), `main.js` (loop & states), `shots.js` (deterministic screenshot scenes).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders of the game's own code (cover first).

## Screenshots

Deterministic scenes via `?shot=title|play|scan|end&seed=1`, taken with Playwright headless Chromium (see `shots/shoot.mjs` in the workspace, not part of the entry).
