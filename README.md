# Embervale — Last Hearth of the Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/ham919390/makefun-best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/ham919390/makefun-best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original survival game built for the [make.fun](https://make.fun/bounty/best-survival-game-20261130-2200) best-survival-game bounty. You are the warden of Embervale: gather wood, stone and berries by day, raise a campfire and palisade walls before dark, cook hot meals, and hold off the ash wolves when night falls. Hunger always drains, fire burns fuel, and every day survived raises the stakes.

## How to play

- **WASD / arrows** — move
- **Hold SPACE** near a pine, boulder, bush or mushroom — gather
- **Click** — swing your axe at wolves
- **E** — eat a berry (+14 hunger) · **Q** — eat a cooked meal (+38 hunger, +12 health)
- **1** — build a campfire (5 wood + 3 stone) · **2** — palisade wall (4 wood)
- **3** — cook a meal near a lit fire (2 berries + 1 wood) · **F** — stoke the fire with wood

Day is for gathering and building; at night the ash wolves stalk, circle your firelight, and bite. Dawn sends them back to the treeline. Standing by a lit fire while fed slowly heals you. Rain makes fires burn faster. Score: 100 per day survived, 25 per wolf driven off, plus gathering and cooking.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network: `game/` is plain static files, all art drawn in code on a canvas, sounds synthesized with WebAudio.

## Layout

- `game/index.html` — page shell and canvas
- `game/src/main.js` — game loop, state machine, input
- `game/src/config.js` — all tuning numbers
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — vale generation (pines, rocks, bushes, pond) and regrowth
- `game/src/daynight.js` — day/night clock, sky, weather
- `game/src/player.js` — movement, gathering, eating, axe
- `game/src/enemies.js` — ash-wolf stalking, circling and biting
- `game/src/building.js` — campfires, walls, cooking, stoking
- `game/src/render.js` — all canvas drawing: world, firelight, HUD, title, game over
- `game/src/audio.js` — synthesized sound effects (no audio files)
- `game/src/shots.js` — screenshot staging (`?shot=start|day|night|end`)
- `main.ts` — the make.fun hand-in program (Node 22, writes `dossier.json`)
- `screenshots/` — real headless-Chromium renders of the game

## License

MIT — see [LICENSE](LICENSE). SPDX-License-Identifier: MIT
