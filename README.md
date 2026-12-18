# Doughm

A bakery-themed, single-player, Doom-style shooter for the browser, built with [Babylon.js](https://www.babylonjs.com/) and [Vite](https://vite.dev/). See [PLAN.md](PLAN.md) for the roadmap. **Current phase: 1 (Combat).**

**Play:** https://bball4ever.github.io/3D-game-builder/

## Controls
- Click to play (locks the mouse), Esc to pause
- WASD to move, Space to jump, mouse to look, left click to shoot
- Rebind keys and change mouse sensitivity under **Settings** on the start screen. Settings and coins are saved in the browser.

## Develop
```bash
npm install
npm run dev
```

`npm run build` outputs to `dist/`. Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Code layout
| File | What it does |
| --- | --- |
| `src/config.js` | **All game numbers**: movement, health, damage, enemy stats, waves, drops. |
| `src/input/actions.js` | **All player controls.** Add an entry and it appears in the Settings menu. |
| `src/input/settings.js` | Key bindings and sensitivity, saved to `localStorage`. Rebinding to a used key swaps the two. |
| `src/input/input.js` | Keyboard/mouse state. Gameplay asks `input.isDown('jump')` / `input.pressed('shoot')`, never raw keys. |
| `src/game/game.js` | The arena game: fixed-step loop, health, death and restart. |
| `src/game/weapon.js` | Pistol view model, fire timing, muzzle flash. |
| `src/game/enemies.js` | Moldy Dough and Crumb Spitter: looks and behavior. |
| `src/game/projectiles.js` | Crumbs spat by Crumb Spitters. |
| `src/game/pickups.js` | Coins and healing donuts. |
| `src/game/waves.js` | Wave sizes, spawning and the alive-enemy cap. |
| `src/game/wallet.js` | Coin total, saved to `localStorage`. |
| `src/player/playerController.js` | First-person movement: velocity, gravity, ground check, jump. |
| `src/physics/collision.js` | Box collision and ray tests. No Babylon dependency. |
| `src/world.js` | The arena and its colliders and spawn points. |
| `src/ui/menu.js`, `src/ui/hud.js` | Start/pause, death and settings screens; the HUD. |
