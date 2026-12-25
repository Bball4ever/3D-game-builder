// Level Builder help: short how-to pages, one per topic. The numbers come
// from src/config.js, so the pages stay right when the game is retuned.
import { CONFIG } from '../config.js';

const U = CONFIG.level.heightUnit; // meters per height step
const L = CONFIG.level;
const JUMP = CONFIG.move.jumpHeight;
const DASH = CONFIG.move.dash.lift;
const DOORS = CONFIG.doors;
const LIM = CONFIG.levelLimits;
const B = CONFIG.builder;
const HZ = CONFIG.hazards;
const PR = CONFIG.pretzelRoller;
const WG = CONFIG.waffleGuard;
const SD = CONFIG.sourdoughStarter;
const PK = CONFIG.popcornKernel;
const SW = CONFIG.cinnamonSwirl;
const SC = CONFIG.iceCreamScoop;
const JB = CONFIG.jellyBouncer;
const FC = CONFIG.fortuneCookie;
const m = (steps) => `${steps * U} m`;
const grid = (...rows) => `<pre class="b-help-grid">${rows.join('\n')}</pre>`;

/** Each topic: { id, title, html }. Templates names a template from the Templates tab. */
export const HELP_TOPICS = [
  {
    id: 'walls',
    title: 'Walls and floors',
    html: `
<p>Every cell is ${U} m × ${U} m. Paint <b>Wall</b> (<code>#</code>) for giant cabinets you can't get over, <b>Floor</b> (<code>.</code>) to walk on, and <b>Outside</b> (a space) for cells that aren't part of the level.</p>
<p>The level must be closed in: walls (or outside) all the way around. Walls grow taller than anything in the level, so nobody can jump, dash or launch over them.</p>
<p>Left click or drag paints, right click erases, and the <b>Delete</b> tool clears cells back to plain floor.</p>
${grid('#######', '#.....#', '#..P..#', '###E###')}`,
  },
  {
    id: 'heights',
    title: 'Heights',
    html: `
<p>The <b>Heights</b> tab raises floor cells. Each step is ${U} m: 1 is a box, 3 a counter (${m(3)}), 5 a shelf, 8 a top shelf.</p>
<p>You jump about ${JUMP} m, and a dash in the air adds up to ${DASH} m, so you can get up 1 step on your own. Higher than that needs a ladder, a ramp or stairs, or a toaster pad.</p>
<p>Walls, ramps and stairs can't be raised: ramps and stairs get their height from their ends.</p>`,
  },
  {
    id: 'ramps',
    title: 'Ramps and stairs',
    html: `
<p>A <b>ramp</b> (<code>/</code>, a cutting board) or <b>stairs</b> (<code>B</code>, cookbooks) is a straight line of cells with a lower floor cell at one end and a higher one at the other. Leave their heights blank.</p>
<p>Ramps can be at most ${L.maxRampSlope}° steep and stairs ${L.maxStairSlope}°, so going up 2 steps (${m(2)}) takes 4 cells of ramp or 3 of stairs. Anything steeper slides you back down, and the checker says so.</p>
<p>Template: <b>Staircase with a landing</b>.</p>`,
  },
  {
    id: 'ladders',
    title: 'Ladders',
    html: `
<p>A <b>ladder</b> (<code>L</code>) goes on the low cell, against exactly one higher cell. Walk into it from the floor while facing it to grab it. Forward climbs up, back climbs down, and with no key you stay put. Climb over the top facing it and you step off onto it.</p>
<p>Jump (or dash) to let go: looking at the ladder you drop, otherwise you jump the way you're looking. Partway up you can jump off across a gap to a spot about as high as the ladder's top, and the checker counts that. Enemies climb ladders too, but can't attack while they're on one.</p>
`,
  },
  {
    id: 'toasters',
    title: 'Toaster pads',
    html: `
<p>A <b>toaster pad</b> (<code>T</code>) launches you about ${L.toasterHeight} m straight up. You can steer about ${L.toasterSteer} cells sideways while you're in the air, so put it close to where you want to land.</p>
<p>Enemies ride toaster pads too, one at a time. A pad can't go under a floating shelf.</p>`,
  },
  {
    id: 'launchWalls',
    title: 'Walls you launch over',
    html: `
<p>Walls (<code>#</code>) are always too tall. To make a wall you can only get over with a toaster pad, use raised floor instead: counters ${m(4)} high are too tall to jump (${JUMP} m + ${DASH} m dash), but a pad's ${L.toasterHeight} m launch gets you on top.</p>
<p>Put a pad outside to get in and one inside to get back out, or the checker finds a trap.</p>
<p>Template: <b>Recipe room with toaster walls</b>.</p>`,
  },
  {
    id: 'cold',
    title: 'Walk-in fridges and freezers',
    html: `
<p>A <b>walk-in fridge</b> is a room whose floor has the <code>w</code> look (Looks tab, Walk-in fridge floor). The longer you stay in, the slower you get; enemies too. Give its walls the <code>f</code> look for fridge walls, and its door the <code>w</code> look for a fridge door.</p>
<p>For a <b>freezer room</b>, use the <code>e</code> ice look (slippery for everyone), frost vents <code>V</code> that slow anyone in their puff, and icicles <code>I</code> that drop when you come close and grow back.</p>
<p>The strongest slow wins: slows don't stack.</p>
<p>Templates: <b>Walk-in fridge room</b>, <b>Freezer room</b>.</p>`,
  },
  {
    id: 'stoves',
    title: 'Stoves and ovens',
    html: `
<p>Give a raised cell (a counter) the <b>stove</b> look (<code>s</code>). Its burners flare up in a wave and hurt anyone standing on them, so watch the pattern and time your move.</p>
<p>A stove's sides over lower floor get <b>hot ovens</b>: the closer you stand, the faster you lose health. Enemies get hurt too, so lure them in. A stove on a floating shelf gets burners but no ovens.</p>`,
  },
  {
    id: 'hazards',
    title: 'Hazards',
    html: `
<ul>
<li><b>Mixer</b> (<code>X</code>): spinning blades hurt and knock you back.</li>
<li><b>Pressure cooker</b> (<code>U</code>): shoot it and it blows up; cookers next to each other chain.</li>
<li><b>Grease spill</b> (<code>g</code> look): you barely grip and keep sliding.</li>
<li><b>Ice</b> (<code>e</code> look), <b>frost vents</b> (<code>V</code>) and <b>icicles</b> (<code>I</code>).</li>
<li>Stove burners and hot ovens (see Stoves and ovens).</li>
</ul>
<p>Every hazard hurts enemies too.</p>`,
  },
  {
    id: 'enemies',
    title: 'Enemies',
    html: `
<p>Enemies sleep until they see you, you come close, or you shoot them. Grabbing the recipe wakes them all. Every attack has a warning first:</p>
<ul>
<li><b>Moldy Dough</b> (<code>m</code>): walks at you and bites.</li>
<li><b>Crumb Spitter</b> (<code>s</code>): keeps its distance and spits slow crumbs you can sidestep.</li>
<li><b>Yeast Bomb</b> (<code>y</code>): swells up pink when close, then pops. Shoot it first.</li>
<li><b>Stale Loaf</b> (<code>l</code>): a slow tank that rears back, then slams you away.</li>
<li><b>Sprinkle Swarm</b> (<code>z</code>): 5 small, quick sprinkles.</li>
<li><b>Cream Puff</b> (<code>u</code>): flies over counters, wobbles, then dives at you.</li>
<li><b>Pretzel Roller</b> (<code>t</code>): from ${PR.rollRange[0]}–${PR.rollRange[1]} m away it coils up for ${PR.coilTime} s (it glows orange and an orange stripe shows its lane), then rolls straight down that lane for up to ${PR.rollDistance} m (${PR.damage} damage). Step out of the stripe. It's dizzy for ${PR.dizzyTime} s after.</li>
<li><b>Waffle Guard</b> (<code>W</code>): its shield lets only ${Math.round(WG.shieldShare * 100)}% of a shot through from the front. Shoot it from the side or back, or use a bomb or the baguette. It lifts the shield for ${WG.attackWindup} s before it swings (${WG.damage} damage), and its front is open while it does.</li>
<li><b>Sourdough Starter</b> (<code>S</code>): a jar that never moves. While you're within ${SD.range} m, its lid rattles, then a Moldy Dough comes out every ${SD.spawnInterval} s (${SD.maxAlive} at once, ${SD.maxTotal} in all). Its doughs drop nothing. Break the jar to stop it.</li>
<li><b>Popcorn Kernel</b> (<code>o</code>): small and quick. Within ${PK.popRange} m it puffs up white for ${PK.puffTime} s, then pops into ${PK.kernels} hot kernels flying out flat (${PK.kernelDamage} each): jump them or get behind something. Shoot it first and it just bursts.</li>
<li><b>Cinnamon Swirl</b> (<code>r</code>): keeps its distance. Within ${SW.reach} m it uncurls for ${SW.windup} s while a pale icing arc shows on the floor (${SW.arc}° wide), then whips a ribbon across it: ${SW.damage} damage and you're ${Math.round((1 - SW.slow) * 100)}% slower for ${SW.slowTime} s. Step out of the arc or jump the ribbon. Walls stop it.</li>
<li><b>Ice Cream Scoop</b> (<code>p</code>): pulls its arm back for ${SC.windup} s while a pink ring shows where you're standing, then lobs a scoop over cover. Keep moving and it misses. It hits for ${SC.damage} and leaves a slippery puddle for ${SC.puddleTime} s (you slide like on grease). The main levels only use it in World 2.</li>
<li><b>Jelly Donut Bouncer</b> (<code>v</code>): bounces at you every ${JB.bounceEvery} s. A red ring shows exactly where it'll land, ${JB.flightTime} s ahead, and it hits the floor there in a shockwave: ${JB.damage} damage and a knock back. Get out of the ring, or jump as it lands. It never bounces through walls or doors.</li>
<li><b>Fortune Cookie</b> (<code>x</code>): rolls at you and bites. At half health a gold crack glows for ${FC.crackTime} s (it can't be hurt then), then it splits into ${FC.shards} quick shards, one shot each. Its coins drop when the last shard dies. It counts as ${FC.shards} enemies.</li>
<li><b>Wind-up Mouse</b> (<code>A</code>, Santa's Toy Shop): sprints at ${CONFIG.windupMouse.speed} m/s, faster than you walk, for up to ${CONFIG.windupMouse.runTime} s. In reach it skids to a stop with its key spinning fast (${CONFIG.windupMouse.skid} s) and bites for ${CONFIG.windupMouse.damage}, then stands still ${CONFIG.windupMouse.windDown} s while it winds up again.</li>
<li><b>Toy Snowman</b> (<code>Z</code>, Santa's Toy Shop): keeps ${CONFIG.toySnowman.minDistance}-${CONFIG.toySnowman.maxDistance} m away. Its arm goes back and a pale blue ring shows where the snowball lands, ${CONFIG.toySnowman.windup} s before the throw. A hit does ${CONFIG.toySnowman.damage} and slows you to ${Math.round(CONFIG.toySnowman.slow * 100)}% for ${CONFIG.toySnowman.slowTime} s (slows never stack).</li>
</ul>
<p>More than 100 enemies in a level shows a warning in the Checks list.</p>`,
  },
  {
    id: 'doors',
    title: 'Doors',
    html: `
<p>A <b>door</b> (<code>D</code>) goes in a 1-cell gap with a wall on both sides, and plain floor at the same height on the two open sides.</p>
<p>It slides up when you're ${DOORS.openDistance} m away and closes ${DOORS.closeDelay} s after you leave, never on someone in the doorway. Enemies can't open doors, so a shut door keeps them out.</p>
<p>When the map has a door, the top bar shows the door timing for this level.</p>
${grid('#####', '##D##', '.....')}`,
  },
  {
    id: 'keys',
    title: 'Locked doors and keys',
    html: `
<p>A <b>locked door</b> (<code>J</code> red heart, <code>N</code> blue star, <code>Q</code> yellow gingerbread man) is placed like a door. It stays shut until you pick up the <b>key</b> of its color (<code>j</code>, <code>n</code>, <code>q</code>); one key opens every door of its color.</p>
<p>The checker makes sure every key can be reached without its own door, and every locked door has a key.</p>
<p>Template: <b>Locked door with its key</b>.</p>`,
  },
  {
    id: 'secrets',
    title: 'Secret rooms',
    html: `
<p>A <b>secret wall</b> (<code>1</code>–<code>9</code>) looks just like the wall around it. It's placed like a door and opens when you walk into it, shoot it twice or bomb it. Cells with the same number open together, up to 9 secrets a level.</p>
<p>Each secret's room needs exactly one <b>Secret Stash</b> (<code>$</code>), and nothing you need (the recipe, the exit, a key) can be only behind a secret.</p>
<p>In the Secrets panel, pick the number to paint, and use <b>Place switch</b> for an optional switch somewhere else.</p>
<p>Template: <b>Secret room</b> (it uses the next free number).</p>`,
  },
  {
    id: 'shelves',
    title: 'Floating shelves and layers',
    html: `
<p>The bar over the grid picks what you edit: the <b>Floor</b>, or a shelf or layer. Up to ${LIM.maxLayers} shelves and layers in all.</p>
<p>A <b>shelf</b> (+ Add shelf) is a floor in the air that you can walk under and stand on. Its top must be at least ${m(L.shelfGap)} above what's under it. Get onto it with stairs, a ramp or a toaster pad.</p>
<p>A <b>layer</b> (+ Add layer) has no board: it's more things for the same cells (ammo under an icicle, say). Each thing sits on whatever is under it.</p>
<p><b>Move up</b> and <b>Move down</b> reorder them; Undo puts things back.</p>
<p>Template: <b>Floating shelf</b>.</p>`,
  },
  {
    id: 'checkpoints',
    title: 'Checkpoints',
    html: `
<p>Walk over a <b>checkpoint</b> (<code>C</code>) to save your spot. When you die, you come back at the last one you touched, with the keys you held there.</p>
<p>Put them before hard parts, so a long level doesn't send you all the way back.</p>`,
  },
  {
    id: 'recipe',
    title: 'The recipe and the exit',
    html: `
<p>Every level needs one <b>start</b> (<code>P</code>), one <b>secret recipe</b> (<code>R</code>) and one <b>exit</b> (<code>E</code>, in a wall, next to the start). Placing another one moves it.</p>
<p>Grab the recipe (every enemy wakes up), then get back out the exit. The checker makes sure you can reach the recipe and get back.</p>`,
  },
  {
    id: 'boss',
    title: 'Boss arenas',
    html: `
<p>A boss (<code>G</code> The Burnt Loaf, or <code>K</code> The Frozen Fruitcake) stays on its <b>platform</b>: the floor cells joined to it at the same height. The platform must be at least ${LIM.minBossPlatform}×${LIM.minBossPlatform}, and the recipe goes on it.</p>
<p>The fight starts when you step on the platform. At most 1 boss a level, and no Cherry Bombs on the platform (they'd grow back during the fight).</p>
<p>Template: <b>Boss arena</b>.</p>`,
  },
  {
    id: 'winter',
    title: 'Snow, belts and cocoa spouts',
    html: `
<p><b>Snow drifts</b> <code>_</code> slow you (and walking enemies) to ${Math.round(HZ.snow.slow * 100)}% while you're in them. Slows never add up: the strongest one wins. Keep snow ${HZ.snow.clearance} cells away from ledges, ladders, ramps, stairs and toaster pads, so no jump needs a run-up through it.</p>
<p><b>Conveyor belts</b> push anyone standing on them ${HZ.belt.push} m/s: <code>&gt;</code> right, <code>&lt;</code> left, <code>{</code> toward the top of the map, <code>}</code> toward the bottom. You walk ${CONFIG.move.walkSpeed} m/s, so you can always walk off against one, and the push stops the moment you step or jump off. Point every belt at floor or a wall, never off a drop or the map. Belts can't be next to ladders, ramps, stairs, toaster pads, mixers, frost vents, snow, cold floor, ice or grease, and nothing can sit on one. Belts also carry dropped pickups.</p>
<p><b>Cocoa spouts</b> <code>|</code> erupt every ${HZ.spout.quiet + HZ.spout.warning + HZ.spout.burst} s. For ${HZ.spout.warning} s first they bubble and steam with an orange ring on the floor, then a ${HZ.spout.height} m column of hot cocoa shoots up for ${HZ.spout.burst} s: ${HZ.spout.damage} damage to anyone in it, enemies too. Your jump clears it. Each spout keeps its own timer, so neighbors don't go off together. Keep spouts off belts' neighbors and away from the start.</p>
<p>None of these go on floating shelves or a boss's platform. The <b>Conveyor loop</b> template is a ready-made belt room.</p>`,
  },
  {
    id: 'themes',
    title: 'Themes',
    html: `
<p>The <b>Theme</b> menu in the top bar picks how the level looks: <b>Kitchen</b> (cabinets and warm light) or <b>Freezer</b> (frosty steel shelving, pale blue tiles, a cold light) or <b>Santa's Toy Shop</b> (red toy shelves, green-and-cream play-mat tiles, a night sky, with presents, toy soldiers, trees and toy blocks along the walls). The 3D view shows the colors straight away; the props show when you play.</p>
<p>It only changes the look; ice, vents and icicles work in either theme.</p>`,
  },
  {
    id: 'templates',
    title: 'Templates',
    html: `
<p>The <b>Templates</b> tab has ready-made pieces. Pick one and a see-through copy follows your mouse: green outline when it fits, red when it doesn't. Press <b>R</b> (or Turn) to turn it.</p>
<p>Click to stamp it. It replaces what's under it, and one <b>Undo</b> takes the whole stamp away. Templates go on the Floor; a shelf part goes on the first shelf by itself.</p>`,
  },
  {
    id: 'customGuns',
    title: 'Custom guns',
    html: `
<p>Make guns in the <b>Gun Workshop</b> (Level Builder menu, or the Sandbox menu): any of the 12 guns as a base, with your own name, color and numbers. They have no upgrades.</p>
<p>In the editor, <b>Custom guns</b> adds up to 4 of them to this level. Each one's recipe is written into the level file as a line above the map, like <code>gun: Spicy Popper; base pistol; color red; damage 30</code>, so it still works when the level is shared or published. They show on the level's gun pick next to your own guns, just for that level.</p>
<p>Zane's Levels pay no coins while you carry a custom gun.</p>`,
  },
  {
    id: 'customEnemies',
    title: 'Custom enemies',
    html: `
<p>Make enemies in the <b>Enemy Workshop</b> (Level Builder menu, or the Sandbox menu): any map enemy as a base, with your own name, color and numbers. They act exactly like their base. Warnings can only get longer, and they always fit through a doorway.</p>
<p>Your saved ones are in the palette under <b>Custom enemies</b>. Placing one gives it the next free symbol (<code>@ % &amp; + ? ^ ~ !</code>, up to 8 kinds in a level) and writes its recipe as a line above the map, like <code>enemy @: Spicy Loaf; base staleLoaf; color red; health 300</code>, so the level works anywhere.</p>
<p>Custom enemies never drop coins or donuts, and a level with them pays no coins.</p>`,
  },
  {
    id: 'testing',
    title: 'Testing',
    html: `
<p>The <b>Checks</b> list runs the same checks as the real levels while you build. Each problem is outlined on the grid; click it to jump there.</p>
<p><b>Test Play</b> plays the level right away with your shop gear. The 3D view next to the grid shows the level as the game builds it.</p>
<p>Levels you build give no coins, so they can't be used to farm them.</p>`,
  },
  {
    id: 'saving',
    title: 'Saving and downloading',
    html: `
<p>Your levels save in this browser by themselves, after every change. Find them under <b>My Levels</b> in the Level Builder menu.</p>
<p><b>Download</b> saves a <code>.txt</code> file in the same format as the real levels, and <b>Load</b> opens one back up. <b>Copy Map Text</b> and <b>Paste Map Text</b> share a level as text.</p>
<p>New levels start ${B.newWidth}×${B.newHeight}; Resize goes from ${B.minSize} to ${B.maxSize} cells.</p>`,
  },
  {
    id: 'publishing',
    title: 'Publishing',
    html: `
<p>With a Publisher Key saved (Settings → Publisher Key), the editor has a <b>Publish</b> button. It puts the level in Zane's Levels for everyone, after the site updates (a few minutes).</p>
<p>A level with problems in the Checks list can't be published. Zane's Levels rows have <b>Unpublish</b> to take one down.</p>`,
  },
];
