# Doughm audit

A blunt check of the whole game, from the latest `main`. No game code was changed.

## Summary

**Overall: 6 out of 10.** The parts are strong: 12 guns, 14 enemies, great warnings, smooth movement and a level builder most games don't have. What holds it back is that the game is silent, the difficulty goes up and then falls off a cliff, every level is the same big box, and a few real bugs hurt you unfairly.

**Top 5 fixes**
1. Enemies bite you from the top of a counter while you're on the floor below (FIX 2).
2. The game freezes if you die, open the Shop, press Main Menu, then Cancel and Resume (FIX 3).
3. "Restart this world" wipes your place in the world with one click and no "are you sure?" (FIX 4).
4. The first Help topic in the Level Builder can't be clicked, and trying adds a shelf to your level (FIX 5).
5. World 2 starts far easier than World 1 ends, and its boss is easier too (FIX 11).

**Top 5 adds**
1. Sound effects (ADD 1). The biggest upgrade the game can get.
2. Best times and medals for each level (ADD 2).
3. Kill streak bonuses (ADD 3).
4. A gun tasting before you buy (ADD 4).
5. An endless "Rush Hour" mode (ADD 5).

## How sure am I?

- **Played**: I ran the real game with a bot or a script and measured what happened.
- **Looked**: I took screenshots and looked at them.
- **Read**: I only read the code or the map.

What I could **not** check:
- I had no real Chromebook, so there's no true FPS number here. Speed is measured by the work the game does, including with the processor slowed 4 times.
- Nobody played it by hand. "Fun" ratings are my judgment from the bots, maps and screenshots, so trust your own hands over mine.
- I never got the World Cleared, You Win and gift screens on screen. I only read their code.
- The boss bots are rough. Use them to compare bosses, not as your real odds.

Already fine: the build, the level checker (all levels, no traps) and the smoke test all pass.

## Ratings

### Movement

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Walking | 8 | 5.75 m a second, quick and steady | Played |
| Jumping | 9 | 2.3 m high, and it forgives a slightly early or late press | Played, Read |
| Dash | 8 | About 6 m in a blink, once per jump, clear ready light | Played |
| Ladders | 7 | Climbing 6 m took about 2 seconds and just works, but it's a pause in the action | Played |
| Toaster pads | 7 | Launched me 8.8 m, close to the 9 m promised. Only Levels 2, 3 and 6 use them | Played, Read |
| Floating shelves | 5 | Only Levels 2 and 3 have a small one, and enemies on top can bite you through it | Played, Read |

### Guns and combat

Times are for a bot that misses a lot, with no upgrades.

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Pistol | 7 | Fair starter with endless ammo. Clears a crowd in 11 s | Played |
| Sprinkle Shotgun | 9 | Cheap (30) and does what it promises. The top boss gun when maxed | Played |
| Whisk Blaster | 8 | The safe pick: good at almost everything for 40 coins | Played |
| Baguette Launcher | 8 | Clears a crowd in 3 s, but the blast hurts you up close | Played |
| Frosting Thrower | 5 | Barely better than the pistol. The slow is its only point | Played |
| Piping Bag Sniper | 6 | Good far away, but dries up fast in long fights | Played |
| Cookie Cutter Launcher | 4 | Costs 70, yet loses to the pistol nearly everywhere except around corners | Played |
| Toaster Zapper | 9 | Best all-rounder for groups and at range | Played |
| Chili Pepper Popper | 8 | Strong against crowds and tough enemies | Played |
| Croissant Boomerang | 6 | Never runs out, but it's weak on bosses and can't reach far | Played |
| Gumdrop Mine Layer | 7 | Clears a crowd in 3.5 s, a fun different style | Played |
| Marshmallow Mortar | 3 | Costs the most (75). Lost every hallway fight, even 3 of 6 when maxed | Played |
| Rolling pin smack | 8 | Always there when you're out of ammo | Played by the bot |
| Cherry Bombs | 7 | Clear count and throw meter. Most players will forget them | Read |
| Aiming | 8 | Gold crosshair on center hits, and it opens up when you move | Looked, Read |
| Reloading | 7 | Clear ring around the crosshair. No sound to tell you it's done | Looked, Read |
| Switching guns | 4 | Scrolling flips guns wildly, and slow guns lock your other gun too | Played |

