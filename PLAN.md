# Doughm

A bakery themed, single player, Doom style shooter that runs in the browser. Built with Babylon.js and Vite, deployed to GitHub Pages.

## Core loop
Fight through levels and collect coins from enemies. When you die, you keep all your coins and go to the shop to upgrade, then try again from your last checkpoint.

## Decisions already made
- Single player only. No multiplayer.
- You start with a pistol. More starting guns unlock later through the shop.
- You keep all your coins when you die.
- The shop only opens after you die.
- Theme: bakery. Enemy and weapon names below are placeholders and can change.

## Rules for building
- Only build the current phase. Don't add features from later phases.
- Every phase has to be playable and deployed before the next one starts.
- Use simple shapes and colors for art until Phase 4.
- All controls live in one place in the code, and every new action gets added to the Settings menu.
- Put game numbers (health, damage, speeds, prices) in one config file so they're easy to tweak.
- Nothing from the real Doom: no art, sounds, names, maps or logos.

## Phase 1: Combat (current phase)
One arena (the current one), one gun, two enemy types.
- Pistol: instant hit shots, unlimited ammo, a crosshair, and a small flash when you fire.
- Shoot is the left mouse button by default, and Shoot gets added to the Settings menu so it can be bound to any key.
- The player has 100 health, shown on screen.
- Moldy Dough (melee enemy): chases you and hits you when it gets close.
- Crumb Spitter (ranged enemy): keeps its distance and spits slow crumbs you can see and dodge.
- Enemies come in waves that get bigger each wave.
- Enemies drop coins. Walk over them to pick them up. The coin count is shown on screen.
- Coins are saved in the browser so they stay after a reload.
- When you die: a "You died" screen with your coins and a Try Again button that restarts the arena.

## Phase 2: Levels
- Real levels made of rooms and hallways instead of one arena, starting with 2 or 3 levels.
- Checkpoints. Dying sends you back to your last one.
- An exit at the end of each level that takes you to the next one.
- Enemies placed in rooms instead of coming in waves.

## Phase 3: Shop
Opens after you die, then you respawn at your last checkpoint.
- Buy new guns, with an ammo system once there's more than the pistol.
- Upgrade guns (damage, fire rate, ammo).
- Upgrade your character (max health, speed).
- Armor that takes damage before your health does.
- Unlock new starting guns to choose from.

## Phase 4: Extras
- Bombs with their own key.
- More guns, more enemy types, more levels.
- Real 3D models in the bakery theme, using free models from Kenney.nl or Quaternius.
