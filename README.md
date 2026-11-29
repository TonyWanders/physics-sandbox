# Tumbleworks — Build, Break, Launch

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/TonyWanders/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/TonyWanders/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A physics sandbox game that plays offline in a desktop browser from its own
files. Build with crates, planks, beams, wheels and carts, then watch them
stack, topple and fly. No library, no network request: the physics is a
hand-written verlet engine (particles, distance constraints, static
segments), the sounds are synthesised with WebAudio at run time.

## Play

Open `game/index.html` in a desktop browser (serve it first, for example
`node serve.ts`, then http://localhost:8080/), or play the three challenges:

- **Bridge the Gap** — span the gap with planks and beams, then drive the
  cart across. A bridge that sags too far snaps.
- **Topple the Tower** — knock the tower down with balls, crates and blasts.
  Every crate that tumbles counts.
- **Launch the Basket** — build a ramp, roll a ball down it and land it in
  the basket. Mind the bounce.

Ten tools on the toolbar: Grab, Crate, Ball, Plank, Beam, Wheel, Cart,
Blast, Pin, Erase. Keyboard: 1-0 picks a tool, Space pauses, R restarts,
C clears your builds.

## Layout

- `game/` — the playable game as static files (`index.html` and its ES
  modules under `game/src/`, no build step)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with make.fun's
  `buildDossier`
- `screenshots/` — four real renders of the game (cover, collapse, flight,
  build), taken with `?shot=` scenes that stage the physics
  deterministically
- `shots.json` — the four screenshot scenes and their queries
- `serve.ts` — a tiny static server for local play-testing
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit

## Screenshots

The four shots are staged by `game/src/shots.js`: each one builds with the
game's own spawn functions, plays the real physics forward a fixed number
of steps, then freezes, so the frame is exactly what a player sees mid-game
and the same scene always gives the same frame.

---

Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards
