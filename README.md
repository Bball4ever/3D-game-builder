# Doughm

A bakery-themed, single-player, Doom-style shooter for the browser, built with [Babylon.js](https://www.babylonjs.com/) and [Vite](https://vite.dev/). See [PLAN.md](PLAN.md) for the roadmap. **Current phase: 2 (Levels).**

Each level hides a secret recipe. Grab it (every enemy wakes up), then escape out the exit where you started.

**Play:** https://bball4ever.github.io/3D-game-builder/

## Controls
- Click to play (locks the mouse), Esc to pause
- WASD to move, Space to jump, mouse to look, left click to shoot
- Rebind keys and change mouse sensitivity under **Settings** on the start screen. Settings and coins are saved in the browser.

## Making levels
Levels are text maps in `src/levels/` (`level1.txt`, `level2.txt`, `level3.txt`). Each character is a 2 m × 2 m cell, and every file starts with a legend:

| Symbol | Meaning | Symbol | Meaning |
| --- | --- | --- | --- |
| `#` | wall | `.` | floor |
| `P` | player start | `E` | exit door (in a wall, next to `P`) |
| `R` | secret recipe | `C` | checkpoint |
| `m` | Moldy Dough | `s` | Crumb Spitter |
| `d` | donut | `=` | counter (1 m, jump onto it) |
| `f` | flour sacks (0.7 m) | `O` | oven (2 m, just jumpable) |
| `H` | shelf (2.8 m, too tall) | space | outside the level |

Run `npm run check-levels` after editing. It reports problems with line and column: unknown symbols, holes in the outer wall, a recipe or exit you can't walk to, and too many Crumb Spitters. To add a level, copy a map file and add it to `src/levels/index.js`.

## Develop
```bash
npm install
npm run dev
```

`npm run build` outputs to `dist/`. Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Code layout
| File | What it does |
| --- | --- |
| `src/config.js` | **All game numbers**: movement, health, damage, enemy stats, level sizes, HUD timings, drops. |
| `src/input/actions.js` | **All player controls.** Add an entry and it appears in the Settings menu. |
| `src/input/settings.js` | Key bindings and sensitivity, saved to `localStorage`. Rebinding to a used key swaps the two. |
| `src/input/input.js` | Keyboard/mouse state. Gameplay asks `input.isDown('jump')` / `input.pressed('shoot')`, never raw keys. |
| `src/game/game.js` | The game: level loading, fixed-step loop, recipe, checkpoints, exit, death and respawn. |
| `src/game/pathfinding.js` | Flow field so enemies follow you around walls and through doorways. |
| `src/game/progress.js` | Saves which level you're on. |
| `src/game/weapon.js` | Pistol view model, fire timing, muzzle flash. |
| `src/game/enemies.js` | Moldy Dough and Crumb Spitter: looks, waking up, chasing. |
| `src/game/projectiles.js` | Crumbs spat by Crumb Spitters. |
| `src/game/pickups.js` | Coins and healing donuts. |
| `src/game/wallet.js` | Coin total, saved to `localStorage`. |
| `src/player/playerController.js` | First-person movement: velocity, gravity, ground check, jump. |
| `src/physics/collision.js` | Box collision and ray tests. No Babylon dependency. |
| `src/levels/` | Level maps, the map parser and checker, and the level builder. |
| `src/ui/menu.js`, `src/ui/hud.js` | Start/pause, death, level complete, win and settings screens; the HUD with goal, hit marker and damage direction. |