### Enemies

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Moldy Dough | 4 | Good basic enemy, ruined by biting from counters above you | Played |
| Crumb Spitter | 7 | Simple and fair ranged enemy | Played by the bot |
| Yeast Bomb | 8 | You can pop it early for a payoff | Played by the bot |
| Stale Loaf | 6 | Good slow tank, same bite-from-above bug | Played |
| Sprinkle Swarm | 8 | Makes splash guns feel great | Played by the bot, Looked |
| Cream Puff | 7 | Makes you look up. Clear wobble before it dives | Played by the bot |
| Pretzel Roller | 8 | Coils, then rolls straight. Very readable | Played by the bot |
| Waffle Guard | 6 | The shield makes you move, but same bite-from-above bug | Played |
| Sourdough Starter | 7 | Makes you pick a target first, and can't be farmed | Read, Looked |
| Popcorn Kernel | 7 | Shoot it first or jump the kernels | Read, Looked |
| Cinnamon Swirl | 5 | Good attack, but it honestly looks like a poop emoji | Looked, Read |
| Ice Cream Scoop | 7 | Pink ring shows where it lobs. Only in World 2 | Read |
| Jelly Donut Bouncer | 8 | The red ring is a great warning | Read, Looked |
| Fortune Cookie | 7 | Splitting into 3 is a nice surprise | Read, Looked |
| The Burnt Loaf | 6 | Three clear attacks, but it kills fast and has a cheap spot to beat it from | Played |
| The Frozen Fruitcake | 5 | Fun ideas, but too easy for the last boss, and it's over in 16 to 30 s | Played |

### Hazards, pickups and secrets

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Hazards | 8 | Lots of kinds, clear warnings, and they hurt enemies too | Read, Looked |
| Pickups | 7 | Easy to spot. Silent, so picking things up feels flat | Looked, Read |
| Secrets | 8 | 9 in total, with good hints and a real prize | Read |
| Doors and keys | 7 | Shut doors do block bites. Each key level is one key, one door | Played, Read |
| Checkpoints | 7 | Fair spacing (2 to 3 in most levels) | Read, Looked |

### Levels

"Bot" is the fight bot with the guns you'd own by then, 5 runs each. It skips the bosses.

| Level | Score | Layout, flow, difficulty and fun | How I checked |
| --- | --- | --- | --- |
| 1 The Kitchen Floor | 6 | Open and easy to read, but it throws 12 of the 14 enemy kinds at a new player. Bot: 1.4 deaths | Played, Looked, Read |
| 2 The Counters | 6 | Good climbing and a key hunt. The bite-from-above bug hits hardest here. Bot: 1.6 deaths, 0 of 5 finished in 10 minutes | Played, Read |
| 3 The Top Shelves | 7 | The best layout: real height, 3 secrets and a boss on top. A big jump in difficulty. Bot: 8.6 deaths | Played, Looked, Read |
| 4 Freezer Door | 5 | Flat and far too easy after Level 3. Bot: 0 deaths, about 27 health lost | Played, Looked, Read |
| 5 Ice Cream Aisle | 5 | The aisles are a good idea, but still no danger. Bot: 0 deaths, about 39 health lost | Played, Looked, Read |
| 6 The Deep Freeze | 7 | Good mix of heights, ice and tough groups. Bot: 1 death | Played, Looked, Read |

All 6 levels are the same 40 by 30 rectangle. That's the biggest reason they blur together.

### Shop, coins and difficulty

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Shop | 7 | Clear, but no compare, and you can't try a gun first | Looked |
| Upgrade prices | 7 | 10, 20, 35 is simple and fair. 325 to max one gun is a good long goal | Read, worked out |
| Coins | 6 | About 1,270 for playing all 6 levels once (enemies, par and secrets). Good for one pair of guns, but custom levels can be farmed | Worked out, Played |
| Difficulty curve | 3 | Goes easy, medium, very hard, very easy, very easy, medium | Played |

Your goal is to die and shop 2 or 3 times before beating Level 3. The bot died about 12 times in Levels 1 to 3, before counting the boss. It's a clumsy player and the bite bug adds to it, but Level 3 looks harder than your goal.

