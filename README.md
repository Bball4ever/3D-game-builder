# 3D-game-builder

Starting point for a first-person multiplayer shooter, built with [Babylon.js](https://www.babylonjs.com/) and [Vite](https://vite.dev/).

**Play:** https://bball4ever.github.io/3D-game-builder/

## Controls
- Click to play (locks the mouse), Esc to release it
- WASD to move, Space to jump, mouse to look
- Rebind keys and change mouse sensitivity under **Settings** on the start screen. Settings are saved in the browser.

## Develop
```bash
npm install
npm run dev
```

`npm run build` outputs to `dist/`. Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Code layout
| File | What it does |
| --- | --- |
| `src/input/actions.js` | **All player controls are defined here.** Add an entry (e.g. `shoot`) and it appears in the settings menu. |
| `src/input/settings.js` | Key bindings and sensitivity, saved to `localStorage`. Rebinding to a used key swaps the two. |
| `src/input/input.js` | Keyboard/mouse state. Gameplay asks `input.isDown('jump')` / `input.pressed('jump')`, never raw keys. |
| `src/player/playerController.js` | First-person movement: fixed 60 Hz step, velocity, gravity, ground check, jump. Tuning values in `MOVE`. |
| `src/physics/collision.js` | Box (AABB) collision between the player and the level. No Babylon dependency. |
| `src/world.js` | The test level and its colliders. |
| `src/ui/menu.js` | Start screen and settings menu. |
