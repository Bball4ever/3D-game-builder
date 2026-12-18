# Doughm

A bakery themed, single player, Doom style shooter that runs in the browser. Built with Babylon.js and Vite, deployed to GitHub Pages.

## Core loop
Each level is a kitchen with a secret recipe hidden somewhere. Fight and jump your way to it, grab it, and escape. Enemies drop coins. When you die, you keep your coins, spend them in the shop on guns and upgrades, and respawn at your last checkpoint.

## Difficulty goal
A first time player should have to die and shop at least 2 or 3 times before beating level 3.
- Level 1 is beatable with just the pistol if you play well.
- Level 2 needs at least one upgrade.
- Level 3 needs several upgrades.

Every phase that adds or changes content ends by retuning the numbers in src/config.js to hit this goal.

## Decisions already made
- Single player only. No multiplayer.
- You start with a pistol. Guns you buy become starting picks.
- You keep all coins you've picked up when you die. Coins still on the ground are lost.
- The shop only opens after you die.
- Standing on obstacles to get away from Moldy Dough is allowed.
- When you die, enemies you killed since your last checkpoint come back. Enemies you killed before reaching that checkpoint stay dead.
- Theme: bakery. All names can change.

## Rules for building
- Only build the current phase. Don't add features from later phases.
- Every phase has to be playable and deployed before the next one starts.
- Use simple shapes, colors and simple generated textures for art until Phase 7.
- All controls live in one place in the code, and every new action gets added to the Settings menu.
- All game numbers (health, damage, speeds, prices, timers) live in src/config.js.
- Levels are text grid map files so Zane can design and edit levels himself.
- Every new map symbol goes in the legend at the top of each map file and in the level checker.
- Nothing from the real Doom: no art, sounds, names, maps or logos.

## Controls
WASD to move, mouse to look, Space to jump, left click to shoot. Phase 3 adds switching guns with the number keys or mouse wheel. Everything can be rebound in the Settings menu, which also has mouse sensitivity and Reset to defaults. Settings are saved in the browser.

## Enemies
- Moldy Dough (melee): chases you and hits you up close. Sometimes drops a donut that heals.
- Crumb Spitter (ranged): keeps its distance and spits slow crumbs you can dodge. Rare, at most a quarter of a level's enemies and no more than 3 per level.
- Phase 5 adds four more types.

## Done so far
- Phase 1, Combat: pistol, Moldy Dough, Crumb Spitter, coins saved in the browser, donut drops, death screen.
- Phase 1.5, Polish: hit marker (red on a kill), damage direction markers, Crumb Spitter limits.
- Phase 2, Levels: 3 levels built from text grid maps, npm run check-levels, flow field pathfinding, enemies that stay put until they notice you, find the recipe and escape, checkpoints, Level Complete and You Win screens, saved level progress, Restart from level 1.

## Phase 3: Shop and upgrades (current phase)

Quick fixes:
- Fewer donuts. Moldy Dough drop one about 1 in 12 times, and each level has at most 1 placed donut.
- More enemies. Add about 50% more enemies to each of the current level maps.
- Reset Progress button in the Settings menu. It asks "Are you sure?" and then wipes coins, upgrades, unlocked guns and level progress. Control settings are kept.

Shop:
- The death screen gets a Shop button next to Try Again.
- The shop has three tabs: Guns, Upgrades and Armor.
- Each upgrade level costs more than the last. All prices live in the config.
- Everything you buy is saved in the browser and kept until Reset Progress.

Guns (names are placeholders):
- Pistol: the starter. Unlimited ammo.
- Sprinkle Shotgun: wide spread, strong up close, slow to fire.
- Whisk Blaster: fires fast, low damage per shot.
- Baguette Launcher: slow explosive shot with splash damage. The splash can hurt you too.
- Every gun except the pistol uses ammo. You start each life with full ammo, and ammo pickups are placed in levels with a new map symbol.

Loadout:
- When you press Try Again, you pick one gun you own to bring along with the pistol.
- Switch guns with the number keys or the mouse wheel. Both can be rebound in Settings.

Upgrades:
- Each gun: damage, fire rate and ammo capacity, 3 levels each.
- Your character: max health and move speed, 3 levels each.

Armor:
- Armor levels decide how much armor you start each life with: 25, 50, 75 or 100.
- Armor takes two thirds of incoming damage until it runs out.
- The HUD shows an armor bar next to health.

Finish by retuning to hit the difficulty goal.

## Phase 4: Real kitchens
Rebuild all 3 levels so they look and play like real kitchens.

Look:
- Checkered tile floors, cabinets along the walls, kitchen lighting, and a ceiling high enough for toaster jumps.
- Counters, kitchen islands, stoves, sinks, fridges and shelves. Still simple shapes, but it should obviously be a kitchen.

Getting around:
- Counters connect into routes. Some areas can only be reached by jumping across counters.
- Toaster pads launch you high into the air to reach tall spots like fridge tops and upper shelves. You can steer while in the air.
- Some routes are faster but more dangerous because they go over hazards.
- The level checker understands jumps and toaster pads when it checks that the recipe and exit can be reached.

Hazards (things that hurt you but aren't enemies):
- Stove burners that flare up on a timer. Watch the pattern and time your move.
- Spinning mixer blades that hurt you and knock you back.
- Grease spills that make you slide.
- Exploding pressure cookers. Shoot one and it blows up, hurting everything nearby, enemies and you.
- Hazards hurt enemies too, so you can lure enemies into them.

Bonus coins for fast runs:
- Each level map has a par time line. Beat the level under par for bonus coins.
- The Level Complete screen shows your time, the par time and any bonus.

Remake levels 1 to 3 with all of this and more enemies than now, then retune to hit the difficulty goal.

## Phase 5: New enemies
- Yeast Bomb: swells up as it chases you, then pops. The pop hurts nearby enemies too.
- Stale Baguette: a slow tank with lots of health and a big hit that knocks you back.
- Sprinkle Swarm: small, fast, weak enemies that come in groups.
- Cream Puff: a flying enemy that floats over counters and dive bombs you, so counters aren't always safe.

Add each one to the levels and the map legend, then retune to hit the difficulty goal.

## Phase 6: Boss
- A boss fight at the end of level 3, The Burnt Loaf (name can change). It guards the level 3 recipe, so you have to beat it before you can escape.
- A big health bar at the top of the screen during the fight.
- At least three attacks, like throwing rolling pins, slamming the ground to send out a shockwave you have to jump over, and calling in Moldy Dough.
- It gets faster and meaner at half health.
- Beating it is required for the You Win screen.

## Phase 7: Extras
- Bombs with their own key.
- Secret rooms with bonus coins.
- Dash move: a quick burst of speed on a key, with a cooldown.
- More guns, more enemy types, more levels.
- Real 3D models in the bakery theme, using free models from Kenney.nl or Quaternius.