### Screens

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Main Menu | 6 | Works, but it's a plain gray box. No logo or bakery feel | Looked |
| Pick screen | 6 | Clear 1 and 2 badges, but just names: no picture or numbers | Looked |
| HUD | 8 | Everything you need, easy to read | Looked |
| Death screen | 5 | Clean, but doesn't say what killed you, and leads to the freeze bug | Played, Looked |
| Settings | 7 | Every key can change. No volume, since there's no sound | Looked |
| Stats | 7 | Very complete, but a long wall of numbers | Looked |
| World Select | 6 | Clear. You can't pick a single level to replay | Looked |
| End of level screens | 7 | Good recap of time, secrets and coins | Looked (Level Complete), Read (the others) |

### Level Builder

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Editor | 8 | Really powerful: undo, templates, live checks | Looked, Played |
| 3D preview | 8 | Updates next to the map and makes heights easy to see | Looked |
| Help | 5 | Great pages, but a button covers the first topic | Played |
| Publishing | 7 | Clear error messages, and the key only goes to GitHub. I didn't publish anything | Read |
| Workshops and Edit Numbers | 7 | Loads of power, a bit bare looking | Looked |
| Zane's Levels | 5 | Fun ideas, but 6 of 8 have no checkpoint and "My Level" is just a boss in an empty room | Read, Played |

### Looks, sound, speed and code

| What | Score | Why | How I checked |
| --- | --- | --- | --- |
| Enemy and gun looks | 8 | Full of character. The angry faces are the best part | Looked |
| Level looks | 5 | Lots of the same brown cabinets and gray walls. World 2 is mostly one gray blue | Looked |
| Sound | 1 | There isn't any | Read (no sound code at all) |
| Speed in the main levels | 7 | Light: under 175 draws a frame from the start of the levels I measured, and a normal step takes about 3 ms with the processor slowed 4 times. Memory stays steady | Played |
| Speed in huge custom levels | 4 | Level 7 (100 enemies) takes about 23 ms a step when slowed 4 times. Over 16.7 ms means dropped frames | Played |
| Loading | 6 | One 2 MB file (about 520 KB to download) before the menu shows | Measured |
| Code | 6 | Well explained and settings are in one place, but 4 files are over 1,600 lines | Read |
| Tests | 8 | 205 tests and good bots. Missed the bugs below, and nothing plays the boss fights in the levels | Read |

## Fix list

First come the holiday leftovers and the broken things, then the rest from the lowest rating up. **Proven** means I made it happen in the running game.

### Holiday leftovers

**FIX 1. Leftover "holiday skin" spots** (done, Step 27) (small)
- What: the removal itself was clean, and PLAN.md and the README have nothing left. What's still there is older prep code:
  - an unused `hat` spot on every enemy in `src/game/looks/recipes.js`, plus comments about holiday skins and "Step 24"
  - the code that builds those spots in `src/game/looks/build.js` and `src/game/enemies.js` (`e.hat`)
  - comments in `src/game/looks/gunRecipes.js` and `src/game/looks/pickupRecipes.js`
  - the "holiday skins" test and two hat checks in `tests/looks.spec.js`
- Why it matters: it's dead code for something you dropped.
- Fix: delete the spots, comments and those checks. Keep any test parts that check the normal looks.

### Broken

**FIX 2. Enemies bite through height** (done, Step 28) (small, proven)
- What: Moldy Dough, Stale Loaves and Waffle Guards at a counter's edge hit you on the floor 6 to 16 m below. They also hit through Level 3's floating shelf.
- Why it matters: you lose health to something you can't see or reach. Moldy Dough was the top damage dealer on the bot in Level 2.
- Fix: `reachable()` in `src/game/enemies.js` only checks that you're not too high. Add a "not too far below" limit and a clear path check, plus a test. Then rerun the fight bot, since Levels 2 and 3 will get easier.

**FIX 3. Frozen game after dying** (done, Step 27) (small, proven)
- What: die, open the Shop, press Main Menu, press Cancel, then Resume. The menu hides, but nothing moves.
- Why it matters: it looks like a crash.
- Fix: in `src/ui/menu.js`, Cancel should go back to the screen you came from.

**FIX 4. "Restart this world" has no "are you sure?"** (done, Step 27) (small, proven)
- What: one click on the pause menu took me from Level 3 back to Level 1.
- Why it matters: one slip loses your place in the world.
- Fix: use the same Cancel and Leave box the Main Menu button has.

**FIX 5. Help's first topic is covered in the Level Builder** (done, Step 27) (small, proven)
- What: the "Add shelf" button sits on top of the Help box. Clicking "Walls and floors" added a shelf to my level.
- Why it matters: it changes your map without you meaning to.
- Fix: put the Help box above the layer buttons in `src/style.css`.

