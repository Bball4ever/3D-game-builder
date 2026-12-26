# Doughm

A bakery themed, single player, Doom style shooter that runs in the browser. Built with Babylon.js and Vite, deployed to GitHub Pages.

## Core loop
Each level is part of a kitchen with a secret recipe hidden somewhere. Fight and jump your way to it, grab it, and escape. Enemies drop coins. Spend coins in the shop after you die or after you beat a level. When you die, you respawn at your last checkpoint.

## Difficulty goal
A first time player should have to die and shop at least 2 or 3 times before beating level 3.
- Level 1 is beatable with just the pistol if you play well.
- Level 2 needs at least one upgrade.
- Level 3 needs several upgrades.

Every step that adds or changes content ends by retuning the numbers in src/config.js to hit this goal.

## Decisions already made
- Single player only. No multiplayer.
- You carry any 2 guns you own (only the pistol if that's all you own), picked at each level start and kept through deaths. You always have a rolling pin smack.
- You keep all coins you've picked up when you die. Coins still on the ground are lost.
- When you die, enemies you killed since your last checkpoint come back. Enemies killed before reaching it stay dead. The recipe counts as a checkpoint.
- The shop opens after you die and on the Level Complete screen.
- Standing on obstacles to get away from Moldy Dough is allowed.
- Enemies use ramps, stairs, ladders and toaster pads (which ones per type in the config). They climb at half your speed, can't attack on a ladder, and ride a pad one at a time. They only climb or ride when it's quicker or the only way. With no way up to you at all, they wait spread out nearby where they can see you, and Crumb Spitters back up and keep shooting.
- No per-level limits on any enemy type. The only limits are 1 boss and 1 donut per level. The Level Builder shows a yellow warning (never a block) when a level has more than 100 enemies, since that many might run slow on a Chromebook.
- Theme: bakery. All names can change.

## Rules for building
- Only build the current step. Don't add features from later steps.
- Every step has to be playable and deployed before the next one starts.
- Use simple shapes, colors and simple generated textures for art until real 3D models are added.
- All controls live in one place in the code, and every new action gets added to the Settings menu.
- All game numbers (health, damage, speeds, prices, timers, effect limits) live in src/config.js.
- Levels are text grid map files so Zane can design and edit levels himself.
- Every new map symbol goes in the legend at the top of each map file and in the level checker.
- Keep it smooth on a Chromebook: reuse objects from pools and cap how many effects are on screen.
- Nothing from the real Doom: no art, sounds, names, maps or logos.
- Once the Level Builder Help exists (Step 18), every step that adds a map piece also adds it to the Help pages, and to Templates where it fits.
- PLAN.md is the source of truth. When a step from the audit is done, mark its FIX and ADD numbers done in AUDIT.md in the same PR.
- If a step's plan gets too big for one PR, split it in two.

## Controls
WASD to move, mouse to look, Space to jump, left click to shoot, 1 for the pistol, 2 for your second gun, mouse wheel to switch guns, Left Shift to scope (hold or toggle, set in Settings), R to reload, Tab to dash, G to throw a bomb (hold to throw farther). Everything can be rebound in the Settings menu, which also has mouse sensitivity and Reset to defaults. Settings are saved in the browser.

## Enemies
- Moldy Dough (melee): chases you and hits you up close. Sometimes drops a donut that heals.
- Crumb Spitter (ranged): keeps its distance and spits slow crumbs you can dodge.
- Yeast Bomb: chases you, swells up and pops, hurting you and nearby enemies. Shoot it and it pops early.
- Stale Loaf: slow tank with lots of health. Rears back, then slams you away.
- Sprinkle Swarm: groups of 5 small sprinkles, a little slower than you. One shot each.
- Cream Puff: flies over counters, hovers above you and dives.
- Pretzel Roller: coils up while an orange stripe shows its lane, then rolls down it. Dizzy after.
- Waffle Guard: its waffle shield blocks most front shots. Lifts it to swing, which opens its front.
- Sourdough Starter: a jar that never moves. Its lid rattles, then a Moldy Dough comes out (3 at once, 8 in all; they drop nothing).
- Popcorn Kernel: puffs up close, then pops into a ring of hot kernels. Shot first, it just bursts.
- Cinnamon Swirl: keeps its distance. An icing arc shows, then it whips a sticky ribbon that slows you.
- Ice Cream Scoop (World 2): a pink ring shows where you stand, then it lobs a scoop that leaves a slippery puddle.
- Jelly Donut Bouncer: a red ring shows where it'll land, then it lands in a shockwave that knocks you back.
- Fortune Cookie: cracks at half health and splits into 3 quick shards; its coins drop with the last one.

## Done so far
- Phase 1, Combat: pistol, Moldy Dough, Crumb Spitter, coins saved in the browser, donut drops, death screen.
- Phase 1.5, Polish: hit marker (red on a kill), damage direction markers, Crumb Spitter limits.
- Phase 2, Levels: 3 levels from text grid maps, npm run check-levels, flow field pathfinding, enemies that wait until they notice you, find the recipe and escape, checkpoints, Level Complete and You Win screens, saved level progress, Restart from level 1.
- Phase 3, Shop: shop on the death screen with Guns, Upgrades and Armor tabs, Sprinkle Shotgun, Whisk Blaster, Baguette Launcher, ammo and ammo pickups, gun pick before each life, armor, Reset Progress, fewer donuts, more enemies, the new death rule.
- Step 1, Shop between levels: Shop button on the Level Complete screen, gun pick before the next level, Next/Previous gun toggle with two guns.
- Step 2, Gun effects: real flying shots (dough pellets, sprinkles, cream streaks), splats on walls, floors and enemies, kill splats for every gun, shotgun sprinkle bursts, flour and crumb baguette blasts, all pooled Babylon instances with caps in the config.
- Step 3, Heights and climbing: a heights grid in map files (meters per digit in the config), raised floors, ladders (L), cutting board ramps (/), cookbook stairs (B), toaster pads (T), enemies with gravity that use ramps and stairs, a checker that understands heights, automatic wall height per level, and raised areas in all 3 levels.
- Step 4, Real kitchen: one giant kitchen where you're tiny (2 m per height digit, 6 m counters, 9 m toaster launches), tile floors, cabinet walls, a ceiling with lights, counters, islands, stoves, sinks, fridges and shelves from a new looks grid, kitchen clutter, 3 new 40×30 levels (floor, counters, top shelves) with 30% more enemies, and a level check for trap spots. Then real slopes: ramps and stairs are runs of cells with a max slope in the config (30° ramps, 40° stairs, 0.25 m cookbook steps), steeper slopes slide you and enemies back down, and ladders climb on their own until you jump off the way you're looking.
- Step 5, Kitchen hazards: stove burners that flare in a wave, hot ovens under the stoves, walk-in fridges that slow you (and enemies), mixer blades with knockback, grease spills, pressure cookers that blow up and chain, hazards that hurt enemies too, and a par time per map with bonus coins (10/15/20) on the Level Complete screen and a HUD timer that only runs while playing.
- Step 6, New enemies: Yeast Bombs that swell and pop (and pop early when shot), Stale Loaves that slam you back, Sprinkle Swarms of 5, flying Cream Puffs that dive from above, new map letters (y, l, z, u) with level limits, all 3 levels restocked, and a retune checked with a bot that misses about half its shots.
- Step 7, Boss: The Burnt Loaf guards the level 3 recipe on a new wide top-shelf arena. It throws rolling pins, slams out shockwaves you jump over, and calls in Moldy Dough, and gets faster with combos at half health. It has a big health bar, can't be hurt before the fight starts, keeps throwing pins if you snipe from off its platform, and goes back to full health if you die. Also a glass dome over the recipe, a checkpoint at the arena ladder, a G map symbol with checker rules, and par 240 s for level 3.
- Step 8, Level builder: Settings → Level Builder. It has a top-down grid editor for pieces, heights and looks, with undo and live level checks outlined on the grid. Test Play uses your shop gear, and custom levels give no coins or progress. Levels are saved in the browser by hidden id, with copy/paste map text and download/load as safe-named .txt files. Zane's Levels come from src/levels/custom/ and are checked by check-levels.
- Step 8b, Publish levels: Settings has a hidden Publisher Key field with Forget Key. With a key saved, the builder can publish a checked level to src/levels/custom/ on GitHub (replace or rename on a name clash) and unpublish Zane's Levels with an "Are you sure?". The deploy runs check-levels first, and broken custom files show as broken instead of crashing.
- Step 8 follow-up: no per-level enemy limits (only 1 boss and 1 donut, with a yellow builder warning over 100 enemies), a Delete tool that clears cells to plain floor, and a live 3D view in the Level Builder (spin, zoom, hover highlight, Hide 3D) that's freed when you leave the editor.
- Step 8c, Doors: a D map symbol for doors that slide up like cabinet doors when you come close and close 3 s after you leave (never on someone in the doorway), block shots, sight and movement while shut, can't be opened by enemies, are understood by pathfinding and the checker, sit on the walk-in fridges in all 3 levels, and can have their own timing in custom levels.
- Step 9, More guns: the Frosting Thrower (45, short-range spray that halves enemy speed for 2 s), the Piping Bag Sniper (50, slow and strong at long range) and the Cookie Cutter Launcher (70, star discs that bounce up to 3 times and never hurt you), each with its own model, shots, splats and kill splats, shop upgrades, a scope on every gun (Left Shift, rebindable, hold or toggle; the sniper zooms 4× with a round scope), and a retune checked with time-to-kill tests and the fight bot.
- Step 10, More worlds: levels grouped into worlds with a Worlds screen (play any unlocked world from where you left off), World Cleared screens, saved progress per world (old saves move over), and World 2, The Walk-in Freezer: a freezer look (also in the builder's Theme menu), ice, frost vents and falling icicles, one slow rule where the strongest slow wins, levels 4-6 with par bonuses 15/20/25, and a new boss, The Frozen Fruitcake (K), with fruit lobs that show where they'll land, frost slams with a warning ring and slowing patches, and Sprinkle Swarms. The boss code is now a shared core plus one file per boss.
- Step 11, Reloading: every gun has a magazine and spare ammo with a reload time (the pistol's spare ammo is unlimited). R reloads (rebindable); an empty magazine, or Shoot on one, reloads on its own; switching guns cancels it. The HUD shows magazine / spare ammo and a reload circle around the crosshair. The shop adds Reload Speed per gun, and Ammo capacity now grows the magazine too (pistol included). Guns were retuned so each clears a charging horde in about the same time as before.
- Step 12, Enemies climb too: every walking enemy now climbs ladders (1.5 m/s, no attacking on one; a blast or mixer knocks it off) and rides toaster pads (one at a time per pad). Pathfinding times every move, so they take stairs when that's quicker. The checker counts enemy reach with climbing.
- Step 12 fix: enemies below you no longer sit at the foot of your counter. They take the way up wherever it is, keep to the cell they picked so they can't get stuck between two, and with no way up they wait spread out where they can see you (Crumb Spitters back up so the ledge doesn't block their crumbs). Level 5 lost 2 Moldy Doughs near the exit, since every enemy now reaches the escape run.
- Step 13: Dash (Tab, rebindable): a 5 m burst the way you move, every 2 s, once per jump in the air. The HUD shows when it's ready, and the shop sells a 3-level Dash cooldown upgrade (down to 1.1 s).
- Step 14: Cherry Bombs (G, rebindable; hold to throw farther): a 120-damage blast 3 s after the throw that also sets off cookers and Yeast Bombs. Carry 3, start each world with 1, keep them through the world. `*` map pickups grow back after 45 s (never on a boss platform; the checker refuses that), and the shop sells them for 10 coins.
- Step 15: Locked doors and keys: cookie-cutter keys `j` `n` `q` (red heart, blue star, yellow gingerbread man) open every locked door `J` `N` `Q` of their color; keys held at your last checkpoint survive a death; a Keys box on the HUD; the checker works out reach one key at a time and checks for traps at each key stage; a locked side room in Levels 2, 4 and 5.
- Step 16: Secret rooms: secret walls `1`-`9` that open by walking into them, shooting them, a Cherry Bomb or a bottle-cap switch (picked per wall with a `secret` line, or the builder's Secrets panel), with a shade-and-crack hint; they sink and stay open for the level; a Secret Stash `$` with supplies every life plus a coin pile and a free-upgrade gift once ever (main levels only); "Secrets: x of y" on the Complete screens; checker rules for secrets; one hidden room in each of Levels 1-6 and a second in Levels 3 and 6.
- Step 16 fix: secret walls now look exactly like the wall around them; every one opens by walking into it, two shots (the first shows a crack) or a Cherry Bomb, and a switch is an optional extra; `secret` lines are only for switches.
- Step 16b: Center hits: direct hits do 125% in the inner quarter of an enemy or boss (gold hit marker), down to 75% at the edge; explosions are unchanged.
- Step 16b fix: the center is now the inner third (easier to hit), and damage drops further, to 60% at the edge.
- Step 16b fix 2: the crosshair (and the sniper scope) turns gold while you're aimed at an enemy's or boss's center, within the gun's range and not through walls.
- Step 16b2: Moving accuracy: every gun has a spread that grows when you move, jump, climb, dash or fire fast and settles when you stop (each gun with its own numbers), a crosshair that opens to show it, an Accuracy upgrade for each gun, and a fight bot that waits for the spread to settle.
- Step 16c: Stats: a Show stats toggle for health bars (name, health numbers and attack) and damage numbers (gold center, red kill, orange hazards), and a Stats page on the main menu with every gun, armor, bombs, you, and every enemy and boss.
- Step 16d (1 of 3): floating shelves: `layer:` blocks in maps, shelves you can walk under and stand on (floor, enemies, pickups, clutter, checkpoints, ladders and toaster pads), enemies path over and under them, checker rules for headroom, walls count shelves, and a shelf with a Cherry Bomb on Level 2 reached by a toaster pad.
- Step 16d (2 of 3): walls, doors, secrets (with switches on shelves), the exit, ramps and stairs, hazards and looks on floating shelves; stoves on shelves get burners but no ovens; a shelf with a door and a secret stash on Level 3, up stairs.
- Step 16d (3 of 3): the Level Builder edits shelves: a Floor / Shelf 1-3 layer bar (add, remove), the floor faded under the shelf you edit, Delete and right click take shelf cells away, corner marks and a hover list of what's stacked, switches and problems on shelves, a 3-shelf limit, and the 3D view shows things at shelf height and hides shelves above the one you edit.
- Step 13 follow-up: Dash goes where you look, up and down too. Looking up lifts you up to 1.5 m (a double jump in the air, over mixers), looking down on the ground stays flat, one air dash per jump. The level checker and trap check know how high and far a dash takes you, and walls are tall enough that a dash at the top of a toaster launch can't clear them.
- Step 16d follow-up: layers with no board ('layer: things'): more things in the same cells (like ammo under an icicle), sitting on whatever is under them; checker rules for floating things and things that can't share a spot; shelves and layers share the limit of 3; the Level Builder adds Add layer, Shelf / Layer names, Move up and Move down.
- Step 17: Zane's Levels give coins like a main level (enemy and boss drops, kept when you die, and the par bonus); levels you build yourself and Test Play still give none, so they can't be farmed (`customCoins` in the config).
- Step 18: the Level Builder has a Help button with 21 short how-to pages (numbers from the config), and a Templates tab with 8 ready-made pieces (fridge room, freezer room, recipe room with toaster walls, staircase with a landing, locked door and key, secret room, floating shelf, boss arena): a see-through ghost, R to turn, click to stamp, one Undo for the whole stamp.
- Step 19 (1 of 2): four new enemies, each with a warning before it attacks: the Pretzel Roller `t` (coils with a lane stripe, rolls, dizzy after), the Waffle Guard `w` (front shield, lifts it to swing), the Sourdough Starter `k` (a jar that makes Moldy Dough, 3 at once and 8 in all, which drop nothing) and the Popcorn Kernel `o` (puffs, then pops into hot kernels; shot first it just bursts); placed in all 6 main levels in place of some Moldy Doughs, with a Help page for enemies.
- Step 19 (2 of 2): the Cinnamon Swirl `r`, Ice Cream Scoop `p`, Jelly Donut Bouncer `v` and Fortune Cookie `x`, each with a warning first; Part 1's Waffle Guard and Sourdough Starter moved to `W` and `S`; placed in all 6 main levels with par +5 s per new enemy; and the fight bot (`npm run fight-bot`) to check how hard levels are.
- Step 20 (1 of 2): the Toaster Zapper (55: a zap that jumps on to 2 more enemies close by), the Chili Pepper Popper (50: peppers that burn for 3 s, reset and never stack, and spread to at most 2 neighbors) and the Croissant Boomerang (60: thrown out and back through every enemy, never runs out, can't be lost), each with its own model, shots, splats, kill splats and shop upgrades. Part 2 (the Gumdrop Mine Layer, the Marshmallow Mortar and the retune) is next. For the retune, check the Croissant hardest, in crowds, in hallways and on both bosses.
- Step 20 (2a): the Gumdrop Mine Layer (65: sticky mines that pop when an enemy comes close, never stack and never hurt you) and the Marshmallow Mortar (75: look higher to lob farther over cover, with a landing ring); blasts from either only hurt a boss that can see you. Part 2b (the gun bench and the retune) is next.
- Step 21-1 (done before Step 20 part 2b's retune, as asked): a Main Menu button on the pause menu, Shop, Settings, Stats, World Select and the Level Builder, plus a Main Menu key (M, rebindable). Leaving a level in the middle asks first and starts it over, like picking it again in World Select. The Level Builder and the Publisher Key box moved from Settings to the Main Menu side, keeping saved levels and the key.
- Step 20 (2b): the gun bench (`npm run gun-bench`: all 12 guns, 9 setups, unupgraded and fully upgraded, with `goals.js` to check the retune goals) and the retune, which meets every goal: the Croissant (22 a hit, slower catch, +5% throw speed a level) is no better than 3rd in crowds and the long fight and below the median gun on bosses; the Sniper, Cookie Cutter and Mortar win their own setups but not close fights; the Chili is stronger and the Whisk and Shotgun a little weaker. Part 3 (pick any 2 guns) is next.
- Step 20 part 3: pick any 2 guns at each level start (kept through deaths), the rolling pin smack (always ready, with its own upgrade) and the new ammo rules; then the retune: the gun bench and fight bot carry 2 guns and smack like a person, and with no number changes every goal is met (each gun with the pistol still meets part 2's goals, no pair is fastest in more than 2 of 6 setups, smack only is never best, and Levels 1 to 6 stay within 30% of before).
- Step 20-1: ladder controls: grab a ladder only from the floor at its foot, forward climbs up and back climbs down (slows slow it), no key holds you still, side keys do nothing, step off the top the way you face, back at the foot walks off, and a jump or dash lets go (pointing at the ladder you just drop; a dash always uses your air dash). Guns and the smack work on a ladder; melee enemies and shockwaves still reach you low on one, and enemies and bosses see your eyes peeking over an edge. The level checker counts jumping off a ladder across a gap (up to 1.43 m over its top), and the bots hold forward while climbing.
- Step 22 part 1: a Graphics setting (Models, the default, or Simple) and a Show FPS counter; every enemy and both bosses are built from simple shapes in code with cartoon eyes, angry brows and a frown, merged into instanced meshes (Level 6's enemies need about a sixth as many draw calls as Simple), with hops, squishes, a stretch during each existing warning and a splat on death; looks only (hit boxes and attacks don't change), and switching looks keeps every warning going.
- Step 22 part 2: in Models, all 12 guns are bakery toy blasters (each within 10% of its simple size) held in red-and-white oven mitts, the smack swings a real rolling pin, and every pickup, key and the recipe card (now on a stand with a whisk and spoon) has a model that keeps its glow and spin; only carried guns are built, pickups are instanced, and switching looks keeps everything where it was.
- Step 22 part 3: in Models, the kitchen gets textures drawn in code (tile, wood, steel, speckle, frost; 128 px, once per theme, lined up across pieces so secret walls still blend in), rounded counters, trim, shelf brackets, round ladders, door rails and hazard details (stove knobs, oven window frames, fridge seams, mixer bowls above the blades, toaster rims and levers, cooker lid clamps); a Shadows setting (off to start, Models only) has enemies, the boss and pickups cast shadows from one small shadow map that follows you; colliders and the map don't change, the kitchen's look changes on the next level, and the Level Builder's 3D view shows Models with no shadows.
- Step 23: a Sandbox (test kitchen) from the Main Menu to spawn any enemy or boss, pick any guns and refill; a number editor with saved edit sets (no coins while one is on); a Gun Workshop (12 custom guns on any base, in custom levels with `gun:` lines); and an Enemy Workshop (24 custom enemies on any base with their own name, color, size and numbers, placed with the symbols `@ % & + ? ^ ~ !` and `enemy X:` lines). Custom guns and enemies never pay coins.
- Step 27: the audit's first fixes. Holiday skin leftovers removed; Cancel on the leave box goes back to where you came from and Resume never locks into a finished screen (no more freeze after dying); Restart this world asks first; the Builder's Help box sits above the layer buttons; the You Win screen has a Shop button; the Fruitcake shows all 10 fruits; coin wording fixed; old bench results deleted.
- Step 28: fair hits. A bite, slam or swing needs you close to the enemy's height (your head no more than 0.5 m below its feet) with nothing solid in between, so enemies can't hit you from a counter edge or through a floating shelf; out of reach below you, they come down by their path instead of waiting at the edge.
- Step 29: gun switching. The wheel switches once per swipe (a swipe ends after 0.2 s with no scrolling), so a touchpad's tiny scrolls don't flip guns wildly; each gun has its own wait between shots, so a Mortar shot no longer locks the Pistol, and swapping never makes a gun fire faster than it does alone (switching still takes 0.25 s).
- Step 30: sound effects, all made in code with Web Audio (no files): every gun its own sound, hits and center hits, the smack, reloads, enemy hurt and deaths, every enemy, boss and hazard attack warning (panned left or right toward it), blasts, pickups, coins, keys, doors, checkpoints, the exit, jump, landing, dash, footsteps, getting hurt, a low-health heartbeat and menu clicks. Each sound is made once and reused, with at most 16 playing (warnings win over gunfire); Settings get Master, Effects and Mute (saved, with room for music).
- Step 31: the game starts on Graphics: Simple (plain shapes); Models (faces, gun and pickup models, the textured kitchen) and Shadows stay in Settings. Old saves move to Simple once, a choice picked since is kept, and Reset to defaults gives Simple.

## Steps

### Step 1: Shop between levels (done)
- The Level Complete screen gets a Shop button next to Next Level.
- Next gun and Previous gun wrap around, so with two guns they toggle back and forth.
- Retune prices if needed, since you can now shop more often.

### Step 2: Gun effects (done)
Every gun should look like what it shoots.
- Pistol: small dough pellets that leave a little splat where they hit.
- Sprinkle Shotgun: fires visible, colorful sprinkles. Enemies it kills burst and leave sprinkles splattered on the floor around them.
- Whisk Blaster: fires streaks of whipped cream that leave cream splats on enemies, walls and floors.
- Baguette Launcher: the explosion bursts into flour and crumbs.
- Every kill leaves a splat that matches the gun that made it. Splats fade out after a while.
- Effects come from pools with on screen caps set in the config.

### Step 3: Heights and climbing (done)
Get a tall, multi level map working before building the real kitchen.
- The map format gets a way to mark floor heights, so counter tops and shelves become places you can walk around on.
- Ways to get between heights, each with its own map symbol:
  - Ladders: walk into one from the floor at its foot to grab it. Forward climbs up, back climbs down, no key holds you there, and the side keys do nothing. At the top you step off the way you face (facing away, you fall); back at the foot walks you off. Jump or dash to let go: pointing at the ladder you drop, otherwise you jump or dash the way you look. Enemies climb ladders on their own (Step 12) and can still reach you low on one.
  - Cutting board ramps leaning against counters. Enemies can use these.
  - Stairs made of stacked cookbooks. Enemies can use these too.
  - Toaster pads that launch you high into the air to reach the highest spots. You can steer while in the air. Enemies can't use these (until Step 12).
- Pathfinding works across heights, using ramps and stairs.
- The level checker understands heights, jumps, ladders and toaster pads when it checks that the recipe and exit can be reached.
- Update the current 3 levels with some raised areas so all of this can be tested and played.

### Step 4: Real kitchen (done)
Rebuild all 3 levels as parts of one giant kitchen that you work your way up and through.
- The player is tiny, about the size of a bread roll. Counters are cliffs you climb and jump between, stove burners are huge rings of fire, and reaching the top shelf is a real climb. Enemies are your size, since they're bakery stuff too.
- Look: checkered tile floors, giant cabinets along the walls, kitchen lighting and a very tall ceiling.
- Counters, kitchen islands, stoves, sinks, fridges and shelves. Still simple shapes, but it should obviously be a kitchen.
- Counters connect into routes, and some areas can only be reached by jumping across counters or climbing.
- Enemies are placed on counter tops too, so being up high isn't automatically safe.
- Remake levels 1 to 3 this way with more enemies than now, then retune.

### Step 5: Kitchen hazards (done)
Things that hurt or slow you but aren't enemies:
- Stove burners that flare up on a timer. Watch the pattern and time your move.
- Hot ovens: get too close and you start losing health, faster the closer you are.
- Walk-in fridge: the longer you stay inside, the slower you move. Your speed comes back after you leave. Use it as a risky shortcut.
- Spinning mixer blades that hurt you and knock you back.
- Grease spills that make you slide.
- Exploding pressure cookers. Shoot one and it blows up, hurting everything nearby, enemies and you.
- Hazards hurt enemies too, so you can lure enemies into them.
- Bonus coins for fast runs: each map has a par time line. Beat it for bonus coins. The Level Complete screen shows your time, the par time and any bonus.
- Add the hazards to all 3 levels, then retune.

### Step 6: New enemies (done)
- Yeast Bomb: swells up as it chases you, then pops. The pop hurts nearby enemies too.
- Stale Loaf: a slow tank with lots of health and a big hit that knocks you back.
- Sprinkle Swarm: small, fast, weak enemies that come in groups.
- Cream Puff: a flying enemy that floats over counters and dive bombs you, so counters aren't always safe.
- Add each one to the levels and the map legend, then retune.

### Step 7: Boss (done)
- A boss fight at the end of level 3, The Burnt Loaf (name can change). It guards the level 3 recipe, so you have to beat it before you can escape.
- A big health bar at the top of the screen during the fight.
- At least three attacks, like throwing rolling pins, slamming the ground to send out a shockwave you have to jump over, and calling in Moldy Dough.
- It gets faster and meaner at half health.
- Beating it is required for the You Win screen.

### Step 8: Level builder (done)
- The Settings menu gets a Level Builder button.
- A top down grid editor. Pick any map piece from a palette and click or drag to paint cells, including floor heights, ladders, ramps and stairs. Set the level name and par time.
- A Test Play button that plays the level right away.
- The same checks as npm run check-levels run in the builder, with problems shown on the grid.
- Custom levels are saved in the browser. A Custom Levels list lets you play, edit or delete them.
- Copy and paste the map text to share a level.
- Custom levels don't give coins or count toward progress, so they can't be used to farm coins.
- Download and Load buttons that save a custom level as a .txt file and load one back in, so levels can be backed up and shared. A downloaded level uses the same format as the real level files, so it can be added to the main game later.
- Approved custom levels go in src/levels/custom/ in the repo and show up for everyone in a "Zane's Levels" list in the Level Builder menu, separate from the main levels. Since Step 17 they give coins (drops and the par bonus); levels you build yourself still don't.

### Step 8b: Publish levels (done)
- A Publish button in the Level Builder that saves the level straight into src/levels/custom/ in the GitHub repo, so it shows up in Zane's Levels for everyone after the site redeploys.
- Publishing needs a GitHub access key. Settings gets a Publisher Key field where I paste it once. The field hides what's typed, and there's a Forget Key button.
- The key is only saved in my browser. It never goes in the game's code or the repo, and it's only ever sent to GitHub.
- The key should be a fine grained GitHub token that can only change files in this one repo. When this step starts, walk me through making one.
- A level has to pass the level checks before it can be published.
- If a level with the same name already exists, ask whether to replace it or rename it.
- An Unpublish button that removes a level from Zane's Levels, with an "Are you sure?" check.
- The Publish and Unpublish buttons only show up when a key is saved.

### Step 8c: Doors (done)
- Doors that open automatically when I get within a set distance, and close again a few seconds after I leave. The distance and timing go in the config.
- A new map symbol for doors, placed in a gap between two walls. Add it to the legend, the checker and the Level Builder palette.
- Bakery look, like a swinging kitchen door or a cabinet door that slides up.
- A closed door blocks shots, enemy sight and movement. A door never closes on me or an enemy standing in the doorway.
- Pathfinding, the reachability check and the trap check all understand doors.
- Ask me whether enemies can open doors too, and give me options.

### Step 9: More guns (done)
Ask me to confirm the names first.
- Piping Bag Sniper: slow, powerful and long range, with a zoom.
- Cookie Cutter Launcher: throws discs that bounce off walls.
- Frosting Thrower: a short range stream that slows enemies.
- Each one gets its own effects like Step 2, plus shop prices and upgrades. Then retune.

### Step 10: More worlds (done)
- Group levels into worlds. The kitchen is World 1.
- Add World 2 with 3 levels. Ask me for its theme first. Ideas: Pantry, Walk-in Freezer, Bakery Storefront.
- Beating a world unlocks the next one. Add a world select screen. Coins, guns and upgrades carry over.
- Later worlds follow the same pattern, one world per step.

### Step 11: Reloading (done)
- Every gun gets a magazine and a reserve, like Shell Shockers. You can fire what's in the magazine, then you have to reload, and reloading takes time.
- Example: the Sprinkle Shotgun holds 24 ammo total and 2 shots per magazine. Firing those 2 is quick, then a reload.
- Pick good magazine sizes, reserve sizes and reload times for every gun. The pistol keeps unlimited reserve ammo but still has to reload.
- A Reload key (R by default) that can be rebound in Settings. Running out of the magazine reloads automatically. Switching guns cancels a reload.
- The HUD shows magazine and reserve like "2 / 22", plus a reload bar or circle near the crosshair while reloading.
- Ask me whether the shop should get a Reload Speed upgrade and what the Ammo upgrade should raise, with options.
- All numbers in the config. Retune, since reloading lowers damage per second.

### Step 12: Enemies climb too (done)
- Enemies can use ladders and toaster pads, as well as ramps and stairs. Update pathfinding, the level checker and the decisions in PLAN.md.
- Put which climbing each enemy type can do in the config. Ask me whether some types should skip some of it, like the Stale Loaf being too heavy for ladders, with options.

### Step 13: Dash move (done)
- A Dash key that gives a quick burst of speed in the direction I'm moving, with a cooldown. Rebindable in Settings.
- The HUD shows when Dash is ready again.
- Ask me whether it works in the air and whether the shop gets a Dash upgrade, with options.
- All numbers in the config. Retune if it makes levels too easy.

### Step 14: Bombs (done)
- Bombs I can throw with their own key, rebindable in Settings. They fly in an arc and explode a set time (3 s) after you throw them.
- The explosion hurts enemies, the boss and me, and sets off pressure cookers and Yeast Bombs.
- I carry a limited number. Bombs can be bought in the shop and found as a new map pickup.
- The HUD shows how many bombs I have.
- Ask me for the bomb's name and look first, with options. Bakery themed.
- All numbers in the config. Retune.

### Step 15: Locked doors and keys (done)
- Locked doors that only open once I've picked up the matching key, like a cookie cutter key or a fridge magnet. Different colors or shapes for different keys.
- New map symbols for each key and its locked door, in the legend, the checker and the builder palette.
- The HUD shows which keys I'm holding.
- The level checker understands keys, so it fails a level where a key is stuck behind its own locked door.
- Ask me whether keys stay with me after I die and whether enemies can go through locked doors, with options.

### Step 16: Secret rooms (done)
- Hidden areas with bonus coins.
- Ask me how secrets open, with options, like a wall that looks normal but slides open when I walk into it or shoot it.
- Each secret's coins can only be collected once, so secrets can't be farmed.
- The Level Complete screen shows how many secrets I found, like "Secrets: 1 of 2".
- Add at least one secret to every main level.
- New map symbols in the legend, the checker and the builder palette.

### Step 16b: Center hits (done)
- Direct hits do more damage the closer they land to the center of an enemy or boss, and less toward the edges.
- Ask me for the numbers first, with options, like 125% at the center down to 75% at the edge.
- Applies to every gun's direct hits. Explosions keep their own distance falloff.
- The hit marker looks different for a center hit, so I can tell.
- All numbers in the config. Retune.

### Step 16b2: Moving accuracy (done)
- Every gun gets an accuracy spread. Standing still is the most accurate. Moving makes the spread grow, and jumping, falling, climbing or dashing makes it grow even more. When I stop, it shrinks back over a short time.
- The crosshair shows the spread: its lines move out as it grows and back in as it shrinks, so the crosshair always shows where a shot could land.
- Each shot goes in a random direction inside the spread.
- Each gun has its own numbers, based on what it's for:
  - Piping Bag Sniper: very accurate standing still, a giant spread while moving.
  - Sprinkle Shotgun and Frosting Thrower: barely change while moving, since they're meant to be used on the move.
  - The others land in between.
- The shotgun's pellet spread stays as it is. Movement spread only adds a little on top.
- Ask me, with options: whether firing fast makes the spread grow too, and whether the shop gets an Accuracy upgrade.
- Teach the fight bot to deal with spread.

### Step 16c: Stats (done)
- A "Show stats" toggle in Settings. When it's on, enemies and bosses show a health bar above them, and hits show damage numbers.
- The main menu gets a Stats page that always works, even with the toggle off. It lists every gun (damage, fire rate, magazine, reserve, reload time, range, accuracy standing and moving), armor and Cherry Bombs, with my current upgrades applied.

### Step 16d: Floating shelves and layers (done)
- A cell can hold more than one thing at different heights: a floor, plus one or more floating platforms above it, like a floating shelf I can walk under and reach with a toaster pad or a ladder.
- Update the map format, the parser, the level checker and trap check, pathfinding (enemies too), level building, the 3D preview and the Level Builder. In the builder I pick which layer I'm editing and can see what's stacked in a cell.
- Make sure there's enough headroom to walk under a floating platform, and the checker flags spots where there isn't.
- Old maps keep working without changes.
- This is a big change, so split it into two PRs if needed and only mark it done in the last one.

### Step 17: Coins from custom levels (done)
- Custom levels can give coins.
- Since enemy limits are gone, someone could build a level full of enemies just to farm coins. Ask me which rule to use to stop that, with options like: only Zane's Levels give coins, each custom level can only pay out a set number of coins ever, or only the first clear of a level pays.

### Step 18: Level Builder help and templates (done)
- A Help button in the Level Builder with short how-to pages: walls and floors, heights, ramps and stairs runs, ladders, toaster pads, walls you can launch over with a toaster pad, walk-in fridges and freezers, stoves and ovens, hazards, doors, locked doors and keys, secret rooms, floating shelves and layers, checkpoints, the recipe and exit, boss arenas, themes, testing, saving, downloading and publishing.
- A Templates tab in the palette with ready made pieces I can stamp onto the grid, like a walk-in fridge room, a freezer room, a recipe room with toaster walls, a staircase with a landing, a locked door with its key, a secret room, a floating shelf, and a boss arena.

### Step 19: More enemies (done)
- Add new enemy types. Ask me for names and ideas first, with options.
- Each one gets a clear warning before it attacks, a config section, a map letter, a builder palette spot, a Help entry and tests. Then retune.

### Step 20: More guns (done)
- Add new guns. Ask me for names and ideas first, with options.
- Each one gets its own job, its own effects like Step 2, reloading like Step 11, shop prices and upgrades. Then retune.

### Step 20 part 3: Pick any 2 guns (done)
- At the start of each level, I pick any 2 guns I own to carry. The pistol isn't required anymore. It's just one of the options.
- I keep the same 2 guns for the whole level, including after I die. The pick happens again at the next level start (Next Level, world select, Play Again and restarting a level).
- If I only own the pistol, I carry just the pistol.
- 1 and 2 switch to each slot, and Next gun and Previous gun toggle between them, all rebindable in Settings.
- Melee smack: a rolling pin smack I can always use, on its own key (pick a free default, rebindable in Settings). It's short range with a cooldown, and the damage and cooldown go in the config. It works even when both guns are out of ammo, so I'm never left with nothing. A smack counts as a hit on secret walls that open by shooting.
- Ammo pickups refill the gun in my hand. If that gun can't take ammo (the pistol, the Croissant Boomerang, or a gun that's already full), the pickup goes to the other gun instead.
- Ammo pickups grow back in the same spot 45 seconds after I take one, like Cherry Bomb pickups. The time goes in the config.
- Secret Stash ammo refills both guns.
- Update the decisions in PLAN.md: I carry any 2 guns I own, picked at each level start.
- The Stats page shows my current 2 guns and the melee smack.
- Retune by rerunning the gun bench from part 2 with 2 gun loadouts and the melee smack, plus the fight bot, and make sure Level 1 is still beatable with just the pistol.

### Step 20-1: Ladder controls (done)
Fix how ladders work, as its own small PR. I want them to work more like Shell Shockers:
- On a ladder, the forward key climbs up, the back key climbs down, and if I let go I stop and stay where I am on the ladder.
- The side keys don't do anything on a ladder, so I don't slip off by accident.
- When I reach the top, I automatically step off in whatever direction I'm facing. If I'm facing away from the top, I just fall.
- If I jump anywhere else on the ladder, I let go and jump in the direction I'm pointing. If I'm pointing at the ladder, I just let go and drop. Dashing on a ladder works the same way as jumping.
- I can only grab a ladder from the bottom by walking into it. Walking off the top edge never grabs it.
- I can still shoot, reload and switch guns while I'm on a ladder.
- Climb speed goes in the config.
- This is only for me. Enemies keep using ladders the same way they do now.
- Update the ladder tests and the decisions in PLAN.md, since the old rule was that you go straight up and have to jump to get off.
- Update the level checker so it knows ladders only go up now, and make sure every high spot I can climb to still has a safe way back down.

### Step 21-1: Main menu changes (done)
- Done out of order, before Step 20 part 2b's retune and part 3, because you asked.
- A Main Menu button I can reach from anywhere: in a level (the pause menu), the shop, Settings, Stats, world select and the Level Builder. It also gets its own key (pick a free default, rebindable in Settings).
- Leaving a level in the middle asks me to confirm first, and it works just like restarting the level, with the same coin and progress rules, so it can't be used to farm coins or skip anything.
- Leaving the Level Builder with unsaved changes asks me to confirm first.
- The Level Builder gets its own button on the main menu instead of being in Settings. Everything builder related moves there too: making and editing levels, my saved levels, publishing, the Publisher Key box, and Zane's Levels if they're only in Settings now.
- Settings keeps only settings.
- Moving things doesn't reset anything. My saved levels and Publisher Key stay saved.
- Update any tests that open the builder through Settings.

### Step 22: Real 3D models
Split into 3 parts, each its own PR.
- Part 1 also builds the shared pieces the other parts use: loading models, the Graphics setting, the FPS counter, and falling back to simple shapes.
- If a part's plan gets too big for one PR, split it in two, like you did with B1 and B2.

Rules for all parts:
- Every model and texture is built in code. No downloaded models, textures or packs.
- Shapes are built from simple pieces (spheres, boxes, cylinders and curves), merged and reused with instances.
- Textures like tile, wood, steel, sprinkles and frosting are drawn in code once, kept small, and shared.
- Models only change the looks. Hit boxes, center hit zones, sizes, speeds and pathfinding stay the same. Each model is scaled to fit its hit box, so what I see is what I hit.
- If a model fails to load, the simple shape shows instead.
- Graphics setting: Simple or Models, plus a separate Shadows on or off. Simple turns off models, textures and shadows.
- Add an FPS counter I can turn on in Settings. The try this checklist for each part has me check the FPS on the biggest levels on my Chromebook.
- Use instances for repeated models and keep everything Chromebook friendly.

### Step 22 part 1: Enemies and bosses (done)
- First, make a list of every enemy and boss and how its shape will be built, like a burnt looking loaf for the Burnt Loaf or a frosty cake for the Frozen Fruitcake. Show me the list in the plan, and a screenshot of each one in the checks.
- Every enemy gets cartoon eyes and an angry mouth, made in code.
- Movement is squash, stretch and bounce done in code: hops when they walk, a squish when they get hit, a wind up before attacks, and a splat when they die. No real animations.
- Boss warnings and attack tells stay as easy to see as they are now.

### Step 22 part 2: Guns, hands and pickups (done)
- Guns are toy blasters built in code with bakery parts, like a baguette barrel or a sprinkle tank. All 12 guns have to look different from each other.
- Oven mitt hands hold the gun.
- The rolling pin smack gets a real rolling pin.
- Pickups get models: donuts, ammo, Cherry Bombs, coins, keys and the secret recipe. They still glow or spin so they're easy to spot.

### Step 22 part 3: The kitchen, textures and shadows (done)
- Kitchen stuff gets models: stoves, ovens, fridges, freezers, counters, shelves, mixers, ladders, toaster pads, pressure cookers and doors.
- Textures drawn in code on walls, floors and counters, like tile, wood and steel, kept small so they're quick to make.
- Secret walls still blend in like they do now, with the same subtle hint.
- Hazards stay easy to read, like a stove that's on looking different from one that's off.
- Shadows from one main light, kept cheap. They start off, and I'll turn them on to test them on my Chromebook.
- The level builder's 3D preview shows the real models and textures too, but no shadows, and it still gets cleaned up when I leave the builder.

### Step 23: Workshop (done)
- A separate Sandbox mode with a Gun Workshop and an Enemy Workshop.
- Sliders for things like damage, fire rate, spread, magazine size, reload time, speed, health, size and color, plus a base type.
- Custom guns and enemies only work in Sandbox and custom levels, never in the main game or the shop.
- I can edit every number for guns, enemies, hazards and doors, including damage, speed, health, awareness (how close I have to be before an enemy notices me), how close I have to be before a door opens, and hazard damage and timing. Edits only apply in Sandbox and custom levels, never in the main game or the shop. I can save sets of edits, and there's a Reset to defaults button.
- Ask me for any details first, with options.

### Step 27: Clear out and unbreak (audit A: FIX 1, 3, 4, 5, 20) (done)
- Remove the leftover holiday skin code: the hat spots in recipes.js, build.js and enemies.js, the holiday skin comments in gunRecipes.js and pickupRecipes.js, and the holiday skins test and hat checks in looks.spec.js. Keep the test parts that check the normal looks.
- Fix the freeze: dying, opening the Shop, pressing Main Menu, then Cancel and Resume leaves nothing moving. Cancel goes back to where I came from, and Resume always works. Add a test that clicks through exactly that path.
- Restart this world asks me to confirm first, with the same Cancel and Leave box the Main Menu button uses.
- Put the Level Builder's Help box above the layer buttons, so the Add shelf button can't cover it. Add a test that clicking every Help topic opens it and doesn't change my map.
- Fix the text that says custom levels don't give coins, since Zane's Levels do: the Level Builder page, the custom levels README and the two code comments.
- Show the Frozen Fruitcake's two candied fruits that a comment is hiding.
- Add a Shop button to the You Win screen if it doesn't have one.
- Delete the bench-results-part2-before folder.
- Leave the site's deploy alone. I only merge PRs that are green.

### Step 28: Fair hits (audit B: FIX 2) (done)
- Enemies that bite can only hit me if I'm close to their height, not just not too far above them, and nothing like a counter or floating shelf is between us.
- If I'm out of bite reach, they keep coming at me by the way down or around, instead of waiting at the edge.
- Add tests: a dough on a counter edge can't bite me on the floor below, a dough can't bite me through a floating shelf, and a dough still bites me when we're on the same level.
- Run the fight bot on Levels 1 to 3 before and after, and put the numbers in the PR. Don't retune the difficulty here, that's a later step.

### Step 29: Gun switching (audit C: FIX 6, 7) (done)
- Scrolling switches guns once per swipe, with a short wait in the config, so a Chromebook touchpad's tiny scrolls don't flip guns over and over. Test that 30 tiny scrolls in half a second only switch once.
- Each gun has its own wait between shots, so after a Mortar shot I can switch and fire my other gun after a short switch time, also in the config.
- Switching back and forth can never fire faster than either gun on its own. Test both of these.

### Step 30: Sound effects (audit D: ADD 1) (done)
- All sound is made in code with the browser's Web Audio, no sound files, the same as the no outside stuff rule for models.
- Sounds for every gun's shot (each gun sounds different), hits and center hits, the smack, reload done, enemy hits and deaths, every enemy and boss attack warning, Cherry Bombs and blasts, pickups, coins, keys, doors, checkpoints, jumping, the dash, footsteps, hazards like stoves and pressure cookers, getting hurt, low health and menu clicks.
- Warnings come from where the enemy is, left or right, so attacks from behind me are fair.
- Settings get a master volume, an effects volume and a mute, all saved. Leave room for a music volume, since music comes in a later step.
- Browsers block sound until the first click, so start the sound on my first click.
- Keep it Chromebook friendly: make each sound once and reuse it, and cap how many play at once.
- Tests: the right events play their sounds, volume and mute save, and the cap works. The try this checklist has me listen to everything.
### Step 31: Start on plain shapes (done)
- The game starts on Graphics: Simple (plain shapes). The cartoon models, textures and the rest stay in Settings under Graphics: Models, and Shadows still needs Models.
- A Graphics choice you pick is kept. Saves from before this step stored Models even if you never picked it (any settings change saved the old default), so they start on Simple once; their other settings stay. Reset to defaults goes back to Simple.
- Tests: a first visit starts on Simple, Settings lists Simple first, and switching to Models still works.

## Later ideas
Nothing yet. New ideas go here until they're scheduled as steps.
