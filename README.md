# TumbleWorks — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/adhais23/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/adhais23/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

TumbleWorks is a complete 2D physics sandbox game that runs offline in a
desktop browser from static files. Build towers, bridges, cars, catapults
and domino runs from beams, balls, crates, wheels, springs and ropes — then
smash them with the wrecking ball or the bomb and watch them tumble.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no
network request: every file the game loads sits under `game/`.

## How to play

- **Tools (keys 1–0):** Grab, Beam, Ball, Box, Wheel, Spring, Rope,
  Anchor, Eraser, Bomb — plus a wind tool on the canvas.
- **Mouse:** drag to lay beams, click to spawn parts, grab any part and
  throw it.
- **Keys:** `Space` pause · `G` flip gravity · `M` mute · `1–0` tools.
- **Presets:** Tower, Bridge, Car, Dominoes, Pendulum, Wrecker, Catapult.
- **Goals:** bridge the pit, stack a ten-high tower, land a ball in the
  bullseye ring, demolish the tower, launch a part above the roof.
- **Sound:** synthesized with WebAudio — thuds, clicks, pops, booms.
  No audio files are shipped.

## How it works

A small verlet engine written from scratch (`game/src/physics.js`):
particles + distance constraints, circles and boxes, springs and ropes,
beam collision, ground friction, explosions that snap rods. Fixed 1/60 s
steps, seeded scenes, deterministic playback. The game is split into one
file per job — physics, world/presets/goals, rendering, tools/input,
audio, main loop — so each file is easy to read on its own.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zak4nd90&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