**FIX 6. Scrolling flips guns wildly** (done, Step 29) (small, proven)
- What: 30 tiny scrolls in half a second made 30 gun switches. A Chromebook touchpad sends lots of tiny scrolls.
- Why it matters: you end up with a random gun.
- Fix: allow one switch per swipe, with a short wait.

**FIX 7. A slow gun locks your other gun too** (done, Step 29) (small, proven)
- What: after a Mortar shot, the Pistol won't fire for a full 2 seconds.
- Why it matters: switching to save yourself is the whole point of carrying 2 guns.
- Fix: give each gun its own wait, plus a short switch time so you can't get faster shots by swapping back and forth.

**FIX 8. Custom levels can break the coin economy** (small, proven)
- What: "My Level" is just the recipe and a boss. My bot started next to the boss and beat it in 14 seconds for 40 coins. Nothing stops you replaying it over and over.
- Why it matters: it breaks your own rule about custom levels.
- Fix: pay a boss's coins once per custom level, or pay less on each replay. Your pick.

**FIX 9. The Burnt Loaf has a safe spot** (small, proven)
- What: its rolling pins only fly about 42 m. With the other enemies gone, I stood still on the farthest fridge top (about 64 m away) and killed it with a Sniper and Pistol in 35 seconds, taking no damage.
- Why it matters: it skips the boss fight.
- Fix: let the pins fly farther, or have it take no damage from that far away.

### Lowest ratings first

**FIX 10. No sound** (rated 1, medium)
- This is a missing feature, so it's ADD 1 below.

**FIX 11. The difficulty curve** (rated 3, medium)
- What: Levels 4 and 5 are far easier than Level 3. With no upgrades, the gun bench lost all 48 fights against the Burnt Loaf but won 33 of 48 against the Fruitcake.
- Why it matters: World 2 should feel like a step up, and the last boss should be the hardest.
- Fix: do FIX 2 first, then measure again. Ease Level 3 a little, add enemies to Levels 4 and 5, and give the Fruitcake more health and damage. Never make enemies dumber.

**FIX 12. Marshmallow Mortar** (rated 3, small)
- What: the priciest gun is the worst at almost everything but shooting over cover.
- Why it matters: buying it feels like being tricked.
- Fix: a faster shell and a bigger blast, or a lower price. Rerun the gun bench.

**FIX 13. Huge custom levels are slow** (rated 4, medium)
- What: every enemy checks every wall and every other enemy, many times a second.
- Why it matters: your own Level 7 may stutter on a Chromebook.
- Fix: sort walls and enemies into map squares so each one only checks what's near it. Run the full test suite for this one.

**FIX 14. Cookie Cutter Launcher and Frosting Thrower** (rated 4 and 5, small)
- What: both lose to or barely beat cheaper guns.
- Fix: a small damage or fire rate boost for each. Do it in the same PR as the Mortar.

**FIX 15. Zane's Levels** (rated 5, medium, and it's your call)
- What: Levels 2, 3, 6 and 7 and "My Level" have no checkpoints. Up to 100 enemies with no checkpoint means one death restarts everything.
- Fix: add 2 checkpoints and a par bonus to each. Keep "My Level" or rename it to something like "Boss Test".

**FIX 16. Same box, same colors** (rated 5, large)
- What: every level is a 40 by 30 rectangle, mostly brown or gray.
- Fix: reshape one level per PR with side rooms, hallways and one big landmark each. Start with Level 4.

**FIX 17. Cinnamon Swirl's look** (rated 5, small)
- Fix: lay it flat like a real cinnamon roll with a clear spiral and white icing.

**FIX 18. Death screen** (rated 5, small)
- Fix: add "Popped by a Yeast Bomb" and one short tip about that enemy.

**FIX 19. Too many enemy kinds in Level 1** (rated 6, medium)
- What: 12 of 14 kinds show up right away, so Levels 2 to 6 have almost nothing new.
- Fix: start with about 5 kinds and add 2 or 3 per level. Best done together with FIX 11.

**FIX 20. Small clean up** (done, Step 27) (small)
- The Level Builder page says custom levels don't give coins, but Zane's Levels do. The custom levels README and two code comments say the same.
- Two of the Fruitcake's candied fruits never show, because a comment hides them (`src/game/bosses/fruitcake.js`, line 20).
- The You Win screen has no Shop button (read, not seen).
- `bench-results-part2-before/` is 224 old result files in the repo. Delete it if you don't need it.
- The site publishes without waiting for the tests to pass.

