# Doughm

A bakery themed, single player, Doom style shooter that runs in the browser. Built with Babylon.js and Vite, deployed to GitHub Pages.

## Core loop
Each level has a secret recipe hidden somewhere. Fight your way to it, grab it, and escape. Enemies drop coins. When you die, you keep all the coins you picked up, visit the shop to upgrade (Phase 3), and respawn at your last checkpoint.

## Decisions already made
- Single player only. No multiplayer.
- You start with a pistol. More starting guns unlock later through the shop.
- You keep all coins you've picked up when you die. Coins still on the ground are lost.
- The shop only opens after you die.
- Theme: bakery. Names can change.
- The wave arena gets removed in Phase 2. The game is levels only.

## Rules for building
- Only build the current phase. Don't add features from later phases.
- Every phase has to be playable and deployed before the next one starts.
- Use simple shapes and colors for art until Phase 4.
- All controls live in one place in the code, and every new action gets added to the Settings menu.
- All game numbers (health, damage, speeds, prices) live in src/config.js.
- Levels are text grid map files so Zane can design and edit levels himself.
- Nothing from the real Doom: no art, sounds, names, maps or logos.

## Controls
WASD to move, mouse to look, Space to jump, left click to shoot. Everything can be rebound in the Settings menu, which also has mouse sensitivity and Reset to defaults. Settings are saved in the browser.

## Enemies
- Moldy Dough (melee): chases you and hits you up close. About 1 in 5 drop a donut that heals 25 health.
- Crumb Spitter (ranged): keeps its distance and spits slow crumbs you can dodge. Should be rare.

## Phase 1: Combat (done)
- Pistol: instant hit shots, unlimited ammo, crosshair, muzzle flash.
- Moldy Dough and Crumb Spitter enemies.
- Coins drop from enemies and are saved in the browser.
- Donut drops that heal.
- Death screen with a Try Again button.
- Wave arena with a 15 enemy cap (removed in Phase 2).

## Phase 1.5: Polish (done)
- Hit marker: the crosshair shows a small X on a hit, red on a kill.
- Damage direction: a red marker at the edge of the screen points toward where a hit came from.
- Fewer Crumb Spitters.

## Phase 2: Levels (current phase)
Goal:
- Each level has a secret recipe hidden somewhere. Grab it, then escape out the exit where you started.
- Grabbing the recipe wakes up every enemy still in the level, so the trip back is harder than the trip in.

Levels:
- 3 short levels that get harder. Level 1 is mostly Moldy Dough.
- Each level is a text grid map in its own file, with simple symbols for walls, floor, player start, exit, recipe, checkpoints, enemies, donuts and obstacles. Each map file starts with a short legend.
- Rooms and hallways with walls, plus bakery obstacles like counters, flour sacks and shelves. Some are low enough to jump onto.
- Crumb Spitters are rare and placed to guard spots, not everywhere.
- Remove the wave arena completely.

Enemies:
- Enemies stay put until they see you, you get close, or you shoot them. Then they chase you.
- Pathfinding so enemies can follow you around walls and through doorways.

Checkpoints:
- Walking through a checkpoint saves it. Grabbing the recipe also counts as a checkpoint.
- When you die, Try Again respawns you at your last checkpoint. Enemies you already killed stay dead. Enemies still alive go back to their starting spots. Coins left on the ground are lost.

Screens:
- The HUD shows the current goal: "Find the recipe" and then "Escape!"
- Escaping shows a Level Complete screen with the coins you got, then goes to the next level. Beating level 3 shows a You Win screen.
- The game saves which level you're on, so reloading doesn't send you back to level 1.

## Phase 3: Shop
Opens after you die, then you respawn at your last checkpoint.
- Buy new guns, with an ammo system once there's more than the pistol.
- Upgrade guns (damage, fire rate, ammo).
- Upgrade your character (max health, speed).
- Armor that takes damage before your health does.
- Unlock new starting guns to choose from.
- Still to decide before Phase 3: the gun list, prices and how armor works.

## Phase 4: Extras
- Bombs with their own key.
- Yeast Bomb enemy: swells up as it chases you, then pops.
- Secret rooms with bonus coins.
- Dash move: a quick burst of speed on a key, with a cooldown.
- More guns, more enemy types, more levels.
- Real 3D models in the bakery theme, using free models from Kenney.nl or Quaternius.
