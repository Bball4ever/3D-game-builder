# Doughm

A bakery-themed, single-player, Doom-style shooter for the browser, built with [Babylon.js](https://www.babylonjs.com/) and [Vite](https://vite.dev/). See [PLAN.md](PLAN.md) for the roadmap and [CLAUDE.md](CLAUDE.md) for how work is done, one step at a time.

Each level hides a secret recipe. Grab it (every enemy wakes up), then escape out the exit where you started. Levels come in **worlds**: World 1 is The Kitchen (levels 1–3), World 2 is The Walk-in Freezer (levels 4–6) and World 3 is Santa's Toy Shop (level 7, The Dollhouse Street, so far; levels 8 and 9 come later in Step 25), where everything is Christmas: you hunt for Santa's list instead of the recipe. Your guns change there too (same numbers): the Pistol is a Candy Cane Popper, the Sprinkle Shotgun a Tinsel Shotgun, the Whisk Blaster a Bell Blaster, the Baguette Launcher a Yule Log Launcher, the Frosting Thrower a Snow Spray, the Piping Bag Sniper an Icicle Sniper, the Cookie Cutter a Star Cutter, the Marshmallow Mortar a Chimney Mortar, the Toaster Zapper a String-Light Zapper, the Chili Pepper Popper a Hot Cocoa Popper, the Croissant Boomerang a Snowflake Boomerang and the Gumdrop Mine Layer a Gumdrop-Tree Mine Layer (colors in `src/game/looks/xmasGunRecipes.js`). Beat a world to unlock the next one (the **World Cleared!** screen), and use **Worlds** on the start screen to play any unlocked world from the level you're on there. Coins, guns and upgrades come with you. Spend your coins in the **Shop** (guns, upgrades, armor) when you die or beat a level. At each level start you pick any **2 guns** you own to carry (the pistol is just one of the options), and you keep them for the whole level, deaths included.

Each world ends with a boss guarding the recipe on a high platform. The fight starts when you step onto the platform, and dying resets it:
- **The Burnt Loaf** (World 1) rolls pins at you, slams the ground to send out shockwaves you jump over, and calls Moldy Dough.
- **The Frozen Fruitcake** (World 2) lobs icy fruit chunks at where you're heading (a glowing marker shows where each one lands), rears up while a blue ring spreads and then slams down frost patches that slow you to 50% while you stand in them, and calls a Sprinkle Swarm (one at a time).

Both get faster and angrier at half health.

**Play:** https://bball4ever.github.io/3D-game-builder/

## Controls
- Click to play (locks the mouse), Esc to pause
- B (rebindable) opens the Sandbox menu while you're in the Sandbox.
- M (rebindable) or the Main Menu button goes to the Main Menu from the pause menu, Shop, Settings, Stats, World Select and the Level Builder. Leaving a level in the middle asks first, then starts it over next time (coins you picked up stay yours, nothing is unlocked).
- WASD to move, Space to jump, mouse to look, left click to shoot (hold it with the Whisk Blaster and Frosting Thrower)
- Left Shift to scope: every gun zooms in (the Piping Bag Sniper the most, with a round scope view). Settings lets you rebind it and pick **Hold to zoom** or **Press to switch on and off**. Switching guns, dying or pausing drops you out of the scope.
- Ladders: walk into one from the floor at its foot while facing it to grab it (falling or walking off the top never grabs one). On it, forward climbs up and back climbs down (3 m/s each, slowed by frost like walking); let go of both and you stay where you are. The side keys do nothing. Climb over the top while facing it (within 90°) and you step off onto it; facing away, you let go and fall. Holding back at the foot walks you off. Jump to let go anywhere: looking at the ladder you just drop, otherwise you jump the way you're looking. You can shoot, reload, switch guns and smack on a ladder. Enemies can still reach you low on one (melee bites and Jelly Bouncer shockwaves), and on a ladder they check whether they can see your eyes, so peeking over an edge gets you seen.
- **Dash:** Tab (rebindable in Settings) bursts you 5 m where you're looking, up and down too. Looking up lifts you, at most `dash.lift` (1.5 m), so a dash at the top of a jump works like a double jump: high enough to get over mixers, ovens and cereal boxes, not onto a 4 m ledge. Looking down in the air drives you down; on the ground, looking down keeps the dash flat. It's ready again after 2 s. In the air you get one dash per jump or fall, back when you land, so you can't chain dashes to fly. On a ladder a dash lets go: looking at the ladder you drop, otherwise you dash that way, and it always uses up your air dash (a cooling dash does nothing there). Walls stop it, and slows like frost shorten it. The Dash box above your health fills while it cools down and glows when it's ready. The shop's **Dash cooldown** upgrade takes 0.3 s off per level (3 levels).
- **Your 2 guns:** at each level start (Next Level, Next World, World Select, Play Again, a custom level, and Play on the Main Menu before the level starts) you pick 2 guns you own: your first pick is slot 1, your second slot 2, and **Start** works once both are picked. Your last pick is filled in, and with both slots full, clicking another gun puts it in slot 2. Clicking a picked gun drops it and leaves its slot empty (the other gun keeps its slot). Owning only the pistol you carry just it; owning 2 guns you carry both, with no pick. Try Again keeps the same guns, even if you bought one on the death screen (it's yours from the next level start). 1 / 2 or the mouse wheel switch between them (Next gun / Previous gun toggle between the two). When the gun in hand is out of everything, you switch to the other one after 0.5 s if it has anything left.
- **Rolling pin smack:** F (rebindable in Settings) smacks for 35, every 0.8 s, up to 2 m from your eyes along your aim (no center bonus). It always works, even with both guns empty or while reloading (the reload keeps going), but not while switching guns, and your gun can't fire during the 0.25 s swing. Walls, closed doors and shut secret walls block it, a Waffle Guard's shield lets 20% through from the front, and it opens a secret wall like a shot (the first smack cracks it). It doesn't set off pressure cookers. The SMACK box next to Dash fills while it cools down. The shop's **Rolling Pin** upgrade (20, 40 and 70 coins) adds 15% damage and 15% smacks a second per level. If your saved keys already used F, the smack starts with no key and the HUD tells you to set one. Numbers: `smack` in `src/config.js`.
- **Cherry Bombs:** hold G (rebindable in Settings) to wind up and let go to throw. A quick tap lobs it about 6 m; a full 1 s hold throws it about 22 m, and a power arc by the crosshair fills while you hold. It bounces and pops 3 s after you throw it, landed or not: 120 damage at the middle, fading to a quarter at 4.5 m. It hurts enemies, the boss and you (at half strength), sets off pressure cookers and always pops Yeast Bombs. You carry up to 3, each world starts you with at least 1, and you keep them through deaths and levels in a world. Map pickups give +1 and grow back 45 s after you take them; the shop sells them for 10 coins each. The HUD shows how many you have above the gun box.
- **Reloading:** every gun fires from a magazine, then reloads from its spare ammo (the pistol's spare ammo never runs out). R reloads (rebindable in Settings). Emptying the magazine, or pressing Shoot on an empty one, reloads on its own. You can't fire while reloading, and switching guns cancels it. The HUD shows magazine / spare ammo, like `2 / 22`, and a circle fills around the crosshair while you reload. An ammo pickup adds a third of a gun's full spare ammo to the gun in your hand, or to the other one if that can't take it (the pistol, the Croissant Boomerang and a full gun can't); if neither can, it stays on the floor. Map ammo grows back 45 s after you take it, and it's all back every life. A Secret Stash's big gold-lidded tin fills both guns completely.
- **Upgrades** for each gun: damage, fire rate, ammo capacity (a bigger magazine, plus more spare ammo) and reload speed.
- **Guns** in the shop: Sprinkle Shotgun (30), Whisk Blaster (40), Frosting Thrower (45: short-range spray that slows enemies to half speed for 2 s; the boss only to 80%), Piping Bag Sniper (50: slow, strong, long range), Baguette Launcher (60) and Cookie Cutter Launcher (70: star discs that bounce off walls up to 3 times, so you can hit around corners; your own discs never hurt you).
- **More guns (Step 20, part 1):**
  - **Toaster Zapper (55):** a zap hits one enemy for 30, then jumps to the nearest enemy within 6 m with a clear line, and once more from there (70%, then 49%: 21 and 14.7). Never the same enemy twice. It can start on a pressure cooker or the boss, but never jumps to a cooker.
  - **Chili Pepper Popper (50):** a pepper hits for 30, then the enemy burns for 3 s at 52 a second, in 4 ticks a second.
    - A new hit resets the burn, and burns never stack.
    - A burn from a direct hit can light one unburnt enemy within 3.5 m every 0.5 s, up to 3 of them. Those spread burns last 1.5 s and can't spread again.
    - The boss burns at half rate and never catches a spread. Cookers only take the hit, and a shield-blocked pepper doesn't light the enemy.
  - **Croissant Boomerang (60):**
    - Thrown out at 26 m/s for up to 18 m, it curves back to you. It passes through every enemy on the way: 22 each, once going out and once coming back, with no center bonus.
    - A wall turns it back. You catch it within 1.2 m, and it's ready again 0.55 s later. If it's stuck it pops back after 3 s, so it can't be lost.
    - No spare ammo and no reloading. The HUD shows ready / owned.
    - Upgrades: Throw speed makes it fly 5% faster a level, Ammo level 1 gives a second croissant (never more) and levels 2 and 3 add 2 m of range each, and Reload shortens the catch time.
- **More guns (Step 20, part 2):**
  - **Gumdrop Mine Layer (65):** lobs a sticky gumdrop about 5.5 m.
    - It sticks to the first floor, wall or counter it touches (not doors or secret walls: it drops off those). One that hits an enemy sticks to it and pops 0.85 s later.
    - 0.6 s after sticking it's armed and glows. An enemy or the boss within 1.8 m with a clear line makes it blink for 0.25 s, then pop: 70 in the middle, down to 30% at 3 m.
    - When one pops, the others within 3 m fizzle, so blasts never stack. At most 5 are out (a 6th fizzles the oldest), each lasts 30 s, and they all clear when a boss fight starts.
    - Your own gumdrops never hurt you (a pressure cooker or Yeast Bomb they set off still can). The HUD shows "Out 3 / 5".
  - **Marshmallow Mortar (75):** lobs a marshmallow over cover.
    - The higher you look, the farther it lands: 8 m looking level, up to 30 m at 45° up. Looking down, it lands where you aim (at least 5 m out). A white ring on the floor shows the spot.
    - It flies 1.1 s on a high arc (its top 5 m above the higher end) and bursts on anything in its way: 60 in the middle, down to 70% at 1.7 m (enough for a Crumb Spitter anywhere in it). It fires every 2 s. Your own shells hurt you at 50%.
  - **Bosses:** a blast from either only hurts a boss that can see you. From out of sight it just puffs, and it doesn't start an idle boss's fight.
- Rebind keys (including the wheel) and change mouse sensitivity under **Settings** on the start screen. Settings, coins, purchases and level progress (which worlds are unlocked and your level in each) are saved in the browser. **Reset Progress** in Settings wipes everything except your controls, and locks the worlds again. **Restart this world** on the start screen goes back to the first level of the world you're in.

## Making levels
Levels are text maps in `src/levels/` (`level1.txt` to `level7.txt`). You're the size of a bread roll: levels 1–3 are three parts of one giant kitchen (World 1), levels 4–6 are the walk-in freezer (World 2), and level 7 is Santa's Toy Shop (World 3). Each character is a 2 m × 2 m cell, and every file starts with a legend:

| Symbol | Meaning | Symbol | Meaning |
| --- | --- | --- | --- |
| `#` | wall (giant cabinets) | `.` | floor |
| `P` | player start | `E` | exit door (in a wall, next to `P`) |
| `R` | secret recipe | `C` | checkpoint |
| `m` | Moldy Dough | `s` | Crumb Spitter |
| `y` | Yeast Bomb (swells and pops; shoot it to pop it early) | `l` | Stale Loaf (slow tank, slams you back) |
| `z` | Sprinkle Swarm (a group of 5 small, quick sprinkles) | `u` | Cream Puff (flies over counters and dives at you) |
| `t` | Pretzel Roller (coils, then rolls at you down a lane) | `W` | Waffle Guard (its shield blocks shots from the front) |
| `S` | Sourdough Starter (a jar that makes Moldy Dough) | `o` | Popcorn Kernel (puffs up, then pops into hot kernels; shoot it first) |
| `r` | Cinnamon Swirl (an icing arc shows, then it whips a sticky ribbon) | `p` | Ice Cream Scoop (lobs a scoop at a pink ring; leaves a slippery puddle) |
| `v` | Jelly Donut Bouncer (a red ring shows where it lands in a shockwave) | `x` | Fortune Cookie (cracks at half health and splits into 3 shards) |
| `G` | The Burnt Loaf, boss: it stays on its platform, the floor cells joined to it at the same height (at least 6×6). The fight starts when you step on it, and the recipe must be on it. | `K` | The Frozen Fruitcake, World 2's boss: the same platform rules as `G`. At most 1 boss of either kind per level. |
| `d` | donut (at most 1 per level) | `=` | butter block (1 m, jump onto it) |
| `a` | spare ammo (the gun in hand first, else the other; grows back 45 s after it's taken) | `*` | Cherry Bomb (+1 bomb; grows back 45 s after it's taken; not on a boss's platform) |
| `f` | flour bag (0.7 m) | `O` | tin can (2 m, just jumpable) |
| `H` | cereal box (2.8 m, too tall) | space | outside the level |
| `L` | ladder (on the low cell, against one higher cell) | `T` | toaster pad (launches you about 9 m) |
| `/` | cutting board ramp (a straight line of cells) | `B` | cookbook stairs (a straight line of cells) |
| `X` | mixer (spinning blades hurt and knock you back) | `U` | pressure cooker (shoot it and it blows up) |
| `D` | door (in a 1-cell gap between two walls; slides up when you come close) | `J` `N` `Q` | locked door, red heart / blue star / yellow gingerbread man (placed like `D`; opens only once you have the matching key) |
| `j` `n` `q` | cookie-cutter key, red heart / blue star / yellow gingerbread man (opens every locked door of its color) | `$` | Secret Stash (exactly one in each secret's room) |
| `1`–`9` | secret wall: looks exactly like the wall around it. The same digit is one secret. Placed like `D`; opens by walking into it, two shots (the first shows a crack) or a Cherry Bomb | | |
| `V` | frost vent: puffs freezing air on a timer (a thin wisp of mist first); anyone in the puff slows to 30% for 1.5 s | `I` | icicle: hangs from the ceiling; when you come within 3 m it shakes and its shadow shows on the floor, then it drops (25 damage to anyone under it) and grows back after 10 s |

**Theme.** A map can have a `theme: freezer` line under the par line for the freezer look: frosty steel shelving, pale blue tiles and a cold light. `theme: christmas` is **Santa's Toy Shop**, a world skin: the same pieces at the same sizes, but they look like a toy shop (log-cabin walls, wrapping tables for butter blocks, snow piles for flour, toy drums for tins, tall toy boxes for cereal boxes, jack-in-the-box pads for toaster pads, toy carousels for mixers, firework crates for pressure cookers, peppermint ladders, toy-block stairs, gingerbread doors, fireplaces for stoves, plus presents, trees and toy soldiers as props), and the Level Builder uses those names. Its pickups are Christmas things too (chocolate coins, gingerbread cookies that heal, stockings of ammo, bauble bombs, a present stack in a Secret Stash, ornament keys with a gold loop), the recipe is Santa's list (a scroll with names and red ticks on a gold stand), checkpoints are star lamps that light up, shots and splats take Christmas colors (snow puffs, pine needles, gold glitter, cocoa puddles), and the goal line, banners and HUD icons say so ("Find Santa's list", "Bauble bomb +1"). Its enemies get Christmas names, attack words and colors (Coal Lump, Nutcracker Shooter, Snow Puff Bomber, Toy Brick Golem, Sleigh Bell Swarm, Snow Angel, Peppermint Roller, Gift Box Knight, Elf Workshop Chimney, Pinecone Popper, Ribbon Twirler, Elf Snowball Thrower, Jelly Bean Bouncer, Christmas Cracker), with dark outlines on the pale ones so they show on snow, in both looks (their models are in `src/game/looks/xmasRecipes.js`: the kitchen shapes in Christmas colors with a few extras, so hit boxes and warnings stay the same); health bars use those names, and the Stats page and the Sandbox show both ("Moldy Dough / Coal Lump"). How everything plays doesn't change. The skins' names and words are in `src/game/skins.js`, and its colors in the theme's `pickupColors`, `fxColors` and `puddle`; a skin's materials and textures are thrown away when a level with another theme loads. Without it a level uses the kitchen look. The theme colors are in the `themes` section of `src/config.js`, and the worlds (names and their levels) in its `worlds` section.

**Par time.** Every map needs a `par:` line above the grid, like `par: 120, bonus 10`: beat that many seconds and you get that many bonus coins. The clock only runs while you're playing (not on the death screen, in the shop, on the gun pick or paused), and it keeps going across deaths. The HUD shows your time and the par time; the Level Complete screen shows both and the bonus.

**Heights.** After the map you can add a `heights:` line and a second grid the same size. Each digit is how high that cell's floor is (`heightUnit` in `src/config.js` meters per digit, 2 now; `.` or a space is 0): 1 = box (2 m, jumpable), 3 = counter (6 m), 5 = shelf (10 m), 6 = fridge (12 m), 8 = top shelf (16 m). Clutter (`= f O H`) can sit on raised cells too. A ramp or stairs is a straight line of `/` or `B` cells, with a lower floor cell at one end and a higher one at the other; leave their heights blank. Ramps can be at most `maxRampSlope` steep (30°) and stairs `maxStairSlope` (40°), so a 2 m climb takes 2 cells, 4 m takes 4 cells of ramp or 3 of stairs, and 6 m takes 6 cells of ramp or 4 of stairs. Each cookbook step is `stairStep` high (0.25 m), a normal step for you. Anything steeper than the limit can't be walked up and slides you back down. Enemies use ramps and stairs, drop off ledges, climb ladders (at `climbSpeed`, 1.5 m/s, and they can't attack on one) and ride toaster pads (one at a time per pad, `toasterWait` apart). Which climbing each type does is its `climbs` in `src/config.js`. They only climb or ride when it's the quickest way to you or the only way. When you're up high they always take the path to the nearest way up, however far, even if they can see you. With no way up at all, they wait spread out nearby where they can see you (`waitDistance`, `waitSpacing`), and Crumb Spitters back up and keep shooting. Walls grow with the level: tallest floor + toaster launch + a dash's lift + 2 m, so you can never dash over them. The level checker knows the dash too: a jump with an upward dash reaches `jumpUp` + `dash.lift`, and a jump with a flat dash crosses gaps up to `dash.gapCells` cells away (3: a 2-cell gap) at the same height or lower, with a clear line and headroom. Ladders only go up in its moves (to the cell the ladder leans on; the top drops you back down), and from partway up a ladder you can jump or dash off away from it across a gap of up to `dash.gapCells` cells, to a spot at most `ladderReach` (1.43 m: 0.15 m over the top, the jump-off's 0.18 m rise and a dash's lift, less a 0.4 m margin) above the ladder's top. The trap check uses the same moves.

**Looks.** After the heights you can add a `looks:` line and a third grid the same size, with one letter per cell for what it looks like. Most letters only change the look; the ones marked **plays** are kitchen hazards:

| Letter | Look | Letter | Look |
| --- | --- | --- | --- |
| `c` | counter (the default) | `i` | kitchen island |
| `s` | stove. **Plays:** its burners flare up in a wave and hurt anyone on them, and its sides over lower floor get hot ovens | `k` | sink |
| `f` | fridge (a tall block), or on `#` walls next to `w`: walk-in fridge walls | `h` | shelf with jars |
| `b` | cardboard box | `.` | default |
| `w` | **plays:** walk-in fridge floor (floor cells only). The longer you stay, the slower you get; enemies too | `g` | **plays:** grease spill (floor cells only). You barely grip and keep sliding |
| `e` | **plays:** ice (floor cells only). Even slicker than grease, and enemies slide too: they speed up and turn slowly | | |

**Floating shelves.** After the looks grid you can add a `layer:` block: a grid the same size as the map, then a `heights:` line and its own heights grid. Each cell that isn't a space is a floating shelf above the map, with its top at that height (in 2 m steps). You can walk under it and stand on it. Another `layer:` block stacks shelves above that one. In these grids every line is a row, so leave blank lines for rows with no shelf. A shelf can hold everything except the bosses (`G` `K`): floor `.`, enemies, pickups, clutter, checkpoints `C`, ladders `L`, toaster pads `T`, walls `#`, doors `D` `J` `N` `Q`, secret walls `1`–`9` with their stash `$`, the start `P`, the exit `E`, ramps `/`, stairs `B`, mixers `X`, pressure cookers `U`, frost vents `V` and icicles `I`. A shelf's top has to be at least 4 m above what's under it, and it can't sit over a wall, a door, a toaster pad, an icicle or the boss platform. The walls grow tall enough for a toaster pad on the highest shelf. Example (a 3-cell shelf 8 m up, with a Cherry Bomb on it, over map row 6):

```
layer:





   .*.
heights:





   444
```

**Layers with no board.** A `layer: things` block (plain `layer:` and `layer: shelf` are shelves) is a grid of more things for the same cells, with no board: ammo under an icicle, say. Each thing on it sits on whatever is under it there: the top of the highest shelf whose block comes before it in the file, or else the floor (at its height, so a counter counts). So a layer below a shelf puts its things on the floor under that shelf. Icicles still hang from the ceiling and Cream Puffs fly from there. It holds only things: enemies, pickups, keys, icicles, frost vents, checkpoints, the start, the recipe and a stash; not the bosses or the exit (it sits in a wall line), and no walls, doors, climbs, clutter or hazards. It has no heights or looks grid. The checker flags a thing on a layer that would be inside a wall or outside the level, one that would sit on something you can't stand on (a ladder, ramp, stairs, toaster pad, door, clutter, a mixer or a cooker; icicles and Cream Puffs are fine over those), and two things in one spot: each spot has room for one thing that sits there, one icicle and one Cream Puff. Shelves and layers share one limit: 3 per level (`maxLayers`). In the Level Builder, **+ Add shelf** and **+ Add layer** add one on top, the bar names them in stack order (Floor, Shelf 1, Layer 2; layers have a dashed orange button), and **Move up** / **Move down** reorder the one you're editing (switches move with their shelf; Undo puts it back). On a layer the palette has only things, Delete and right click take a thing off, orange dots in a cell's corner mean another layer has a thing there, and the hover line lists both kinds.

How the new pieces work on a shelf:
- **Walls** on a shelf go from the shelf top up to the ceiling. You can still walk under them on the floor.
- **Doors, locked doors and secret walls** follow the usual rules, within the shelf: walls on two sides, shelf floor at the same height on the other two. A shelf secret wall rises into the ceiling when it opens. To put a secret's switch on a shelf, add the layer number: `secret 1: switch 12,5,1` (column, row, then the block's number: 1 = the first `layer:` block, counting layers with no board too).
- **The exit** on a shelf goes in a shelf wall line, like on the floor.
- **Ramps and stairs on the map** can go up to a shelf. An end uses the floor of its own cell first, and only uses a shelf above it when that isn't higher.
- **Ramps and stairs on a layer** float between shelves at different heights. Their lowest point must be 4 m above what's under them, so you can walk under every part.
- **Hazards** work at the shelf's height and don't touch anyone below. Icicles hang from the ceiling over the shelf.
- **Looks:** a layer block can end with its own `looks:` grid with `s` stove, `w` fridge floor, `g` grease or `e` ice. A stove on a shelf gets burners but no oven (a thin shelf has no front for an oven door).
- **Comments:** inside a layer's grids, only a line that starts with `//` right at the left edge is a comment, so a row of ramps that starts with spaces and then `//` is a real row.

Example (a shelf 8 m up over map rows 5 to 8, with a wall line and a door across it and a stove at one end; stairs `B` on map row 8, columns 5 to 9, lead up to its left end):

```
layer:




         .........
         ####D####
         .........
         .........
heights:




         444444444
         444444444
         444444444
         444444444
looks:







                ss
```

**Slows don't stack.** The fridge, frost vents and anything else that slows you each count on their own, and only the strongest one applies.

**Keys and locked doors.** A locked door (`J` red heart, `N` blue star, `Q` yellow gingerbread man) is placed like a `D` and has its cookie-cutter shape on both faces. Until you pick up the matching key (`j`, `n` or `q`, a spinning cookie cutter), it stays shut for everyone and a banner tells you which cutter to find; after that it works like a normal door, opening for you while enemies only get through while it's open. One key opens every door of its color, and keys only last for the level. If you die, keys you held at your last checkpoint stay yours; ones picked up since then go back to their spots and their doors lock again. The Keys box under the par timer shows the cutters you hold. The checker works out what you can reach one key at a time: it fails a key that's behind its own door (or behind doors whose keys you can't get), a locked door with no key of its color, a key with no door, and any trap at each key stage, such as a pit you can drop into before you have a key whose only way out is that key's door. Settings are in the `keys` section of `src/config.js`.

**Secrets.** A secret wall is a digit `1`–`9` in a wall line, placed like a door: wall (or more secret wall) on two opposite sides and plain floor at the same height on the other two. Cells with the same digit are one secret and open together, up to 9 secrets a level. A shut secret wall looks exactly like the wall around it (the same cabinets and colors). Any of these opens it: walking into it for a moment, a Cherry Bomb popping within its blast range, or shooting it twice. The first hit only shows a thin crack (with a puff of flour), and a hit at least `shotGap` (0.2 s) later opens it, so one shotgun blast only cracks it; rockets count as hits. A secret can also have a switch, a red bottle cap on a floor cell somewhere else that you step on, given by a line above the map like `secret 2: switch 12,5` (column and row count from 1). Without a switch it needs no line at all. (Older lines that list `walk`, `shoot` or `bomb` still load; those words change nothing now.) An opened wall sinks into the floor with a puff of flour and a "Secret found!" banner, and stays open for the rest of the level, even if you die; enemies can walk through it once it's open. Each secret's room needs exactly one Secret Stash `$`, which appears once the secret opens: every life it puts out 3 Cherry Bombs, a big ammo tin that fills both guns and 5 donuts (these donuts don't count toward the 1-donut limit), and in the main levels it also has a 30-coin pile and a gift box you can each take once ever (Reset Progress brings them back). The gift pauses the game and lets you raise any one upgrade a level for free (gun upgrades for guns you own, health, speed, Dash, armor or the Rolling Pin); if they're all maxed you get 30 coins instead. Custom levels only give the supplies. The Level Complete screens show "Secrets: 1 of 2". The checker fails a line without its digit, a switch line without the switch's spot, a secret wall in a bad spot, a switch that isn't on plain floor or can only be reached through its own secret, a secret you can't get next to while it's shut, a stash that isn't behind exactly one secret wall (or a room with two secret walls into it), a secret with no stash or more than one, a recipe, exit or key that's only reachable through a secret, and any trap. Settings are in the `secrets` section of `src/config.js`.

**New enemies (Step 19, part 1).** Each one warns you before it attacks; their numbers are in their own sections of `src/config.js`.
- **Pretzel Roller** `t` (`pretzelRoller`): when it can see you 4–14 m away at about your height, it coils for 1 s (glowing orange and shaking, with an orange stripe on the floor showing its lane), then rolls straight down that lane at 14 m/s for up to 12 m or until it hits a wall. It hits for 25 and knocks you back, then sits dizzy for 1.5 s. Too close and it backs off to get room.
- **Waffle Guard** `W` (`waffleGuard`): shots that hit its waffle shield from the front (within 60° of where it faces) do 20% damage. Shots from the side or back, Cherry Bombs, the baguette's blast and hazards do full damage. It lifts its shield for 0.6 s before it swings (20 damage), and its front is open while it does.
- **Sourdough Starter** `S` (`sourdoughStarter`): a jar that never moves. While you're within 20 m, every 8 s its lid rattles for 1.2 s and then an awake Moldy Dough comes out beside it: at most 3 of its doughs alive at once and 8 in all. Its doughs drop no coins or donuts. Breaking the jar (150 health) stops it.
- **Popcorn Kernel** `o` (`popcornKernel`): small and quick, it hops at you. Within 3 m it puffs up white for 0.8 s, then pops into a flat ring of 8 hot kernels (8 damage each) that fly out about 13 m: jump them or take cover. Shot before it pops (15 health, one pistol shot), it just bursts. Hot kernels share the crumbs' pool (at most `crumb.maxLive` flying at once).

**New enemies (Step 19, part 2).** Numbers are in their own sections of `src/config.js`.
- **Cinnamon Swirl** `r` (`cinnamonSwirl`): keeps 4–6.5 m away. When it can see you within 7 m it uncurls for 0.8 s while a pale icing arc (100° wide, 7 m long) shows on the floor, locked on where you were. Then it whips a ribbon across it: 15 damage and you move at 60% speed for 1.5 s. The ribbon is 0.9 m high (jump it) and walls stop it. A new hit starts the slow again; it never adds up, and like all slows the strongest one wins.
- **Ice Cream Scoop** `p` (`iceCreamScoop`): keeps 6–16 m away. It pulls its arm back for 1 s while a pink ring shows where you're standing, then lobs a scoop over cover that lands there 0.9 s later: 15 damage within 1.5 m (at about that height) and a slippery puddle (1.5 m, 4 s) that makes you slide like a grease spill. At most 6 puddles at once. The main levels only place it in World 2.
- **Jelly Donut Bouncer** `v` (`jellyBouncer`): every 2.5 s it bounces 1–8 m toward you. A red ring shows exactly where it'll land for the whole 0.8 s flight, then a 3 m shockwave does 20 damage and knocks you back, but only if you're on the ground at about its height (jump it). It only lands where enemies can stand, all of it on one floor, no more than 2 m above where it took off, with a clear line there (never through walls or closed doors).
- **Fortune Cookie** `x` (`fortuneCookie`): rolls at you and bites for 10. Damage stops at half health: a gold crack glows for 0.5 s (it can't be hurt then), then it splits into 3 shards (10 health, 5.5 m/s, bite 6). The shards drop nothing; the cookie's 5–7 coins drop when the last one dies, and only then does it count as killed (die first and it comes back whole at your checkpoint). The checker counts it as 3 enemies.

**Center hits.** A direct hit does more damage the closer it lands to the middle of an enemy or boss, as seen from your gun. Inside the inner third it's a center hit: 125% of the gun's damage and a gold hit marker. From there the damage drops in a straight line to 60% right at the edge (so about 108% halfway out, 100% a bit under three-fifths of the way, and 75% near the edge). While your aim is on an enemy's or boss's center, the crosshair (and the sniper scope's lines) turns gold, so you know when to fire: only for guns with direct hits (not the baguette), within the gun's range, and never through walls or closed doors. Every gun's direct hits use it, and each shotgun pellet counts on its own. Explosions (the baguette and Cherry Bombs) keep their own distance falloff. Settings are in the `centerHits` section of `src/config.js`.

**Moving accuracy.** Every gun has a spread: how far off the middle of your aim a shot can go. Each shot goes in a random direction inside it. Standing still is the most accurate; walking makes the spread grow (scaled by your speed), and jumping, falling, climbing or dashing makes it grow more. It grows in 0.1 s and shrinks back in about 0.4 s once you stop or land. Firing fast adds a little more per shot (up to a limit); it fades once you pause. The crosshair's four lines sit at the edge of the spread, so a shot always lands inside them, and the sniper scope's lines open up the same way. Each gun's numbers fit what it's for (degrees, standing / walking / in the air):

| Gun | Standing | Walking | Air, climbing, dashing | Per fast shot, up to |
|---|---|---|---|---|
| Piping Bag Sniper | 0.1 (scoped and still: 0) | 6 | 12 | 1, 1 |
| Sprinkle Shotgun (on top of its pellet spread) | 0 | 0.5 | 1.5 | 0.3, 1 |
| Frosting Thrower (on top of its spray) | 0.2 | 0.5 | 1.5 | 0.02, 0.6 |
| Pistol | 0.3 | 2 | 5 | 0.5, 2.5 |
| Whisk Blaster (on top of its spray) | 0.4 | 2 | 5 | 0.15, 3 |
| Cookie Cutter Launcher | 0.3 | 2 | 5 | 0.6, 2 |
| Baguette Launcher | 0.5 | 2.5 | 6 | 0.5, 1.5 |
| Toaster Zapper | 0.3 | 2 | 5 | 0.4, 2 |
| Chili Pepper Popper | 0.4 | 2 | 5 | 0.4, 2 |
| Croissant Boomerang | 0.5 | 2.5 | 6 | 0, 0.5 |
| Gumdrop Mine Layer | 0.5 | 2.5 | 6 | 0.3, 1.5 |
| Marshmallow Mortar | 0.3 | 2 | 5 | 0.5, 1.5 |

Spray guns keep their own pattern around the shot's direction. Each gun has an Accuracy upgrade in the shop (3 levels, 15% less moving, air and firing spread per level; standing doesn't change). Settings are each gun's `accuracy` and the `accuracy` section of `src/config.js`.

**Graphics and Show FPS.** Settings has **Graphics**: **Models** (the default) or **Simple**. Models builds each enemy from many simple shapes in code, with cartoon eyes, angry brows and a frown, and adds squash and stretch: walking enemies bounce a little (0.08 m every 0.9 m), a hit squishes one flat for 0.15 s (not a hit the Waffle Guard's shield blocks), it stretches up and leans back during its existing attack warning (never longer), and dying ones splat flat for 0.2 s (at most 12 at once; Yeast Bombs, Popcorn Kernels and Fortune Cookies pop or split instead). Simple keeps the plain shapes, with no faces or motion, for slow computers. Changing it swaps every enemy's look on the spot, even in the middle of a warning. It's looks only: hit boxes, center hits, speeds and attacks are the same in both, and each model fits its hit box. Every enemy has a model, and so do both bosses (a charred Burnt Loaf with glowing cracks, and a frosty Frozen Fruitcake with icicle drips); a boss's glowing parts stay on the materials its phase-2 glow changes, and its warnings and attack markers look the same as in Simple. Each enemy type's recipe is in `src/game/looks/recipes.js`: a list of parts, each with a color slot and the moving part it belongs to, and a color table. The parts of each moving part are merged into one mesh with the colors baked in, and every enemy of the type is an instance of it, so a type costs about one draw call per moving part however many there are. Bosses aren't instanced (there's only one): their recipes are in `src/game/bosses/burntLoaf.js` and `fruitcake.js`, built by `bossModel.js`. Your guns get models too: each of the 12 is a bakery toy blaster the size of its simple shape (a bread-roll Pistol, a gumball-machine Gumdrop Mine Layer...), held in padded red-and-white oven mitts (a left mitt too on the two-handed ones: Shotgun, Baguette, Sniper, Mortar, Zapper and Gumdrop), and the smack swings a real rolling pin with the mitt on its handle, on the same path as before. The Whisk's head spins and the Frosting Thrower's tank squeezes while you fire. Only the two guns you carry are built; the recipes are in `src/game/looks/gunRecipes.js`. Pickups get models too (a cookie coin with a stamped rim, a frosted donut with sprinkles, sprinkle tins with labels, a double cherry bomb with a lit spark, a stack of cookie coins, a polka-dot present, cookie-cutter keys with a rolled metal edge on the back), and the recipe card stands on a little wooden easel with a whisk and a spoon. They glow and spin as before, keep the same size, and are instanced (one template per glow color), so 30 coins cost about two draw calls; their recipes are in `src/game/looks/pickupRecipes.js`, and the card's is in `buildLevel.js`. If a model fails to build, that type (or boss, or gun) uses the simple look. In Models the kitchen gets textures too, drawn in code once per theme (at most 128 px each, with mipmaps): checkered tile with grout lines, wood grain on the cabinets, walls and shelves, brushed steel on stoves and fridges, a speckled countertop, and frost in the walk-in fridges. They're drawn in grays and tinted by each material's color, so the freezer's cabinets read as steel. Every textured surface takes its texture position from where it is in the world, so textures repeat by size and line up across pieces, and a shut secret wall still can't be told from the walls around it. Counters get a rounded top edge and a toe kick, cabinet walls get crown trim, floating shelves get brackets at their ends, ladders get round rails with knotted twine rungs, and doors get framed side rails. It's looks only: colliders, the map, ladders and pathfinding are built the same way in both looks (a test compares them on every level). The kitchen's look is picked when a level loads, so changing Graphics mid-level changes it on the next level (Settings says so); the textures are in `src/levels/textures.js`, and the Level Builder's 3D view follows the setting too. In Models the hazards get details too (stove knobs, oven window frames, a freezer seam on fridges, a mixing bowl above the mixer's blades, a chrome rim and lever on toaster pads, and clamps on pressure-cooker lids that rattle with them); every warning and on/off look stays the same. **Shadows** (off to start, Models only; Simple greys it out but remembers it) has enemies, the boss and pickups cast shadows onto floors, shelves and counters from the main light, using one 1024 px shadow map that follows you and is redrawn every other frame (`src/game/shadows.js`, numbers in `CONFIG.shadows`). Guns, flames and warnings never cast or get shadows, turning it off removes the shadow map entirely, and the Level Builder's 3D view never has shadows. **Show FPS** puts a small frames-per-second number under your coins, updated twice a second (hidden in the Level Builder). Settings' **Reset to defaults** resets all three. The numbers are in `looks` in `src/config.js`.

**Show stats.** Turn on "Show stats" in Settings to see a label over every enemy and boss you've hit: its name, a health bar with its health as numbers (like "43 / 70") and what its attack does. Bars only show for enemies within 40 m that you can see, the nearest 12 first. Every hit also shows a damage number that rises and fades: all of one shot's damage to one enemy adds up into one number (a shotgun blast is one), gold for a center hit, red for a kill, white otherwise. Damage from burners, ovens, mixers, icicles and pressure cookers to enemies you lure in shows in orange, added up every half second. The **Stats** button on the main menu works with the toggle off: it starts with what you carry (your 2 guns and the rolling pin smack, with its key and upgrade level), then lists every gun (damage, fire rate, magazine, reserve, reload, range, and accuracy standing and moving, with your upgrades, or marked Not owned), your armor, Cherry Bombs, max health, walk speed and Dash cooldown, and every enemy and boss with its health, speed and attacks. The numbers are in `stats` in `src/config.js`.

**Doors.** A `D` goes in a 1-cell gap with a wall on both sides (left and right, or above and below) and plain floor at the same height on the two open sides. It slides up when you get within `openDistance` (4 m) and slides back down `closeDelay` (3 s) after you leave, both in the `doors` section of `src/config.js`. It never closes on you or an enemy standing in the doorway. A closed door blocks you, shots, crumbs, blasts and enemy sight. Enemies can't open doors, so pathfinding, the reachability check and the trap check treat a door as open for you and shut for enemies. A custom level can set its own timing with a `doors: open 4, close 3` line under the par line (meters, then seconds, within the config's limits); the main levels always use the config. Put `w` in the looks grid on a door into a walk-in fridge to give it the fridge look.

All hazard numbers (burner timing and damage, oven heat, fridge slowdown, mixer, grease and ice grip, cooker blast, frost vent timing and slow, icicle timing and damage) are in the `hazards` section of `src/config.js`. Hazards hurt enemies too, so you can lure them in.

Run `npm run check-levels` after editing. It reports problems with line and column: unknown symbols, holes in the outer wall, a bad heights grid, a ladder with no higher cell next to it, a ramp or stairs that bends, has no lower and higher end, or is too steep or too short (with how many cells it needs), a bad looks grid (including `w`, `g` or `e` off the floor and fridge walls with no fridge floor), a missing or bad par line, a door that isn't in a 1-cell gap between walls or a bad doors line, a recipe or exit you can't reach (walking, jumping, ladders or toaster pads), traps (places you can fall into but can't get back out of to the recipe and exit), more than one boss, a boss platform smaller than 6×6 or without the recipe on it, more than one placed donut, and more than 40 frost vents or 40 icicles. There's no limit on how many of each enemy a level has; over 100 enemies gets a note (it might run slow on a Chromebook), never a failure. To add a level, copy a map file, add it to `src/levels/index.js` and add it to its world in the `worlds` section of `src/config.js`.

### Level Builder
You can also make levels in the game: **Main Menu → Level Builder**.
- **New Level** starts a playable 40×30 room. You can resize it from 10×10 up to 60×60.
- **Painting:** paint pieces, floor heights and looks on a top-down grid. Left click or drag paints, right click erases, the wheel zooms, and Space or the middle button pans. Undo and Redo work too (Ctrl+Z / Ctrl+Y).
- **Help:** the Help button in the top bar opens short how-to pages, one per topic (walls and floors, heights, ramps and stairs, ladders, toaster pads, walls you launch over, fridges and freezers, stoves and ovens, hazards, doors, keys, secrets, shelves and layers, checkpoints, the recipe and exit, boss arenas, themes, templates, testing, saving and publishing). Their numbers come from `src/config.js`. Esc, Close or a click outside closes it. The pages are in `src/builder/help.js`.
- **Templates:** the Templates tab has ready-made pieces to stamp: a walk-in fridge room, a freezer room, a recipe room with toaster walls, a staircase with a landing, a locked door with its key, a secret room (with a switch), a floating shelf (with stairs up) and a boss arena. Pick one and a see-through copy follows the mouse, outlined green where it fits and red where it would go off the grid; R or Turn turns it a quarter turn. A click stamps it, replacing what's under it (pieces, heights and looks), and one Undo takes the whole stamp away. A start, exit, recipe or boss in a template moves the one already in the level. A secret room uses the next free secret number. The floating shelf's shelf part goes on the first shelf, adding one if there's none (and room for it). Templates go on the Floor, so the tab is off while you edit a shelf or layer. Each one passes the level checker on its own in all 4 turns. They're in `src/builder/templates.js`: small grids in the map letters, where `~` leaves a cell as it is.
- **Delete tool:** the Delete button above the palette clears every cell you click or drag over back to plain floor (piece, height and look). It stays on, highlighted, until you pick something in the palette.
- **Shelves (layers):** the bar over the grid picks what you edit: **Floor**, or a shelf or layer by its place in the stack (up to 3 shelves and layers together; `maxLayers` in `src/config.js`, and the checker flags more). **+ Add shelf** adds an empty shelf above the others and **+ Add layer** a layer with no board (see Layers with no board); **Move up** and **Move down** swap the one you're editing with its neighbor; **Remove shelf** (or **Remove layer**) asks first, then takes it away with everything on it (shelves above move down a slot). While you edit a shelf:
  - the floor shows faded underneath, and each shelf cell has a light outline;
  - the palette only lists what can go on a shelf (no bosses);
  - a new shelf cell starts at the lowest height that leaves room to walk under it (2 steps, 4 m, over what's below); use the Heights tab to raise it;
  - the Delete tool and right click take a shelf cell away completely (no shelf there); to clear just an item and keep the shelf, paint Floor over it;
  - Place switch puts a secret's switch on the shelf.
  On the floor, a blue corner stripe marks each cell with a shelf above it. Hovering a cell lists everything stacked there (`Floor: … · Shelf 1: …`). A problem on a shelf says which shelf, and clicking it takes you there.
- **3D view:** next to the grid, the level built the same way the game builds it (no ceiling). It updates half a second after you stop painting; drag to spin, wheel to zoom, and the cell under your mouse glows. Things on shelves show at the shelf's height, and while you edit a shelf the shelves above it are hidden so you can see it. Hide 3D gives the grid more room. It's freed from memory whenever you leave the editor or go to Test Play.
- **Theme:** the Theme dropdown in the top bar picks the Kitchen, Freezer or Santa's Toy Shop look (in the Toy Shop the palette shows the Christmas names) (it writes the `theme:` line). The 3D view shows it straight away.
- **Door timing:** when the map has a door, the top bar shows Doors open at (meters) and close after (seconds) for this level. Leaving them at 4 and 3 uses the normal timing.
- **Secrets:** picking Secret wall or Secret Stash (or having a secret in the map) shows the Secrets panel under the tip. It says how many secrets the level has; pick which number (1-9) the Secret wall paints. Every secret opens by walking into it, two shots or a Cherry Bomb; to give one a switch too, use Place switch, then click a plain floor cell (Remove switch takes it away). The grid shows each switch as a bottle cap with its number. The builder writes the `secret` lines for you.
- **Checks:** the same checks as `npm run check-levels` run as you build. Problems are listed and outlined on the grid. More than 100 enemies shows a yellow warning that never blocks anything.
- **Test Play** plays the level right away with your shop gear.
- **Coins:** Zane's Levels give coins like a main level: enemy and boss drops (kept when you die) and the par bonus, shown on their Level Complete screen. Secret stash coin piles and gifts stay main-levels-only. Levels you build yourself, and Test Play, give no coins, so they can't be used to farm them; that includes a copy of one of Zane's Levels. Which kinds pay is `customCoins` in `src/config.js`. No custom level changes your level progress.
- **Saving:** levels are saved in your browser, each under its own hidden id, so two levels can share a name.
- **Sharing:**
  - Copy Map Text and Paste Map Text share a level as text.
  - Download saves a `.txt` file in the same format as the real level files, with a safe file name.
  - Load opens one back up.
- **Zane's Levels:** approved levels go in `src/levels/custom/` and show up for everyone in the Level Builder menu. `npm run check-levels` checks them too. A file there that can't be read is shown as broken instead of crashing the game.
- **Publishing:** with a Publisher Key saved (the Publisher Key box at the bottom of the Level Builder's menu), the editor has a Publish button and Zane's Levels rows have Unpublish. Publish saves the level straight into `src/levels/custom/` on `main`, and it shows up for everyone after the site redeploys (a few minutes).
  - The key is a fine grained GitHub token for this repo only, with **Contents: Read and write** (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens).
  - It's saved only in your browser and only sent to `api.github.com`. Forget Key removes it.
  - The deploy runs `npm run check-levels` first, so a broken level never goes live: the site keeps the last good version until it's fixed.

## Sandbox

**Main Menu → Sandbox** opens the test kitchen (`src/levels/sandbox.txt`, not in any world): a big open floor, a counter with a ladder and stairs, a door, a locked closet with its key, a stove, mixer, pressure cooker, frost vent, icicle, toaster pad, fridge floor, grease and ice, and a raised boss platform. It runs as a custom level that never pays (`customCoins.sandbox` is false), so there are no coins, progress, gifts or Secret Stash coins there. Press **B** (rebindable: "Sandbox menu") to pause and open the Sandbox menu:
- **Spawn** any of the 14 enemies (a Sprinkle Swarm is its whole group), 1 to 10 at a time, awake or asleep. They appear side by side about 6 m in front of you, on the nearest open floor.
- **Boss:** put the Burnt Loaf or the Frozen Fruitcake on the boss platform (one at a time; a new one replaces the old). Its fight starts when you step onto the platform. The platform's spot comes from a `boss spot:` line that only the Sandbox's own map may have.
- **Clear enemies**, **Refill** (health, ammo and 3 Cherry Bombs; the Sandbox has its own bomb count) and **Can't die** (hits show, but your health stays full).
- **Guns:** carry any 2 of the 12, owned or not, with no upgrades. Your owned guns and your main-game pick don't change, and dying keeps the Sandbox pick.

Leaving (Main Menu) clears everything and turns Can't die and the gun pick off. The numbers are in `CONFIG.sandbox`.

### Edit Numbers

The **Edit Numbers** screen (Sandbox menu → Edit numbers, or Level Builder → Edit Numbers) changes the game's numbers for the Sandbox and your custom levels, never the main game or the shop. Pick a group (Guns, Enemies, Bosses, Hazards, Doors) and a thing, then drag its sliders; each row shows the normal value and has a button to put it back. Edited numbers are kept in **sets** (up to 20): New, Copy, rename and Delete them, and pick one as **Active** (or none). The active set's numbers are written into the game whenever the Sandbox or a custom level starts, and the normal numbers come back the moment you start a main level, so the main game always plays as normal. Closing the screen in the Sandbox applies your edits right away. Every enemy also gets its own **notice distance** (normally the shared 5 m).

What can change, and how far, is one allow-list (`src/game/editLimits.js`): most numbers go from 0.25× to 4× of normal, but warnings and wind-ups can only get longer (1× to 4×), knockback never goes up, enemy speeds and fast attacks go to 2× at most, hazard reach 1.5×, slows stay between 0.1 and 1, shares and chances at most 1, counts that add enemies and effect limits (Chromebook speed) only go down, enemy sizes go 0.5× to 2× but never past 1.8 m wide or 3.4 m tall (they still fit doorways and shelf gaps), boss sizes and reach only shrink, and doors stay within the custom-level door limits. Pairs stay in order (an enemy's closest distance stays under its farthest), and a hazard's cycle always keeps room for its warning. Prices, coins, drops and anything that shapes the map can't be edited. **Zane's Levels pay no coins while a set is active** (the HUD says "Workshop on"), and Reset Progress turns off the active set but keeps your saved sets. Sets are saved under `doughm.workshop.v1`; the logic is in `src/game/edits.js` and the screen in `src/ui/editsScreen.js`.

### Gun Workshop

The **Gun Workshop** (Sandbox menu or Level Builder menu) makes up to 12 custom guns. Each one is a base gun (any of the 12) with its own name (up to 20 letters), one of 10 colors and its own numbers: the same sliders and limits as the number editor's gun numbers (the croissant has no magazine slider, since how many you hold is its own limit). A custom gun plays exactly like its base (`stats.id` stays the base's id, so every gun-specific behavior carries over) and wears its base's model in its color. It has no upgrades, is never in the shop, is never owned, and is never saved as your main-game pick.

- **Sandbox:** your custom guns are in the Sandbox menu's gun lists (`ws:<id>`).
- **Custom levels:** Level settings has a **Custom guns** field that adds up to 4 of them. Each one's recipe is copied into the level as a line above the map, like `gun: Spicy Popper; base pistol; color red; damage 30` (each number is a config name of the base gun), so the level carries its guns when it's shared or published. They show on that level's gun pick next to your owned guns (`lv:<n>`), for that level only.
- **Checks:** a `gun:` line with an unknown base, color or number, or a value that isn't a number, is an error; numbers outside the limits are clamped when the level loads; a level can have at most 4.
- **Coins:** Zane's Levels pay no coins while you carry a custom gun.

Custom guns are saved under `doughm.workshop.v1` with the edit sets (`src/game/customGuns.js`); the recipe format and limits are in `src/game/gunRecipe.js` and the screen in `src/ui/gunWorkshop.js`.

### Enemy Workshop

The **Enemy Workshop** (Sandbox menu or Level Builder menu) makes up to 24 custom enemies. Each one is a base (any of the 14 map enemies; the Sprinkle Swarm counts as one, with its group size as a number) with its own name, one of 10 colors and its own numbers, using the number editor's enemy sliders and limits plus a **notice distance** (how close you get before it wakes; normal is the usual wake distance). It acts exactly like its base (same AI, same attacks), so it's never dumber. Warnings and wind-ups can only get longer, speed goes up to 2×, and its size stays small enough to fit through a doorway (at most 1.8 m wide and 3.4 m tall). Bosses can't be bases.

- **Looks:** its base's model (Models) or shapes (Simple), tinted in its color and scaled to its size. Attack warnings keep their normal colors.
- **Sandbox:** your custom enemies are in the spawn list (`ce:<id>`).
- **Custom levels:** the palette's **Custom enemies** section lists your saved ones and the level's own. Placing one gives it the next free symbol of `@ % & + ? ^ ~ !` (up to 8 kinds in a level) and writes its recipe above the map, like `enemy @: Spicy Loaf; base staleLoaf; color red; health 300`, so the level loads from its file alone.
- **Checks:** a symbol on the map with no `enemy` line, a line whose symbol isn't on the map, a symbol with two lines, and an unknown base, color or number are errors; numbers outside the limits are clamped when the level loads.
- **Coins:** custom enemies never drop coins or donuts, and a level with any pays no coins.

Custom enemies are saved under `doughm.workshop.v1` as `enemies` (`src/game/customEnemies.js`); the recipe format and limits are in `src/game/enemyRecipe.js` and the screen in `src/ui/enemyWorkshop.js`.
## Develop
```bash
npm install
npm run dev
```

`npm run build` outputs to `dist/`. Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

### Tests
After `npm run build`, `npm test` runs the whole Playwright suite in `tests/`, and `npm run test:smoke` runs the quick smoke test (every level loads, you can move, shoot and get hit). Every pull request runs `npm run check-levels`, `npm run build` and the whole suite on GitHub (`.github/workflows/tests.yml`). See `tests/README.md` for how the tests work.

**The fight bot.** `npm run build`, then `npm run fight-bot` plays every main level 5 times like an average player and prints a table per level: how often it killed every enemy (bosses aside), deaths, health lost and time. It walks the level with its own flow field, fights from where it can see the enemy while strafing, aims at a random spot around the enemy so about half its shots miss, reacts to attack warnings only 70% of the time and 0.4 s late, takes donuts when hurt, respawns at checkpoints and gives up after 10 minutes of game time. If it's stuck for 3 s it's moved one cell on ("assists"). Settings: `BOT_LEVELS=1,2`, `BOT_RUNS=5`, `BOT_PISTOL=1` (pistol only; otherwise Level 1 is the pistol, Levels 2–3 carry the Sprinkle Shotgun + Whisk Blaster, and Levels 4–6 the Whisk Blaster with the pistol and a health and an armor upgrade), `BOT_OUT=file.json`, `BOT_GUN=mortar` (carry that gun with the pistol) or `BOT_GUN=shotgun,whisk` (carry that pair, switching to whichever fits the distance), both with the gun bench's distances and aim rules. The bot also uses the rolling pin smack like a person: only on a target in reach (never a Yeast Bomb) when its gun is the pistol, reloading or empty, skipping a quarter of its chances and pressing late a quarter of the time. It counts its smacks. Use it before and after changing a level's enemies to see whether it got harder.

**The gun bench.** `npm run build`, then `npm run gun-bench` plays every gun (all 12) in 9 setups, unupgraded and fully upgraded (every gun upgrade at level 3), 10 seeded runs each, and saves the results in `bench-results/`. `node scripts/gunBench/table.js` prints them as tables. `node scripts/gunBench/goals.js` checks them against the retune goals (PLAN.md, Step 20 part 2) and lists every goal that fails. `node scripts/gunBench/pairGoals.js <single folder> <pair folder> [smack folder]` checks the Step 20 part 3 goals: no pair is fastest (10% better than the next) in more than 2 of the 6 general setups, and smack only is never fastest and no better than the median gun. The setups (`scripts/gunBench/setups.js`) are 4 charging fights (a crowd of 8, a hallway of 6, a Stale Loaf, and 3 waves of 10 with no ammo pickups), both bosses, and 3 job setups: long range (Crumb Spitters 25–35 m away), around the corner (spitters past an L-shaped wall) and over the cover (spitters behind a 4 m counter you can't see over). In the job setups the bot stands still; the spitters sleep and walk short tracks until a hit wakes them, then the game's own spitter takes over. The bot misses about half its shots, clicks about 6 times a second, uses each gun at its own best distance (`scripts/gunBench/aim.js`, with a bounce shot for the Cookie Cutter and lobbing for the Mortar and Gumdrop), reacts to warnings 70% of the time and 0.4 s late, and carries a backup Pistol for when the gun runs out. It smacks with the rolling pin like the fight bot does. In a job setup, a gun that does no damage in its first run is recorded as "can't reach" with no more runs. Settings: `BENCH_GUNS=pistol,sniper`, `BENCH_PAIRS=shotgun+whisk,baguette+zapper` (carry 2 guns instead and switch by distance; the names in the results are the pair), `BENCH_SMACK=1` (no guns: walk in and smack only), `BENCH_DIR=folder` (save there instead of `bench-results/`), `BENCH_SETUPS=crowd,corner`, `BENCH_RUNS=10`, `BENCH_UPGRADES=0|max|both`, `BENCH_CAP=10` (a shorter time cap), `BENCH_OUT=file.json`, `BENCH_WORKERS=2`. The game runs without drawing, as fast as it can: the whole bench takes about 25 minutes on 2 workers.

## Code layout
| File | What it does |
| --- | --- |
| `src/config.js` | **All game numbers**: movement, health, guns, shop prices, upgrades, armor, enemy stats, level sizes, HUD timings, drops. |
| `src/input/actions.js` | **All player controls.** Add an entry and it appears in the Settings menu. |
| `src/input/settings.js` | Key bindings, sensitivity and scope mode (hold or toggle), saved to `localStorage`. Rebinding to a used key swaps the two. |
| `src/input/input.js` | Keyboard/mouse state. Gameplay asks `input.isDown('jump')` / `input.pressed('shoot')`, never raw keys. |
| `src/game/game.js` | The game: level loading, fixed-step loop, shooting and splash damage, armor, recipe, checkpoints, exit, death and respawn. |
| `src/game/pathfinding.js` | Flow fields so enemies follow you around walls, through doorways, up ramps and stairs, up ladders and off toaster pads. Every move costs the time it really takes, so enemies pick the quickest way. |
| `src/game/doors.js` | Doors: opening when you come close, closing after a delay (never on someone in the doorway), and telling pathfinding when they change. |
| `src/game/hazards.js` | Hazards: stove burners, ovens, walk-in fridges, mixers, grease, pressure cookers, ice, frost vents and icicles. |
| `src/levels/navigation.js` | Which cells you and enemies can move between (walk, ramps, drops, jumps, ladders, toaster pads). Shared with the level checker. |
| `src/game/gunRecipe.js`, `src/game/customGuns.js`, `src/ui/gunWorkshop.js` | The Gun Workshop: custom gun recipes (the `gun:` level line and its limits), your saved custom guns, and the screen. |
| `src/game/enemyRecipe.js`, `src/game/customEnemies.js`, `src/ui/enemyWorkshop.js` | The Enemy Workshop: custom enemy recipes (the `enemy X:` level line, its symbols and limits), your saved custom enemies, and the screen. |
| `src/game/editLimits.js`, `src/game/edits.js`, `src/ui/editsScreen.js` | The number editor: which numbers can change and how far, the saved edit sets and when they apply (Sandbox and custom levels only), and the Edit Numbers screen. |
| `src/levels/sandbox.txt` | The Sandbox's test kitchen (Main Menu → Sandbox); the only map that may have a `boss spot:` line. |
| `src/game/progress.js` | Saves your progress: unlocked worlds, your level in each, and the world you played last (older saves move over to World 1). |
| `src/game/guns.js` | The 2 guns you carry: view models, fire timing, magazines, spare ammo and reloading, switching, muzzle flash, sliding to the middle while scoped, and the rolling pin's swing. |
| `src/game/rockets.js` | Baguette Launcher shots and their blasts. |
| `src/game/bombs.js` | Thrown Cherry Bombs: the arc, bounces, the sparking fuse and the pop. |
| `src/game/shots.js` | Flying shots for every gun but the Baguette Launcher, including bouncing Cookie Cutter discs. |
| `src/game/splats.js`, `src/game/particles.js` | Splats on walls, floors and enemies, and burst bits; they fade and are capped. |
| `src/game/effectLooks.js`, `src/game/instancePool.js` | Shot, splat and burst looks as pooled Babylon instances (one draw call per look). |
| `src/game/shop.js` | Shop prices and purchases (guns, upgrades, armor, the Rolling Pin upgrade, your 2-gun pick), saved to `localStorage`. |
| `src/game/enemies.js` | Every enemy (Moldy Dough, Crumb Spitter, Yeast Bomb, Stale Loaf, sprinkles, Cream Puff, Pretzel Roller, Waffle Guard, Sourdough Starter, Popcorn Kernel, Cinnamon Swirl, Ice Cream Scoop, Jelly Bouncer, Fortune Cookie and its shards): looks, waking up, chasing, attacks, flying. |
| `src/game/boss.js` | What every boss shares: its platform, starting the fight, health bar, damage, phase 2, walking, picking attacks, contact damage and resetting when you die. |
| `src/game/bosses/` | One file per boss with its look and attacks: `burntLoaf.js` (rolling pins, shockwave slams, calling Moldy Dough) and `fruitcake.js` (fruit lobs with landing markers, frost slams and patches, calling a Sprinkle Swarm). Their numbers are in the `boss` and `fruitcake` sections of `src/config.js`. |
| `src/game/projectiles.js` | Crumbs spat by Crumb Spitters. |
| `src/game/zaps.js` | Toaster Zapper: where a zap jumps, and its pooled crackle lines. |
| `src/game/burns.js` | Chili Pepper Popper burns: timers, ticks and spreading. |
| `src/game/croissants.js` | Croissant Boomerang throws: out, back and caught. |
| `src/game/gumdrops.js` | Gumdrop Mine Layer mines: sticking, arming, triggers and the no-stacking rule. |
| `src/game/mortars.js` | Marshmallow Mortar shells: the exact arc and the landing rings. |
| `src/game/puddles.js` | Ice Cream Scoop puddles: slippery patches that fade (pooled, at most 6). |
| `scripts/fightBot/` | The fight bot (`npm run fight-bot`): plays the main levels like an average player who misses a lot, to see how hard they are. Not part of `npm test`. |
| `scripts/gunBench/` | The gun bench (`npm run gun-bench`): every gun in 9 setups, to compare them; `table.js` prints the results. Not part of `npm test`. |
| `src/game/pickups.js` | Coins, healing donuts, ammo, Cherry Bombs, cookie-cutter keys and a Secret Stash's coin pile and gift box. |
| `src/game/secrets.js` | Secret walls: opening by walking into them, a second shot (the first shows the crack), a Cherry Bomb or a switch, sinking, and staying open after a death. |
| `src/game/cutters.js` | The cookie-cutter shapes (red heart, blue star, yellow gingerbread man) for keys and locked doors. |
| `src/game/wallet.js` | Coin total, saved to `localStorage`. |
| `src/player/playerController.js` | First-person movement: velocity, gravity, ground check, jump, stepping up small ledges, walking slopes, sliding off steep ones, ladders (grab from the foot, climb up and down, step off the top, jump or dash off), toaster launches, dashing. |
| `src/physics/collision.js` | Box collision and ray tests. No Babylon dependency. |
| `src/levels/` | Level maps, the map parser and checker, and the level builder. |
| `src/levels/custom/` | Zane's Levels: approved custom levels, shown in the Level Builder menu. |
| `src/builder/` | The Level Builder: the grid editor (`builder.js`), map text reading and writing (`mapText.js`), the checks on the grid (`checks.js`), saving custom levels in the browser (`customLevels.js`) publishing to GitHub (`publisher.js`) and the live 3D view (`preview3d.js`). |
| `src/ui/menu.js`, `src/ui/hud.js` | Start/pause, death, shop, gun pick, level complete, win, settings and Stats screens; the HUD with goal, health, armor, ammo, bombs, hit marker and damage direction. |
| `src/game/looks/` | Step 22 models (the bosses' are in `src/game/bosses/`, built by `bossModel.js`): `recipes.js` (what each enemy model is made of), `gunRecipes.js` (the guns, oven mitts and rolling pin), `pickupRecipes.js` (the pickups), `build.js` (merges recipes into instanced template meshes, and faces), `motion.js` (hop, squish, stretch, splat). |
| `src/ui/stats.js`, `src/game/enemyInfo.js` | Show stats: pooled health bars and damage numbers over enemies, and each enemy's name and attack text from the config. |
