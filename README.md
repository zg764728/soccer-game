# Harbor Lights Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zg764728/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zg764728/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 5-a-side soccer game, built for make.fun's "Make the best soccer game" bounty. Ember Foxes (red, you) take on Azure Waves (blue) under the lights at Harbor Lights Stadium — a full 90-second match that plays as a 90-minute game, with passing, shooting, stamina, goal celebrations, and a full-time result screen.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network is needed; everything is local.

- **WASD / arrow keys** — move the player you control (marked with a yellow arrow; control switches automatically to the Fox nearest the ball)
- **Space** — pass to a teammate
- **K or Enter** — shoot at the Waves' goal (shots rise off the grass)
- **Click on the pitch** — pass toward that spot
- **Shift** — sprint (drains stamina, shown bottom-left)
- **P** — pause, **M** — mute, **R** — restart the match

Score more than the Waves before the clock reaches 90:00. After a goal the other team kicks off; at full time the result screen shows the score, the goal times, and lets you play again.

## What's inside

- `game/index.html` — the page; `game/src/` is the game, one file per job:
  - `main.js` — bootstrap, game loop, deterministic screenshot scenes (`?shot=start|play|end&seed=1`)
  - `match.js` — phases, clock, score, kickoffs, goals, full time
  - `teams.js` — formations, stamina, player control, AI (pressing, marking, goalkeeping)
  - `ball.js` — ball physics, passing, shooting, goal detection
  - `render.js` — pitch, goals, crowd, players, ball, HUD and overlays
  - `input.js` — keyboard and mouse
  - `audio.js` — synthesised WebAudio whistles, kicks and crowd (no audio files)
  - `rng.js` — seeded random numbers
- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — 4 screenshots taken of the running game: kickoff, mid-match action, live play, full time.

## License

MIT — see `LICENSE`.
