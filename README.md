# Emberwick — The Lantern Maze

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/tiars837/maze-game-12-dec/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/tiars837/maze-game-12-dec/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game built for the make.fun best maze game bounty. You are
the cartographer: your lantern is the clock, the parchment map fills only
where its light has been, and every wrong turn is paid for in oil.

## How it plays

- **Descend depth by depth.** Each maze is grown from a seed, larger and
  darker than the last, with the gilded door at the far end of the longest
  walk.
- **Oil is health, light and score.** It drains as you walk, faster when you
  sprint. Flasks refill it; gems in dead ends reward the detour; leftover
  oil and beating par pay at the tally.
- **Brass gates change the route.** From depth 2, gates lock the true path
  and their keys hide in side branches.
- **Wardens patrol from depth 3.** They hunt by sight and sprint-noise.
  Caught, you lose 30 oil and are dragged back to the last lantern post you
  lit.
- **Tools:** a compass pulse that points to the door for 4 oil, chalk marks
  that ink both stone and map, and lantern posts as checkpoints.
- **Counted runs:** every depth is timed against par and every step is
  counted; the tally breaks down time, steps, gems, map drawn and bonuses.

Controls: WASD / arrows to walk, Shift to sprint, Space for the compass
pulse, C or click for chalk, P pause, M mute, R restart the depth. Touch
drag works as a stick.

## Layout

- `game/` — the static game (no build step, no network): `index.html`,
  `style.css`, and `src/` modules with one job each — `maze.js` grows and
  furnishes depths, `state.js` holds the run, `render.js` draws stone and
  lantern light, `minimap.js` draws the filling parchment map, `screens.js`
  the title/tally/endings, `audio.js` synthesises every sound in WebAudio,
  `input.js` reads keys/mouse/touch, `main.js` runs the loop and the wardens.
- `screenshots/` — real renders of the game in a browser.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.

Run it locally with any static server over `game/`, or hand it in with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.