**FIX 21. Giant code files** (rated 6, medium)
- What: `enemies.js`, `builder.js`, `game.js` and `buildLevel.js` are 1,600 to 2,000 lines each. The Stale Loaf and Waffle Guard share copied code, and so do the ranged enemies.
- Why it matters: FIX 2 hit three enemies at once because of shared code no one was testing.
- Fix: split out one enemy family at a time, with no change to how it plays.

**FIX 22. No boss tests at level difficulty** (medium)
- What: the fight bot skips bosses, so nothing checks your "die 2 or 3 times" goal.
- Fix: teach the bot to fight both bosses and print deaths up to the end of Level 3. It also got stuck under counters in Level 2, which FIX 2 may solve.

## Add list

The most fun for the least work comes first. None of these are in PLAN.md.

| # | What it is | Why it's better | Size |
| --- | --- | --- | --- |
| ADD 1 (done, Step 30) | **Sound effects**: squishes, crunches, dings, footsteps and a volume slider. Made in code, so there's nothing to download | Every shot, hit and pickup suddenly feels real. Warnings behind you become fair | Medium |
| ADD 2 | **Best times and medals**: bronze, silver and gold cookies per level, and pick any level you've beaten | A reason to replay the 6 levels you already have | Small |
| ADD 3 | **Combo Meter**: quick kills in a row fill an icing bar and show words like "Fresh!" and "Golden Brown!" No extra coins, so no farming | Rewards playing bold | Small |
| ADD 4 | **Taste test**: try a gun for 20 seconds in the test kitchen before you buy it | No more regret buys | Small |
| ADD 5 | **Rush Hour mode**: endless waves in one kitchen, with a best wave to beat. Pays no coins | Hours of play from things you've already built | Medium |
| ADD 6 | **Oven timer finish**: grab the recipe and a 60 second timer starts, with a small bonus if you make it out | The walk back to the exit is the dullest part right now | Small |
| ADD 7 | **Difficulty choice**: Easy Bake, Normal and Burnt | Lets new players and experts both have fun | Small |
| ADD 8 | **Music**: a calm kitchen loop that speeds up in fights and for bosses | Mood, and a warning that a fight started | Medium |
| ADD 9 | **Recipe book**: each recipe you save is a page, plus a page for each enemy you've beaten | Makes the recipes mean something | Medium |
| ADD 10 | **Daily special**: one twist each day, like low gravity or tiny enemies. Pays no coins | A fun reason to come back | Medium |
| ADD 11 | **Golden enemies**: a rare shiny one that runs away and drops extra coins, once per level | A fun chase | Small |
| ADD 12 | **Mini bosses**: a giant Pretzel or Popcorn in Levels 2 and 5 | Gives the middle levels a big moment | Large |
| ADD 13 | **World 3: The Wedding Cake**: climb a giant cake tier by tier, with a new boss on top | More game, and a look that isn't brown or gray | Large, a few PRs |

## PR sized steps to pick from

These aren't in PLAN.md. They're in the order I'd do them.

| Step | What's in it | Size |
| --- | --- | --- |
| A. Clear out and unbreak | FIX 1, 3, 4, 5, 20 | Small |
| B. Fair hits | FIX 2 and a fresh fight bot run | Small |
| C. Gun switching | FIX 6, 7 | Small |
| D. Sound effects | ADD 1 | Medium |
| E. No more cheap wins | FIX 8, 9 | Small |
| F. Boss bot | FIX 22 | Medium |
| G. Difficulty curve | FIX 11, 19 | Medium |
| H. Weak guns | FIX 12, 14 | Small |
| I. Reasons to replay | ADD 2, 3 | Medium |
| J. Better deaths and buys | FIX 17, 18, ADD 4 | Medium |
| K. Oven timer and difficulty choice | ADD 6, 7 | Medium |
| L. Rush Hour mode | ADD 5 | Medium |
| M. Speed for big levels | FIX 13 | Medium |
| N. Music | ADD 8 | Medium |
| O. Reshape the levels | FIX 16, one level per PR | Large |
| P. Zane's Levels tidy up | FIX 15 | Medium |
| Q. Split the giant files | FIX 21, one part per PR | Medium |
| R. Later extras | ADD 9 to 13, one per PR | Medium to large |

If you only do four, do A, B, C and D.
