import { createNav } from './navigation.js';
import { MAX_LEVEL_GUNS, parseGunLine } from '../game/gunRecipe.js';
import { ENEMY_SYMBOLS, parseEnemyLine } from '../game/enemyRecipe.js';

// Turns a text grid map into level data. Plain JavaScript with no Babylon
// dependency, so `npm run check-levels` can use it too.

/** What each map symbol means. */
export const SYMBOLS = {
  '#': { cell: 'wall' },
  '.': { cell: 'floor' },
  ' ': { cell: 'void' },
  P: { cell: 'floor', thing: 'start' },
  E: { cell: 'floor', thing: 'exit' },
  R: { cell: 'floor', thing: 'recipe' },
  C: { cell: 'floor', thing: 'checkpoint' },
  m: { cell: 'floor', thing: 'moldyDough' },
  s: { cell: 'floor', thing: 'crumbSpitter' },
  y: { cell: 'floor', thing: 'yeastBomb' },
  l: { cell: 'floor', thing: 'staleLoaf' },
  z: { cell: 'floor', thing: 'sprinkleSwarm' },
  u: { cell: 'floor', thing: 'creamPuff' },
  t: { cell: 'floor', thing: 'pretzelRoller' },
  W: { cell: 'floor', thing: 'waffleGuard' },
  S: { cell: 'floor', thing: 'sourdoughStarter' },
  r: { cell: 'floor', thing: 'cinnamonSwirl' },
  p: { cell: 'floor', thing: 'iceCreamScoop' },
  v: { cell: 'floor', thing: 'jellyBouncer' },
  x: { cell: 'floor', thing: 'fortuneCookie' },
  o: { cell: 'floor', thing: 'popcornKernel' },
  A: { cell: 'floor', thing: 'windupMouse' },
  Z: { cell: 'floor', thing: 'toySnowman' },
  G: { cell: 'floor', thing: 'boss', boss: 'burntLoaf' },
  K: { cell: 'floor', thing: 'boss', boss: 'fruitcake' },
  d: { cell: 'floor', thing: 'donut' },
  a: { cell: 'floor', thing: 'ammo' },
  '*': { cell: 'floor', thing: 'bomb' },
  j: { cell: 'floor', thing: 'key', color: 'red' },
  n: { cell: 'floor', thing: 'key', color: 'blue' },
  q: { cell: 'floor', thing: 'key', color: 'yellow' },
  $: { cell: 'floor', thing: 'stash' },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [String(n), { cell: 'secret', secret: n }])),
  J: { cell: 'door', lock: 'red' },
  N: { cell: 'door', lock: 'blue' },
  Q: { cell: 'door', lock: 'yellow' },
  L: { cell: 'ladder' },
  D: { cell: 'door' },
  '/': { cell: 'ramp' },
  B: { cell: 'stairs' },
  T: { cell: 'toaster' },
  '=': { cell: 'counter' },
  f: { cell: 'flour' },
  O: { cell: 'oven' },
  H: { cell: 'shelf' },
  X: { cell: 'mixer' },
  U: { cell: 'cooker' },
  // Step 25 (Santa's Toy Shop): snow drifts and conveyor belts are floor with an effect.
  _: { cell: 'floor', floor: 'snow' },
  '<': { cell: 'floor', floor: 'belt', belt: 'left' },
  '>': { cell: 'floor', floor: 'belt', belt: 'right' },
  '{': { cell: 'floor', floor: 'belt', belt: 'up' },
  '}': { cell: 'floor', floor: 'belt', belt: 'down' },
  V: { cell: 'floor', thing: 'vent' },
  '|': { cell: 'floor', thing: 'spout' },
  I: { cell: 'floor', thing: 'icicle' },
  // Custom enemies (Step 23 part 3): each symbol's 'enemy' line above the map says what it is.
  ...Object.fromEntries(ENEMY_SYMBOLS.map((ch) => [ch, { cell: 'floor', thing: 'customEnemy', custom: true }])),
};

/**
 * The Level Builder palette: every map symbol with a name and a one-line tip
 * from the legend, in groups. Kept next to SYMBOLS so they can't drift apart.
 */
export const PIECES = [
  { sym: '#', group: 'Walls and floor', name: 'Wall', tip: 'Giant cabinets. Close the level in with walls.' },
  { sym: '.', group: 'Walls and floor', name: 'Floor', tip: 'Plain floor. Raise it with the Heights tab.' },
  { sym: 'D', group: 'Walls and floor', name: 'Door', tip: "Slides open when you get close and shuts a few seconds after you leave. Enemies can't open it. Put it in a 1-cell gap between two walls, with floor at its height on both open sides." },
  { sym: ' ', group: 'Walls and floor', name: 'Outside', tip: 'Outside the level. Anything you can stand on must be walled off from it.' },
  { sym: 'P', group: 'Goals', name: 'Start', tip: 'Where you start. Only one; placing another moves it.' },
  { sym: 'E', group: 'Goals', name: 'Exit door', tip: 'Put it in a wall, next to a floor cell. Only one.' },
  { sym: 'R', group: 'Goals', name: 'Secret recipe', tip: 'Grab it, then escape through the exit. Only one.' },
  { sym: 'C', group: 'Goals', name: 'Checkpoint', tip: 'You come back here after dying.' },
  { sym: 'm', group: 'Enemies', name: 'Moldy Dough', tip: 'The basic enemy: walks at you and bites.' },
  { sym: 's', group: 'Enemies', name: 'Crumb Spitter', tip: 'Spits crumbs from far away.' },
  { sym: 'y', group: 'Enemies', name: 'Yeast Bomb', tip: 'Swells and pops. Shoot it to pop it early.' },
  { sym: 'l', group: 'Enemies', name: 'Stale Loaf', tip: 'Slow tank that slams you back.' },
  { sym: 'z', group: 'Enemies', name: 'Sprinkle Swarm', tip: 'A group of 5 small, quick sprinkles.' },
  { sym: 'u', group: 'Enemies', name: 'Cream Puff', tip: 'Flies over counters and dives at you.' },
  { sym: 't', group: 'Enemies', name: 'Pretzel Roller', tip: 'Coils up (glows and shakes, a stripe shows its lane), then rolls straight at you until it hits a wall. Dodge sideways; it is dizzy after.' },
  { sym: 'W', group: 'Enemies', name: 'Waffle Guard', tip: 'Its shield blocks most of your shots from the front. Hit it from the side or back, or bomb it. It lifts the shield before it swings.' },
  { sym: 'S', group: 'Enemies', name: 'Sourdough Starter', tip: "A jar that never moves. While you're near, its lid rattles, then it spits out a Moldy Dough (3 at once, 8 in all). Break the jar to stop it." },
  { sym: 'o', group: 'Enemies', name: 'Popcorn Kernel', tip: 'Small and quick. Close up it puffs and shakes, then pops into a ring of hot kernels. Shoot it first and it just bursts.' },
  { sym: 'r', group: 'Enemies', name: 'Cinnamon Swirl', tip: 'Keeps its distance. It uncurls and an icing arc shows on the floor, then it whips a ribbon across that arc (15 and a short slow). Step out of the arc or jump it.' },
  { sym: 'p', group: 'Enemies', name: 'Ice Cream Scoop', tip: 'Pulls its arm back while a pink ring shows where you stand, then lobs a scoop over cover that leaves a slippery puddle. Keep moving. The main game uses it in World 2.' },
  { sym: 'v', group: 'Enemies', name: 'Jelly Donut Bouncer', tip: 'Bounces at you. A red ring shows where it will land, then it hits the floor in a shockwave that knocks you back. Get out of the ring or jump.' },
  { sym: 'x', group: 'Enemies', name: 'Fortune Cookie', tip: 'Rolls at you and bites. At half health a gold crack glows, then it splits into 3 quick shards (one shot each). Counts as 3 enemies.' },
  { sym: 'A', group: 'Christmas', name: 'Wind-up Mouse', tip: 'A wind-up toy that sprints faster than you walk until its spring runs down. It skids to a stop with its key spinning fast before it bites (0.5 s), then stands still 1.2 s while it winds back up: your chance.' },
  { sym: 'Z', group: 'Christmas', name: 'Toy Snowman', tip: 'Keeps 10-14 m away and lobs snowballs. Its arm goes back and a pale blue ring shows where the snowball lands, 1 s before the throw. A hit hurts and slows you to 70% for 1 s. Keep moving.' },
  ...ENEMY_SYMBOLS.map((sym) => ({ sym, group: 'Custom enemies', name: `Custom enemy ${sym}`, tip: `A custom enemy from your Enemy Workshop. Its 'enemy ${sym}:' line above the map says what it is.` })),
  { sym: 'G', group: 'Boss', name: 'The Burnt Loaf', tip: 'Boss (at most 1). Its platform is the floor joined to it at the same height, at least 6×6, with the recipe on it.' },
  { sym: 'K', group: 'Boss', name: 'The Frozen Fruitcake', tip: "World 2's boss: lobs icy fruit chunks, slams down frost patches, calls Sprinkle Swarms. Same platform rules as The Burnt Loaf (at most 1 boss)." },
  { sym: 'd', group: 'Pickups', name: 'Donut', tip: 'Heals you. At most 1 per level.' },
  { sym: 'a', group: 'Pickups', name: 'Ammo', tip: 'Refills your second gun.' },
  { sym: '*', group: 'Pickups', name: 'Cherry Bomb', tip: "+1 bomb. Grows back 45 s after it's taken. Not on a boss's platform." },
  { sym: 'j', group: 'Keys and locks', name: 'Red heart cutter', tip: "A key: pick it up to open every red heart door 'J'." },
  { sym: 'J', group: 'Keys and locks', name: 'Red heart door', tip: "A locked door. Same rules as a door 'D', but it only opens once you have the red heart cutter 'j'. Enemies only get through while it's open." },
  { sym: 'n', group: 'Keys and locks', name: 'Blue star cutter', tip: "A key: pick it up to open every blue star door 'N'." },
  { sym: 'N', group: 'Keys and locks', name: 'Blue star door', tip: "A locked door. Same rules as a door 'D', but it only opens once you have the blue star cutter 'n'. Enemies only get through while it's open." },
  { sym: 'q', group: 'Keys and locks', name: 'Yellow gingerbread cutter', tip: "A key: pick it up to open every yellow gingerbread door 'Q'." },
  { sym: 'Q', group: 'Keys and locks', name: 'Yellow gingerbread door', tip: "A locked door. Same rules as a door 'D', but it only opens once you have the yellow gingerbread cutter 'q'. Enemies only get through while it's open." },
  { sym: '1', group: 'Secrets', name: 'Secret wall', tip: "A wall that opens. The digit (1-9) is which secret; cells with the same digit open together. Put it in a wall line like a door, with floor on both open sides. It looks exactly like the wall; it opens when you walk into it, shoot it twice (the first shot shows a crack) or pop a Cherry Bomb next to it. Give it a switch too in the Secrets panel." },
  { sym: '$', group: 'Secrets', name: 'Secret Stash', tip: 'Goes in the room behind a secret wall: 3 Cherry Bombs, 5 ammo and 5 donuts every life, plus coins and a free upgrade once ever (main levels only).' },
  { sym: '=', group: 'Obstacles', name: 'Butter block', tip: '1 m tall: jump onto it.' },
  { sym: 'f', group: 'Obstacles', name: 'Flour bag', tip: '0.7 m tall: jump onto it.' },
  { sym: 'O', group: 'Obstacles', name: 'Tin can', tip: '2 m tall: just jumpable.' },
  { sym: 'H', group: 'Obstacles', name: 'Cereal box', tip: '2.8 m tall: too tall to jump.' },
  { sym: 'L', group: 'Climbing', name: 'Ladder', tip: 'Put it on the low cell, against one higher cell. Enemies climb it too, at half your speed.' },
  { sym: '/', group: 'Climbing', name: 'Ramp', tip: 'A straight line of cells from a lower floor to a higher one. At most 30°: 2 m up takes 2 cells.' },
  { sym: 'B', group: 'Climbing', name: 'Stairs', tip: 'A straight line of cells from a lower floor to a higher one. At most 40°: 6 m up takes 4 cells.' },
  { sym: 'T', group: 'Climbing', name: 'Toaster pad', tip: 'Launches you about 9 m up. Enemies ride it too, one at a time.' },
  { sym: 'X', group: 'Hazards', name: 'Mixer', tip: 'Spinning blades hurt and knock you back. Jump over them.' },
  { sym: 'U', group: 'Hazards', name: 'Pressure cooker', tip: 'Shoot it and it blows up, hurting everyone nearby.' },
  { sym: 'V', group: 'Hazards', name: 'Frost vent', tip: 'Puffs freezing air on a timer (hiss and mist first). Anyone in the puff slows right down for a moment.' },
  { sym: '|', group: 'Christmas', name: 'Cocoa spout', tip: 'Bubbles and steams for 1 s with a ring on the floor, then shoots a 2 m column of hot cocoa (25 damage to anyone in it, enemies too). Each spout keeps its own timer. Jump it or wait for the gap. Not on shelves or a boss platform.' },
  { sym: '_', group: 'Christmas', name: 'Snow drift', tip: 'Soft snow: you (and walking enemies) slow to 60% while in it. Keep it 2 cells from ledges, ladders, ramps, stairs and toaster pads. Not on shelves.' },
  { sym: '>', group: 'Christmas', name: 'Belt (pushes right)', tip: "A conveyor belt that pushes anyone standing on it to the right (3 m/s, slower than you walk). Point it at floor or a wall, never off a drop. Not next to ladders, ramps, stairs, toasters, mixers, vents, snow, cold floor, ice or grease." },
  { sym: '<', group: 'Christmas', name: 'Belt (pushes left)', tip: 'A conveyor belt that pushes to the left. Same rules as the other belts.' },
  { sym: '{', group: 'Christmas', name: 'Belt (pushes up the map)', tip: 'A conveyor belt that pushes toward the top of the map. Same rules as the other belts.' },
  { sym: '}', group: 'Christmas', name: 'Belt (pushes down the map)', tip: 'A conveyor belt that pushes toward the bottom of the map. Same rules as the other belts.' },
  { sym: 'I', group: 'Hazards', name: 'Icicle', tip: 'Hangs from the ceiling over this cell. Shakes when you come near (watch the shadow), then drops and hurts. Grows back.' },
];

/**
 * Keys and locked doors, by color: the key's symbol, its door's symbol, and the
 * cookie cutter's name. One key opens every door of its color.
 */
export const KEY_COLORS = {
  red: { key: 'j', door: 'J', name: 'red heart' },
  blue: { key: 'n', door: 'N', name: 'blue star' },
  yellow: { key: 'q', door: 'Q', name: 'yellow gingerbread man' },
};

/** Builder names for height digits (2 m each). */
export const HEIGHT_NAMES = { 0: 'floor', 1: 'box', 3: 'counter', 5: 'shelf', 6: 'fridge', 8: 'top shelf' };

/** Builder palette for the looks grid ('.' = default). */
export const LOOK_PIECES = [
  { sym: '.', name: 'Default', tip: 'The normal look (raised floor looks like a counter).' },
  { sym: 'c', name: 'Counter', tip: 'Looks like a counter top.' },
  { sym: 'i', name: 'Island', tip: 'Looks like a kitchen island.' },
  { sym: 's', name: 'Stove', tip: 'Burners flare up and hurt; ovens below its open sides are hot.' },
  { sym: 'k', name: 'Sink', tip: 'Looks like a sink.' },
  { sym: 'f', name: 'Fridge', tip: 'Looks like a fridge. On a wall next to cold floor, it\'s a fridge wall.' },
  { sym: 'h', name: 'Shelf', tip: 'Looks like a shelf.' },
  { sym: 'b', name: 'Box', tip: 'Looks like a box.' },
  { sym: 'w', name: 'Cold floor', tip: 'Walk-in fridge floor: you slow down the longer you stay. Floor cells only.' },
  { sym: 'g', name: 'Grease', tip: 'Grease spill: you slide. Floor cells only.' },
  { sym: 'e', name: 'Ice', tip: 'Ice patch: even slicker than grease, and enemies slide too. Floor cells only.' },
];

/**
 * Symbols that can go in a floating shelf's grid (a 'layer:' block): all of
 * them except the bosses (a boss fights on its platform on the floor). A
 * space is no shelf there.
 */
export const LAYER_SYMBOLS = Object.keys(SYMBOLS).filter((ch) => !SYMBOLS[ch].boss && !SYMBOLS[ch].floor); // (not snow or belts, for now)
/** Looks a floating shelf can have (its 'looks:' grid): stove burners, walk-in fridge floor, grease and ice. */
export const LAYER_LOOKS = ['s', 'w', 'g', 'e'];

/** Level themes: how a level looks ('theme:' line; kitchen is the default). */
export const THEMES = ['kitchen', 'freezer', 'christmas'];

/** Cells with something solid on them (you jump onto some; mixers and cookers are hazards). */
export const OBSTACLES = ['counter', 'flour', 'oven', 'shelf', 'mixer', 'cooker'];
/** Cells you can stand on (at the cell's height from the heights grid). */
export const SURFACES = ['floor', 'ladder', 'ramp', 'stairs', 'toaster', 'door'];
/** Cells that climb: ladders lean on one higher cell; ramps and stairs run between a lower and a higher cell. */
export const CLIMBERS = ['ladder', 'ramp', 'stairs'];
const RAMPS_AND_STAIRS = ['ramp', 'stairs'];
export const ENEMY_TYPES = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkleSwarm', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie', 'windupMouse', 'toySnowman'];
/** Enemies that fly: they don't need a walking path to you. */
export const FLYING_TYPES = ['creamPuff'];
/**
 * Letters in the optional looks grid: what a cell looks like. Most only change
 * the look; s (stove) gets burners and ovens, w is a cold walk-in fridge floor,
 * g is a grease spill, e is an ice patch, and f on a wall cell makes it a fridge wall.
 */
export const LOOKS = { c: 'counter', i: 'island', s: 'stove', k: 'sink', f: 'fridge', h: 'shelf', b: 'box', w: 'cold', g: 'grease', e: 'ice' };

export class LevelError extends Error {}

/**
 * A boss's platform: every cell joined to (col, row) at the same height that
 * you can stand on. Returns { cells: Set of row * width + col, height, minCol,
 * maxCol, minRow, maxRow }.
 */
export function bossPlatform(level, col, row) {
  const h = level.heights[row][col];
  const cells = new Set([row * level.width + col]);
  const queue = [[col, row]];
  let [minCol, maxCol, minRow, maxRow] = [col, col, row, row];
  while (queue.length) {
    const [c, r] = queue.pop();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= level.width || nr >= level.height) continue;
      const k = nr * level.width + nc;
      if (cells.has(k) || level.cells[nr][nc] !== 'floor' || level.heights[nr][nc] !== h) continue;
      cells.add(k);
      queue.push([nc, nr]);
      minCol = Math.min(minCol, nc);
      maxCol = Math.max(maxCol, nc);
      minRow = Math.min(minRow, nr);
      maxRow = Math.max(maxRow, nr);
    }
  }
  return { cells, height: h, minCol, maxCol, minRow, maxRow };
}

/**
 * Parse a level file.
 * Returns { name, width, height, cells[row][col], heights[row][col] (meters),
 *           looks[row][col] (a LOOKS name, or null for the default),
 *           links (climber cell "col,row" -> { dc, dr, base, top, kind }: the
 *             way up, and the cell's low and high edge heights),
 *           runs: [{ kind, cells (bottom to top), dc, dr, h0, h1, angle }] for
 *             ramps and stairs,
 *           things: [{ type, col, row, id }], start, exit, recipe }.
 * Options: heightUnit (meters per height digit), cellSize (meters), and the
 * steepest ramp and stairs allowed (degrees).
 * Throws LevelError with the file, line and column of the first problem.
 */
export function parseLevel(text, file = 'level', { heightUnit = 1, cellSize = 2, maxRampSlope = 30, maxStairSlope = 40, doorLimits = null, allowBossSpot = false } = {}) {
  const lines = text.replace(/\r/g, '').split('\n');
  let name = file;
  let par = null; // { seconds, bonus }
  let doorTiming = null; // { openDistance, closeDelay } from an optional 'doors:' line
  let theme = 'kitchen'; // from an optional 'theme:' line
  let bossSpot = null; // { col, row } from a 'boss spot:' line (the Sandbox's map only)
  const customGuns = []; // recipes from 'gun:' lines (Step 23 part 2)
  const customEnemies = {}; // symbol -> recipe, from 'enemy' lines (Step 23 part 3)
  const secretLines = new Map(); // secret number -> { ways: Set, switch: { col, row } | null, lineNo } from 'secret N:' lines
  const gridLines = []; // { text, lineNo }
  let heightLines = null; // lines after 'heights:', if any
  let lookLines = null; // lines after 'looks:', if any
  // Each 'layer:' block, in file order: a floating shelf ('layer:' or 'layer: shelf')
  // or a layer with no board ('layer: things'): { kind, no, gridLines, heightLines, lookLines, lineNo }.
  const layerBlocks = [];
  let target = gridLines;
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    // (In a floating shelf's grids a row can start with a ramp, '//', after
    // spaces, so only a line that starts with '//' is a comment there.)
    const cur = layerBlocks[layerBlocks.length - 1];
    const inLayerGrid = cur && [cur.gridLines, cur.heightLines, cur.lookLines].includes(target);
    if (inLayerGrid ? line.startsWith('//') : trimmed.startsWith('//')) return;
    const nameMatch = /^name:\s*(.+)$/.exec(trimmed);
    if (nameMatch && gridLines.length === 0) {
      name = nameMatch[1].trim();
      return;
    }
    if (/^par:/.test(trimmed) && gridLines.length === 0) {
      const m = /^par:\s*(\d+)\s*,\s*bonus\s+(\d+)\s*$/.exec(trimmed);
      if (!m) throw new LevelError(`${file}, line ${i + 1}: write the par line like 'par: 150, bonus 10' (seconds, then coins).`);
      par = { seconds: Number(m[1]), bonus: Number(m[2]) };
      return;
    }
    if (/^theme:/.test(trimmed) && gridLines.length === 0) {
      const m = /^theme:\s*(\w+)\s*$/.exec(trimmed);
      if (!m || !THEMES.includes(m[1])) {
        throw new LevelError(`${file}, line ${i + 1}: write the theme line like 'theme: freezer' (pick ${THEMES.join(' or ')}).`);
      }
      theme = m[1];
      return;
    }
    if (/^doors:/.test(trimmed) && gridLines.length === 0) {
      const m = /^doors:\s*open\s+(\d+(?:\.\d+)?)\s*,\s*close\s+(\d+(?:\.\d+)?)\s*$/.exec(trimmed);
      if (!m) throw new LevelError(`${file}, line ${i + 1}: write the doors line like 'doors: open 4, close 3' (meters, then seconds).`);
      doorTiming = { openDistance: Number(m[1]), closeDelay: Number(m[2]) };
      if (doorLimits) {
        const [o0, o1] = doorLimits.open;
        const [c0, c1] = doorLimits.close;
        if (doorTiming.openDistance < o0 || doorTiming.openDistance > o1) {
          throw new LevelError(`${file}, line ${i + 1}: doors open at ${doorTiming.openDistance} m; pick ${o0} to ${o1} m.`);
        }
        if (doorTiming.closeDelay < c0 || doorTiming.closeDelay > c1) {
          throw new LevelError(`${file}, line ${i + 1}: doors close after ${doorTiming.closeDelay} s; pick ${c0} to ${c1} s.`);
        }
      }
      return;
    }
    if (/^enemy\b/.test(trimmed) && gridLines.length === 0) {
      // A custom enemy (made in the Enemy Workshop) and the symbol it uses on the map.
      let parsed;
      try {
        parsed = parseEnemyLine(trimmed);
      } catch (err) {
        throw new LevelError(`${file}, line ${i + 1}: ${err.message}.`);
      }
      if (customEnemies[parsed.sym]) throw new LevelError(`${file}, line ${i + 1}: enemy ${parsed.sym} already has a line.`);
      customEnemies[parsed.sym] = parsed.recipe;
      return;
    }
    if (/^gun:/.test(trimmed) && gridLines.length === 0) {
      // A custom gun (made in the Gun Workshop): its recipe travels with the level.
      if (customGuns.length >= MAX_LEVEL_GUNS) throw new LevelError(`${file}, line ${i + 1}: a level can have at most ${MAX_LEVEL_GUNS} custom guns.`);
      try {
        customGuns.push(parseGunLine(trimmed.slice(4)));
      } catch (err) {
        throw new LevelError(`${file}, line ${i + 1}: ${err.message}.`);
      }
      return;
    }
    if (/^boss spot:/.test(trimmed) && gridLines.length === 0) {
      // Sandbox only: where a boss spawned from the Sandbox menu stands (column,row from 1).
      if (!allowBossSpot) throw new LevelError(`${file}, line ${i + 1}: 'boss spot:' lines are only for the Sandbox's own map. Place a boss with 'G' or 'K'.`);
      const m = /^boss spot:\s*(\d+)\s*,\s*(\d+)\s*$/.exec(trimmed);
      if (!m) throw new LevelError(`${file}, line ${i + 1}: write the boss spot line like 'boss spot: 24,18' (column,row from 1).`);
      bossSpot = { col: Number(m[1]) - 1, row: Number(m[2]) - 1 };
      return;
    }
    if (/^secret\b/.test(trimmed) && gridLines.length === 0) {
      // Every secret wall opens by walking into it, two shots or a Cherry Bomb. A
      // 'secret' line is only needed to give it a switch too. (Older lines that
      // list walk, shoot or bomb still read; those words change nothing.)
      const m = /^secret\s+([1-9])\s*:\s*(.*)$/.exec(trimmed);
      const how = "write a secret line like 'secret 1: switch 12,5' (the secret's digit, then its switch's column,row, and its shelf layer if it's on one: 'switch 12,5,1')";
      if (!m) throw new LevelError(`${file}, line ${i + 1}: ${how}.`);
      const n = Number(m[1]);
      if (secretLines.has(n)) throw new LevelError(`${file}, line ${i + 1}: secret ${n} already has a line.`);
      let sw = null;
      const parts = m[2].split(',').map((x) => x.trim()).filter(Boolean);
      if (parts.includes('switch')) {
        throw new LevelError(`${file}, line ${i + 1}: secret ${n}'s switch needs its spot: write its column and row, like 'switch 12,5' (in the builder, use Place switch).`);
      }
      for (const part of parts) {
        const sm = /^switch\s+(\d+)$/.exec(part);
        if (/^(walk|shoot|bomb)$/.test(part)) continue;
        if (sm && !sw) sw = { col: Number(sm[1]) - 1, row: null, layer: 0 }; // the row comes next, after the comma
        else if (sw && sw.row === null && /^\d+$/.test(part)) sw.row = Number(part) - 1;
        else if (sw && sw.row !== null && sw.layer === 0 && /^\d+$/.test(part)) sw.layer = Number(part); // on a floating shelf layer
        else throw new LevelError(`${file}, line ${i + 1}: '${part}' isn't something a secret line takes: ${how}.`);
      }
      if (sw && sw.row === null) throw new LevelError(`${file}, line ${i + 1}: give the switch's column and row, like 'switch 12,5'.`);
      secretLines.set(n, { switch: sw, lineNo: i + 1 });
      return;
    }
    const layerMatch = /^layer:\s*(\w*)\s*$/.exec(trimmed);
    if (layerMatch) {
      // A floating shelf layer (or a layer of things with no board): its grid
      // starts on the very next line (blank lines are empty rows).
      const kind = layerMatch[1] || 'shelf';
      if (!['shelf', 'things'].includes(kind)) throw new LevelError(`${file}, line ${i + 1}: write 'layer: shelf' (a floating shelf) or 'layer: things' (things with no board), not 'layer: ${layerMatch[1]}'.`);
      const b = { kind, no: layerBlocks.length + 1, gridLines: [], heightLines: null, lookLines: null, lineNo: i + 1 };
      layerBlocks.push(b);
      target = b.gridLines;
      return;
    }
    const layer = layerBlocks[layerBlocks.length - 1];
    if (layer?.kind === 'things' && /^(heights|looks):\s*$/.test(trimmed)) {
      throw new LevelError(`${file}, line ${i + 1}: layer ${layer.no} is a 'layer: things' block: it has no board, so no heights or looks grid. Things on it sit on whatever is under them.`);
    }
    if (/^heights:\s*$/.test(trimmed)) {
      if (layer) {
        if (layer.heightLines) throw new LevelError(`${file}, line ${i + 1}: this layer already has a heights grid. Start another one with 'layer:'.`);
        target = layer.heightLines = [];
        layer.heightLineNo = i + 1;
      } else target = heightLines = [];
      return;
    }
    if (/^looks:\s*$/.test(trimmed)) {
      if (layer) {
        if (layer.lookLines) throw new LevelError(`${file}, line ${i + 1}: this layer already has a looks grid. Start another one with 'layer:'.`);
        target = layer.lookLines = [];
      } else target = lookLines = [];
      return;
    }
    const inLayer = layer && (target === layer.gridLines || target === layer.heightLines || target === layer.lookLines);
    if (!inLayer && target.length === 0 && trimmed === '') return; // blank lines before a grid
    target.push({ text: line.replace(/\s+$/, ''), lineNo: i + 1 });
  });
  for (const list of [gridLines, heightLines ?? [], lookLines ?? [], ...layerBlocks.flatMap((b) => [b.gridLines, b.heightLines ?? [], b.lookLines ?? []])]) {
    while (list.length && list[list.length - 1].text === '') list.pop();
  }
  if (gridLines.length === 0) throw new LevelError(`${file}: no map grid found`);
  if (!par) throw new LevelError(`${file}: add a par time line above the map, like 'par: 150, bonus 10' (seconds, then coins).`);

  const height = gridLines.length;
  // Floating shelves are the 'layer:' / 'layer: shelf' blocks; shelf k (1, 2, ...) is the kth of them.
  const shelfBlocks = layerBlocks.filter((b) => b.kind === 'shelf');
  // The line a layer's row is on (rows after its last written line count on from there).
  const layerLine = (b, rows, row) => rows[row]?.lineNo ?? (rows.length ? rows[rows.length - 1].lineNo + row - rows.length + 1 : b.lineNo + 1 + row);
  /**
   * Where a cell is in the file, for messages. `row` can be a spot row: a
   * row on floating shelf layer k is k * height + row.
   */
  const where = (row, col) => {
    const k = Math.floor(row / height);
    if (k === 0) return `${file}, line ${gridLines[row].lineNo}, column ${col + 1}`;
    const b = shelfBlocks[k - 1];
    return `${file}, line ${layerLine(b, b.gridLines, row % height)}, column ${col + 1} (shelf layer ${b.no})`;
  };
  /** Where a thing is in the file: on a 'layer: things' block, its own line there (with "(layer N)"). */
  const whereThing = (t) => {
    if (!t.fromLayer) return where(t.vrow ?? t.row, t.col);
    const b = layerBlocks[t.fromLayer - 1];
    return `${file}, line ${layerLine(b, b.gridLines, t.row)}, column ${t.col + 1} (layer ${b.no})`;
  };
  const width = Math.max(...gridLines.map((l) => l.text.length));
  const cells = [];
  const things = [];
  const locks = new Map(); // "col,row" -> color, for locked doors
  const secretCells = new Map(); // "col,row" -> secret number
  const floorMarks = []; // snow and belt cells: { col, row, floor, belt }

  for (let row = 0; row < height; row++) {
    const text = gridLines[row].text.padEnd(width, ' ');
    const rowCells = [];
    for (let col = 0; col < width; col++) {
      const ch = text[col];
      const sym = SYMBOLS[ch];
      if (!sym) {
        throw new LevelError(`${where(row, col)}: unknown symbol '${ch}'. See the legend at the top of the file.`);
      }
      rowCells.push(sym.cell);
      if (sym.floor) floorMarks.push({ col, row, floor: sym.floor, belt: sym.belt });
      if (sym.lock) locks.set(`${col},${row}`, sym.lock);
      if (sym.secret) secretCells.set(`${col},${row}`, sym.secret);
      if (sym.thing) {
        things.push({ type: sym.thing, col, row, id: `${sym.thing}@${col},${row}`, ...(sym.boss && { boss: sym.boss }), ...(sym.color && { color: sym.color }), ...(sym.custom && { custom: ch, at: where(row, col) }) });
      }
    }
    cells.push(rowCells);
  }

  // Heights: an optional second grid of digits (blank or '.' = 0).
  const heights = cells.map((r) => r.map(() => 0));
  if (heightLines) {
    if (heightLines.length !== height) {
      const at = heightLines[Math.min(heightLines.length, height) - 1]?.lineNo ?? '?';
      throw new LevelError(
        `${file}, line ${at}: the heights grid has ${heightLines.length} rows; it needs ${height}, the same as the map.`,
      );
    }
    heightLines.forEach(({ text: line, lineNo }, row) => {
      if (line.length > width) {
        throw new LevelError(`${file}, line ${lineNo}, column ${width + 1}: the heights grid is wider than the map (${width} columns).`);
      }
      for (let col = 0; col < line.length; col++) {
        const ch = line[col];
        if (ch === ' ' || ch === '.') continue;
        if (!/[0-9]/.test(ch)) {
          throw new LevelError(`${file}, line ${lineNo}, column ${col + 1}: heights must be digits 0-9 (or '.'), not '${ch}'.`);
        }
        const h = Number(ch) * heightUnit;
        if (h > 0 && !SURFACES.includes(cells[row][col]) && !OBSTACLES.includes(cells[row][col]) && cells[row][col] !== 'secret') {
          throw new LevelError(
            `${file}, line ${lineNo}, column ${col + 1}: only floor cells and clutter can be raised; this one is ${cells[row][col]}.`,
          );
        }
        heights[row][col] = h;
      }
    });
  }

  // Looks: an optional third grid of letters (blank or '.' = default look).
  const looks = cells.map((r) => r.map(() => null));
  if (lookLines) {
    if (lookLines.length !== height) {
      const at = lookLines[Math.min(lookLines.length, height) - 1]?.lineNo ?? '?';
      throw new LevelError(`${file}, line ${at}: the looks grid has ${lookLines.length} rows; it needs ${height}, the same as the map.`);
    }
    lookLines.forEach(({ text: line, lineNo }, row) => {
      if (line.length > width) {
        throw new LevelError(`${file}, line ${lineNo}, column ${width + 1}: the looks grid is wider than the map (${width} columns).`);
      }
      for (let col = 0; col < line.length; col++) {
        const ch = line[col];
        if (ch === ' ' || ch === '.') continue;
        if (!LOOKS[ch]) {
          throw new LevelError(
            `${file}, line ${lineNo}, column ${col + 1}: unknown look '${ch}'. Use ${Object.keys(LOOKS).join(' ')} (or '.').`,
          );
        }
        const cell = cells[row]?.[col];
        // (A door can be a walk-in fridge's door, so 'w' may go on one too.)
        if ((ch === 'w' || ch === 'g' || ch === 'e') && !['floor', 'mixer', 'cooker', ...(ch === 'w' ? ['door'] : [])].includes(cell)) {
          const what = { w: "walk-in fridge floor 'w'", g: "grease 'g'", e: "ice 'e'" }[ch];
          throw new LevelError(`${file}, line ${lineNo}, column ${col + 1}: ${what} only goes on floor cells; this one is ${cell}.`);
        }
        looks[row][col] = LOOKS[ch];
      }
    });
    // Fridge walls must wrap a walk-in fridge.
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        if (cells[row][col] !== 'wall' || looks[row][col] !== 'fridge') continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(
          ([dc, dr]) => looks[row + dr]?.[col + dc] === 'cold',
        );
        if (!near) {
          const ln = lookLines[row]?.lineNo ?? '?';
          throw new LevelError(`${file}, line ${ln}, column ${col + 1}: a fridge wall 'f' on a '#' cell has to be next to walk-in fridge floor 'w'.`);
        }
      }
    }
  }

  // Snow and belts (Step 25): their look comes from the map symbol, so the
  // looks grid can't give them another one.
  const BELT_DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }; // [dCol, dRow]
  const belts = [];
  for (const m of floorMarks) {
    if (looks[m.row][m.col]) {
      const ln = lookLines?.[m.row]?.lineNo ?? '?';
      throw new LevelError(`${file}, line ${ln}, column ${m.col + 1}: that cell is ${m.floor === 'snow' ? "a snow drift '_'" : 'a conveyor belt'} on the map, so leave it '.' in the looks grid.`);
    }
    looks[m.row][m.col] = m.floor;
    if (m.belt) belts.push({ col: m.col, row: m.row, dir: m.belt, step: BELT_DIRS[m.belt] });
  }

  // Floating shelves: each 'layer:' block is a grid of what's on the shelves of
  // that layer (a space is no shelf), with a heights grid for each shelf's top.
  // Layer k stacks above layer k - 1, cell by cell. A spot row (for navigation
  // and messages) on layer k is k * height + row.
  const layersSoFar = [];
  const layers = shelfBlocks.map((b, i) => {
    const k = i + 1; // the shelf's spot layer (for navigation)
    const n = b.no; // its block number in the file (for messages)
    if (b.gridLines.length > height) {
      throw new LevelError(`${file}, line ${b.gridLines[height].lineNo}: shelf layer ${n} has ${b.gridLines.length} rows; the map has ${height}.`);
    }
    const lcells = [];
    for (let row = 0; row < height; row++) {
      const text = b.gridLines[row]?.text ?? '';
      if (text.length > width) throw new LevelError(`${where(k * height + row, width)}: shelf layer ${n} is wider than the map (${width} columns).`);
      const rowCells = [];
      for (let col = 0; col < width; col++) {
        const ch = text[col] ?? ' ';
        const sym = SYMBOLS[ch];
        if (!sym) throw new LevelError(`${where(k * height + row, col)}: unknown symbol '${ch}'. See the legend at the top of the file.`);
        if (!LAYER_SYMBOLS.includes(ch)) {
          throw new LevelError(`${where(k * height + row, col)}: a boss ('${ch}') can't go on a floating shelf. Bosses fight on their platform on the floor.`);
        }
        rowCells.push(sym.cell);
        const vrow = k * height + row;
        if (sym.lock) locks.set(`${col},${vrow}`, sym.lock);
        if (sym.secret) secretCells.set(`${col},${vrow}`, sym.secret);
        if (sym.thing) {
          things.push({ type: sym.thing, col, row, layer: k, vrow, id: `${sym.thing}@${col},${row},${k}`, ...(sym.color && { color: sym.color }), ...(sym.custom && { custom: ch, at: `${file}, shelf layer ${k}, row ${row + 1}, column ${col + 1}` }) });
        }
        // What's under a shelf has to hold it up from below: no outside, and no
        // walls or doors (on the map or a lower shelf: they go up to the ceiling).
        if (sym.cell !== 'void') {
          const unders = [cells[row][col], ...layersSoFar.map((l) => l.cells[row][col])];
          const under = unders.find((u, j) => (j === 0 && u === 'void') || ['wall', 'door', 'secret'].includes(u));
          if (under) {
            const what = { void: 'outside the level', wall: 'a wall', door: 'a door', secret: 'a secret wall' }[under];
            throw new LevelError(`${where(vrow, col)}: a floating shelf can't be over ${what}${unders.indexOf(under) > 0 ? ' on a lower shelf' : ''}. Put it over floor.`);
          }
        }
      }
      lcells.push(rowCells);
    }
    const lheights = lcells.map((r) => r.map(() => 0));
    const hl = b.heightLines ?? [];
    if (hl.length > height) throw new LevelError(`${file}, line ${hl[height].lineNo}: shelf layer ${n}'s heights grid has ${hl.length} rows; the map has ${height}.`);
    hl.forEach(({ text: line, lineNo }, row) => {
      if (line.length > width) throw new LevelError(`${file}, line ${lineNo}, column ${width + 1}: shelf layer ${n}'s heights grid is wider than the map (${width} columns).`);
      for (let col = 0; col < line.length; col++) {
        const ch = line[col];
        if (ch === ' ' || ch === '.') continue;
        if (!/[0-9]/.test(ch)) throw new LevelError(`${file}, line ${lineNo}, column ${col + 1}: heights must be digits 0-9 (or '.'), not '${ch}'.`);
        lheights[row][col] = Number(ch) * heightUnit;
      }
    });
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        // (Ramps and stairs get their height from their ends.)
        if (!['void', 'ramp', 'stairs'].includes(lcells[row][col]) && lheights[row][col] <= 0) {
          throw new LevelError(`${where(k * height + row, col)}: give this shelf a height in shelf layer ${n}'s heights grid (how high its top is).`);
        }
      }
    }
    // Its looks: stove burners, walk-in fridge floor, grease and ice.
    const llooks = lcells.map((r) => r.map(() => null));
    const ll = b.lookLines ?? [];
    if (ll.length > height) throw new LevelError(`${file}, line ${ll[height].lineNo}: shelf layer ${n}'s looks grid has ${ll.length} rows; the map has ${height}.`);
    ll.forEach(({ text: line, lineNo }, row) => {
      if (line.length > width) throw new LevelError(`${file}, line ${lineNo}, column ${width + 1}: shelf layer ${n}'s looks grid is wider than the map (${width} columns).`);
      for (let col = 0; col < line.length; col++) {
        const ch = line[col];
        if (ch === ' ' || ch === '.') continue;
        if (!LOOKS[ch]) throw new LevelError(`${file}, line ${lineNo}, column ${col + 1}: unknown look '${ch}'. Use ${Object.keys(LOOKS).join(' ')} (or '.').`);
        if (!LAYER_LOOKS.includes(ch)) {
          throw new LevelError(`${file}, line ${lineNo}, column ${col + 1}: a floating shelf can only have the looks ${LAYER_LOOKS.join(' ')} (stove, walk-in fridge floor, grease, ice), not '${ch}'.`);
        }
        const cell = lcells[row][col];
        const fits = ch === 's' ? cell !== 'void' : ['floor', 'mixer', 'cooker', ...(ch === 'w' ? ['door'] : [])].includes(cell);
        if (!fits) {
          const what = { s: "a stove 's'", w: "walk-in fridge floor 'w'", g: "grease 'g'", e: "ice 'e'" }[ch];
          throw new LevelError(`${file}, line ${lineNo}, column ${col + 1}: ${what} only goes on ${ch === 's' ? 'a shelf' : 'shelf floor cells'}; this one is ${cell === 'void' ? 'no shelf' : cell}.`);
        }
        llooks[row][col] = LOOKS[ch];
      }
    });
    const layer = { cells: lcells, heights: lheights, looks: llooks };
    layersSoFar.push(layer);
    return layer;
  });
  // A switch line names its shelf by block number (like the builder's layers);
  // from here on its layer is the shelf's spot layer.
  const switchBlock = new Map(); // secret number -> the block number its line named (for messages)
  for (const [n, line] of secretLines) {
    const sw = line.switch;
    if (!sw?.layer) continue;
    const b = layerBlocks[sw.layer - 1];
    if (!b) throw new LevelError(`${file}, line ${line.lineNo}: secret ${n}'s switch is on shelf layer ${sw.layer}, but this level has ${layerBlocks.length} layer${layerBlocks.length === 1 ? '' : 's'}.`);
    if (b.kind !== 'shelf') throw new LevelError(`${file}, line ${line.lineNo}: secret ${n}'s switch is on layer ${sw.layer}, which has no board. Put the switch on the floor or a shelf.`);
    switchBlock.set(n, sw.layer);
    sw.layer = shelfBlocks.indexOf(b) + 1;
  }
  // Layers with no board ('layer: things'): each thing on one sits on whatever is
  // under it at that cell: the top of the highest shelf below that layer (in
  // the file's order), or else the map's floor (at its height). It's stored
  // there, so navigation, the game and the 3D build treat it like any other
  // thing; `fromLayer` remembers its block for messages and the checker.
  const NOT_ON_LAYER = { E: "the exit 'E' sits in a wall line, and a layer has no walls" };
  for (const b of layerBlocks.filter((x) => x.kind === 'things')) {
    const lineOf = (row) => layerLine(b, b.gridLines, row);
    if (b.gridLines.length > height) throw new LevelError(`${file}, line ${b.gridLines[height].lineNo}: layer ${b.no} has ${b.gridLines.length} rows; the map has ${height}.`);
    const below = shelfBlocks.map((sb, i) => ({ sb, k: i + 1 })).filter(({ sb }) => sb.no < b.no).reverse();
    for (let row = 0; row < height; row++) {
      const text = b.gridLines[row]?.text ?? '';
      if (text.length > width) throw new LevelError(`${file}, line ${lineOf(row)}, column ${width + 1}: layer ${b.no} is wider than the map (${width} columns).`);
      for (let col = 0; col < text.length; col++) {
        const ch = text[col];
        if (ch === ' ' || ch === '.') continue;
        const at = `${file}, line ${lineOf(row)}, column ${col + 1} (layer ${b.no})`;
        const sym = SYMBOLS[ch];
        if (!sym) throw new LevelError(`${at}: unknown symbol '${ch}'. See the legend at the top of the file.`);
        if (sym.boss) throw new LevelError(`${at}: a boss ('${ch}') can't go on a layer. Bosses fight on their platform on the floor.`);
        if (NOT_ON_LAYER[ch]) throw new LevelError(`${at}: ${NOT_ON_LAYER[ch]}. Put it on the map or a shelf.`);
        if (!sym.thing) throw new LevelError(`${at}: a layer with no board ('layer: things') only holds things (enemies, pickups, keys, icicles, vents, checkpoints, the start, the recipe, a stash), not '${ch}'. Put it on the map or a shelf.`);
        const rest = below.find(({ k }) => layers[k - 1].cells[row][col] !== 'void');
        const k = rest ? rest.k : 0;
        things.push({ type: sym.thing, col, row, ...(k && { layer: k }), vrow: k * height + row, fromLayer: b.no, id: `${sym.thing}@${col},${row},L${b.no}`, ...(sym.color && { color: sym.color }), ...(sym.custom && { custom: ch, at }) });
      }
    }
  }
  /** What's at a spot (row = k * height + row on layer k). */
  const spotCell = (vrow, col) => {
    const k = Math.floor(vrow / height);
    if (vrow < 0 || col < 0 || col >= width || k > layers.length) return 'void';
    return k === 0 ? cells[vrow][col] : layers[k - 1].cells[vrow % height][col];
  };
  const spotHeight = (vrow, col) => {
    const k = Math.floor(vrow / height);
    return k === 0 ? heights[vrow][col] : layers[k - 1].heights[vrow % height][col];
  };
  /** Each grid: the map (layer 0), then each floating shelf layer, with a safe cell lookup. */
  const grids = [{ k: 0, cells, heights, looks }, ...layers.map((l, i) => ({ k: i + 1, ...l }))];
  for (const g of grids) g.at = (r, c) => (r < 0 || c < 0 || r >= height || c >= width ? 'void' : g.cells[r][c]);
  const whereSpot = where;

  const one = (type, symbol) => {
    const found = things.filter((t) => t.type === type);
    if (found.length === 0) throw new LevelError(`${file}: the map needs one '${symbol}' (${type}).`);
    if (found.length > 1) {
      const t = found[1];
      throw new LevelError(`${whereThing(t)}: only one '${symbol}' (${type}) is allowed.`);
    }
    return found[0];
  };
  const start = one('start', 'P');
  const exit = one('exit', 'E');
  const recipe = one('recipe', 'R');

  // Anything you can stand on must be closed in by walls, except the exit,
  // which gets a door on its open side.
  const cellAt = (r, c) => (r < 0 || c < 0 || r >= height || c >= width ? 'void' : cells[r][c]);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const cell = cells[row][col];
      if (cell === 'wall' || cell === 'void') continue;
      if (!exit.layer && row === exit.row && col === exit.col) continue;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (cellAt(row + dr, col + dc) === 'void') {
          throw new LevelError(`${where(row, col)}: this cell touches the outside. Close the level with '#' walls.`);
        }
      }
    }
  }
  // (An exit on a floating shelf goes against a wall on that shelf.)
  const exitAt = grids[exit.layer ?? 0].at;
  const exitSides = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  if (!exitSides.some(([dr, dc]) => exitAt(exit.row + dr, exit.col + dc) === 'floor')) {
    throw new LevelError(`${where(exit.vrow ?? exit.row, exit.col)}: the exit 'E' needs a floor cell next to it.`);
  }
  if (!exitSides.some(([dr, dc]) => (exit.layer ? ['wall'] : ['wall', 'void']).includes(exitAt(exit.row + dr, exit.col + dc)))) {
    throw new LevelError(`${where(exit.vrow ?? exit.row, exit.col)}: put the exit 'E' against a wall so it has a door.`);
  }

  const NAMES = { ladder: "ladder 'L'", ramp: "ramp '/'", stairs: "stairs 'B'" };
  const links = new Map();
  const isLanding = (r, c) => SURFACES.includes(cellAt(r, c)) && !CLIMBERS.includes(cellAt(r, c));
  const m = (v) => `${Number(v.toFixed(1))} m`;

  // Ladders lean on the one higher cell next to them (its floor, or a
  // floating shelf in it: the lowest spot there that's higher than the ladder).
  const spotLanding = (vrow, col) => SURFACES.includes(spotCell(vrow, col)) && !CLIMBERS.includes(spotCell(vrow, col));
  for (let vrow = 0; vrow < height * (layers.length + 1); vrow++) {
    const row = vrow % height;
    const k = Math.floor(vrow / height);
    for (let col = 0; col < width; col++) {
      if (spotCell(vrow, col) !== 'ladder') continue;
      const base = spotHeight(vrow, col);
      const higher = [];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (row + dr < 0 || row + dr >= height) continue;
        let best = null;
        for (let j = 0; j <= layers.length; j++) {
          const v = j * height + row + dr;
          if (!spotLanding(v, col + dc)) continue;
          const h = spotHeight(v, col + dc);
          if (h > base + 1e-6 && (!best || h < best.top)) best = { dc, dr, top: h, toRow: v };
        }
        if (best) higher.push(best);
      }
      if (higher.length !== 1) {
        throw new LevelError(`${where(vrow, col)}: the ${NAMES.ladder} needs exactly one higher floor cell next to it (found ${higher.length}).`);
      }
      const [up] = higher;
      links.set(`${col},${vrow}`, { dc: up.dc, dr: up.dr, base, top: up.top, kind: 'ladder', toRow: up.toRow, layer: k });
    }
  }

  /**
   * A landing spot in cell (r, c) on another layer than k that passes ok(h, j),
   * the lowest or highest one: { h, vrow }, or null.
   */
  const otherSpot = (r, c, k, ok, pick) => {
    if (r < 0 || r >= height || c < 0 || c >= width) return null;
    let best = null;
    for (let j = 0; j <= layers.length; j++) {
      const v = j * height + r;
      if (j === k || !spotLanding(v, c)) continue;
      const h = spotHeight(v, c);
      if (ok(h, j) && (!best || (pick === 'lowest' ? h < best.h : h > best.h))) best = { h, vrow: v };
    }
    return best;
  };

  // Ramps and stairs: a straight run of '/' or 'B' cells, from a lower floor
  // cell at one end (the bottom) to a higher one at the other end (the top).
  const runs = [];
  for (const g of grids) {
    // (Each layer on its own: its cells, heights and messages.)
    const off = g.k * height;
    const { cells, heights, at: cellAt } = g;
    const isLanding = (r, c) => SURFACES.includes(cellAt(r, c)) && !CLIMBERS.includes(cellAt(r, c));
    const where = (r, c) => whereSpot(off + r, c);
    const done = new Set();
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const kind = cells[row][col];
        if ((kind !== 'ramp' && kind !== 'stairs') || done.has(`${col},${row}`)) continue;
        // Every touching cell of the same kind belongs to this run.
        const group = [[col, row]];
        done.add(`${col},${row}`);
        for (let i = 0; i < group.length; i++) {
          const [c, r] = group[i];
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const key = `${c + dc},${r + dr}`;
            if (cellAt(r + dr, c + dc) === kind && !done.has(key)) {
              done.add(key);
              group.push([c + dc, r + dr]);
            }
          }
        }
        const name = NAMES[kind];
        // "this ramp needs" / "these stairs need"
        const it = kind === 'ramp' ? { this: 'this ramp', s: 's', it: 'it', is: 'is' } : { this: 'these stairs', s: '', it: 'them', is: 'are' };
        for (const [c, r] of group) {
          if (heights[r][c] !== 0) {
            throw new LevelError(`${where(r, c)}: leave the height blank on ${name} cells; they get their height from the floor cells at each end.`);
          }
        }
        const sameRow = group.every(([, r]) => r === row);
        const sameCol = group.every(([c]) => c === col);
        if (!sameRow && !sameCol) {
          throw new LevelError(`${where(row, col)}: ${it.this} ('${kind === 'ramp' ? '/' : 'B'}') bend${it.s} or ${it.is} more than one cell wide. Make ${it.it} one straight line of cells.`);
        }
        group.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        // Try each direction it could climb: the top is past one end, the bottom past the other.
        const dirs = [];
        if (sameRow) dirs.push([1, 0], [-1, 0]);
        if (sameCol) dirs.push([0, 1], [0, -1]);
        const options = [];
        for (const [dc, dr] of dirs) {
          const cellsUp = dc + dr > 0 ? group : [...group].reverse(); // bottom to top
          const [bc, br] = cellsUp[0];
          const [tc, tr] = cellsUp[cellsUp.length - 1];
          const [bR, bC, tR, tC] = [br - dr, bc - dc, tr + dr, tc + dc];
          const bOk = isLanding(bR, bC);
          const tOk = isLanding(tR, tC);
          if (bOk && tOk && heights[tR][tC] > heights[bR][bC] + 1e-6) {
            options.push({ dc, dr, cellsUp, h0: heights[bR][bC], h1: heights[tR][tC] });
            continue;
          }
          // An end on a floating shelf: only where this layer has no end that
          // works there. The top can be the lowest higher shelf in the end cell;
          // the bottom of a ramp on a shelf can be the highest lower spot.
          if (bOk) {
            const top = otherSpot(tR, tC, g.k, (h) => h > heights[bR][bC] + 1e-6, 'lowest');
            if (top) options.push({ dc, dr, cellsUp, h0: heights[bR][bC], h1: top.h, topRow: top.vrow });
          } else if (tOk && g.k > 0) {
            const bottom = otherSpot(bR, bC, g.k, (h, j) => j < g.k && h < heights[tR][tC] - 1e-6, 'highest');
            if (bottom) options.push({ dc, dr, cellsUp, h0: bottom.h, h1: heights[tR][tC], bottomRow: bottom.vrow });
          }
        }
        if (options.length === 0) {
          throw new LevelError(
            `${where(row, col)}: ${it.this} ('${kind === 'ramp' ? '/' : 'B'}') need${it.s} a lower floor cell at one end and a higher floor cell at the other end, in line with ${it.it}.`,
          );
        }
        if (options.length > 1) {
          throw new LevelError(`${where(row, col)}: can't tell which way ${it.this} go${kind === 'ramp' ? 'es' : ''} up; there's a higher floor cell at both ends.`);
        }
        const { dc, dr, cellsUp, h0, h1, topRow, bottomRow } = options[0];
        const n = cellsUp.length;
        const rise = h1 - h0;
        const angle = (Math.atan2(rise, n * cellSize) * 180) / Math.PI;
        const most = kind === 'ramp' ? maxRampSlope : maxStairSlope;
        if (angle > most + 1e-6) {
          const need = Math.ceil(rise / (cellSize * Math.tan((most * Math.PI) / 180)) - 1e-9);
          const short = n === 1 ? ' One cell is too short.' : '';
          throw new LevelError(
            `${where(cellsUp[0][1], cellsUp[0][0])}: too steep: ${it.this} climb${it.s} ${m(rise)} over ${m(n * cellSize)} (${Math.round(angle)}°); ` +
              `the most is ${most}°.${short} Make ${it.it} at least ${need} cells long.`,
          );
        }
        const run = { kind, cells: cellsUp, dc, dr, h0, h1, angle, layer: g.k, ...(topRow !== undefined && { topRow }), ...(bottomRow !== undefined && { bottomRow }) };
        runs.push(run);
        cellsUp.forEach(([c, r], i) => {
          const base = h0 + (rise * i) / n;
          const top = h0 + (rise * (i + 1)) / n;
          heights[r][c] = (base + top) / 2;
          links.set(`${c},${off + r}`, { dc, dr, base, top, kind, run, index: i, layer: g.k });
        });
      }
    }
  }

  // Doors sit in a 1-cell gap between two walls, with floor at the door's
  // height on both open sides.
  const doors = [];
  for (const g of grids) {
    const off = g.k * height;
    const { cells, heights, at: cellAt } = g;
    const where = (r, c) => whereSpot(off + r, c);
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        if (cells[row][col] !== 'door') continue;
        const lock = locks.get(`${col},${off + row}`) ?? null;
        const D = lock ? `locked door '${KEY_COLORS[lock].door}'` : "door 'D'";
        const wallsLR = cellAt(row, col - 1) === 'wall' && cellAt(row, col + 1) === 'wall';
        const wallsUD = cellAt(row - 1, col) === 'wall' && cellAt(row + 1, col) === 'wall';
        if (wallsLR === wallsUD) {
          throw new LevelError(
            `${where(row, col)}: a ${D} goes in a 1-cell gap between two walls: put '#' on both sides of it (left and right, or above and below) and nowhere else.`,
          );
        }
        // The two open sides: above and below for a door between left and right walls.
        const sides = wallsLR ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]];
        for (const [dr, dc] of sides) {
          const n = cellAt(row + dr, col + dc);
          const level = SURFACES.includes(n) && n !== 'door' && !RAMPS_AND_STAIRS.includes(n) && Math.abs(heights[row + dr][col + dc] - heights[row][col]) < 0.01;
          if (!level) {
            throw new LevelError(`${where(row, col)}: a ${D} needs plain floor at its own height on both open sides (no wall, door, ramp or stairs).`);
          }
        }
        doors.push({ col, row, axis: wallsLR ? 'x' : 'z', lock, layer: g.k, vrow: off + row }); // the panel runs along x (walls left and right) or z
      }
    }
  }

  // Secret walls: digits in a wall line, like a door ('#' or more secret wall
  // on two opposite sides, floor at its height on the other two).
  const secrets = [];
  for (const [key, n] of secretCells) {
    const [col, vrow] = key.split(',').map(Number);
    const row = vrow % height;
    const { heights, at: cellAt } = grids[Math.floor(vrow / height)];
    const closed = (r, c) => ['wall', 'secret'].includes(cellAt(r, c));
    const lr = closed(row, col - 1) && closed(row, col + 1);
    const ud = closed(row - 1, col) && closed(row + 1, col);
    const sides = lr && !ud ? [[-1, 0], [1, 0]] : ud && !lr ? [[0, -1], [0, 1]] : null;
    const floorOk = sides?.every(([dr, dc]) => {
      const nb = cellAt(row + dr, col + dc);
      return SURFACES.includes(nb) && nb !== 'door' && !RAMPS_AND_STAIRS.includes(nb) && Math.abs(heights[row + dr][col + dc] - heights[row][col]) < 0.01;
    });
    if (!floorOk) {
      throw new LevelError(
        `${where(vrow, col)}: a secret wall '${n}' goes in a wall line, like a door: wall (or more secret wall) on two opposite sides, and plain floor at its height on the other two.`,
      );
    }
    let s = secrets.find((x) => x.n === n);
    if (!s) {
      const sw = secretLines.get(n)?.switch ?? null;
      secrets.push((s = { n, cells: [], ways: ['walk', 'shoot', 'bomb', ...(sw ? ['switch'] : [])], switch: sw }));
    }
    s.cells.push({ col, row, axis: lr ? 'x' : 'z', layer: Math.floor(vrow / height), vrow });
  }
  for (const [n, line] of secretLines) {
    if (!secrets.some((s) => s.n === n)) throw new LevelError(`${file}, line ${line.lineNo}: there's no secret wall '${n}' in the map or on a shelf for this line.`);
    const sw = line.switch;
    const on = switchBlock.has(n) ? ` (shelf layer ${switchBlock.get(n)})` : '';
    if (sw && (sw.row < 0 || sw.row >= height || sw.col < 0 || sw.col >= width || grids[sw.layer].cells[sw.row][sw.col] !== 'floor')) {
      throw new LevelError(`${file}, line ${line.lineNo}: secret ${n}'s switch at column ${sw.col + 1}, row ${sw.row + 1}${on} must be on a plain floor cell.`);
    }
  }
  secrets.sort((a, b) => a.n - b.n);
  // Which secret each Secret Stash is behind: the secret walls its room touches
  // (walking the room's cells, ignoring heights). The checker makes sure it's exactly one.
  for (const t of things.filter((x) => x.type === 'stash')) {
    const off = (t.layer ?? 0) * height;
    const gcells = grids[t.layer ?? 0].cells;
    const seen = new Set([`${t.col},${t.row}`]);
    const todo = [[t.col, t.row]];
    const touches = new Set();
    while (todo.length) {
      const [c, r] = todo.pop();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc;
        const nr = r + dr;
        const k = `${nc},${nr}`;
        if (seen.has(k) || nr < 0 || nc < 0 || nr >= height || nc >= width) continue;
        seen.add(k);
        const sk = `${nc},${off + nr}`;
        if (secretCells.has(sk)) touches.add(secretCells.get(sk));
        else if (!['wall', 'void', 'door'].includes(gcells[nr][nc])) todo.push([nc, nr]);
      }
    }
    if (touches.size === 1) t.secret = [...touches][0];
  }
  for (const s of secrets) {
    const sw = s.switch;
    if (sw) things.push({ type: 'switch', col: sw.col, row: sw.row, id: `switch@${s.n}`, secret: s.n, ...(sw.layer && { layer: sw.layer, vrow: sw.layer * height + sw.row }) });
  }

  // Custom enemies: each symbol on the map needs its 'enemy' line, and each line
  // its symbol. A custom enemy is its base for every check (paths, flying...).
  const usedCustom = new Set();
  for (const t of things) {
    if (t.type !== 'customEnemy') continue;
    const r = customEnemies[t.custom];
    if (!r) throw new LevelError(`${t.at}: '${t.custom}' is a custom enemy symbol with no 'enemy ${t.custom}:' line above the map. Add one (the Level Builder writes it when you place a custom enemy).`);
    usedCustom.add(t.custom);
    t.type = r.base;
    delete t.at;
  }
  for (const sym of Object.keys(customEnemies)) {
    if (!usedCustom.has(sym)) throw new LevelError(`${file}: the 'enemy ${sym}:' line's symbol isn't anywhere on the map. Place it, or take the line out.`);
  }

  const blocks = layerBlocks.map((b) => ({ kind: b.kind, ...(b.kind === 'shelf' && { shelf: shelfBlocks.indexOf(b) + 1 }) }));
  return { name, file, par, theme, width, height, cells, heights, looks, layers, blocks, links, runs, things, start, exit, recipe, where, whereThing, doors, doorTiming, secrets, bossSpot, customGuns, customEnemies, belts };
}

/** Cells you can stand on. */
/** A thing's name for messages, e.g. 'moldyDough' -> 'Moldy Dough' (a thing or a type). */
function thingName(t) {
  const type = t.type ?? t;
  if (type === 'switch') return 'secret switch';
  const sym = t.color ? KEY_COLORS[t.color].key : Object.keys(SYMBOLS).find((k) => SYMBOLS[k].thing === type);
  return PIECES.find((p) => p.sym === sym)?.name ?? type;
}

export function isWalkable(cell) {
  return SURFACES.includes(cell);
}

/**
 * Design checks beyond parsing: everything can be reached from the start
 * (walking, jumping, climbing ladders and riding toaster pads), Crumb Spitters
 * stay rare and there are few placed donuts. `moves` are the player's
 * abilities for navigation.js. Returns a list of problem messages.
 */
export function checkLevel(level, limits, moves = {}) {
  const problems = [];
  // Shelves and layers with no board share one limit.
  const blocks = level.blocks?.length ?? level.layers?.length ?? 0;
  if (limits.maxLayers !== undefined && blocks > limits.maxLayers) {
    problems.push(`${level.file}: ${blocks} shelves and layers ('layer:' blocks); the limit is ${limits.maxLayers} per level.`);
  }
  const W = level.width;
  const H = level.height;
  /** A thing's spot row: its row, plus layer * height on a floating shelf. */
  const vrow = (t) => t.vrow ?? t.row;
  const at = (t) => vrow(t) * W + t.col;
  const whereT = (t) => (level.whereThing ? level.whereThing(t) : level.where(vrow(t), t.col));
  // Keys and locked doors. `held` is the key colors you have right now; the
  // player can't go through a locked door without its key.
  const held = new Set();
  const lockAt = new Map(level.doors.filter((d) => d.lock).map((d) => [vrow(d) * W + d.col, d.lock]));
  const locked = (c, r) => lockAt.has(r * W + c) && !held.has(lockAt.get(r * W + c));
  const keys = level.things.filter((t) => t.type === 'key');
  const colors = (set) => [...set].map((c) => KEY_COLORS[c].name).join(' and ');

  // Secrets: a nav where some secret walls are open (their cells count as floor).
  const secrets = level.secrets ?? [];
  const secretOf = new Map(secrets.flatMap((sc) => sc.cells.map((c) => [vrow(c) * W + c.col, sc.n])));
  /** What's at a spot (a map cell, or a cell on a floating shelf layer). */
  const spotCell = (r, c) => (r < H ? level.cells[r]?.[c] : level.layers?.[Math.floor(r / H) - 1]?.cells[r % H]?.[c]);
  const navs = new Map();
  function navWith(open) {
    const id = [...open].sort().join(',');
    if (!navs.has(id)) {
      const opened = (grid, k) => grid.map((row, r) => row.map((cell, c) => (cell === 'secret' && open.includes(secretOf.get((k * H + r) * W + c)) ? 'floor' : cell)));
      const cells = opened(level.cells, 0);
      const layers = (level.layers ?? []).map((l, i) => ({ ...l, cells: opened(l.cells, i + 1) }));
      navs.set(id, createNav({ ...level, cells, layers }, { ...moves, locked }));
    }
    return navs.get(id);
  }
  // Key stages: what you can reach with no keys, then with every key found so
  // far, until no new key turns up. The last stage is everything you can reach.
  function keyStages(nav) {
    held.clear();
    const stages = [];
    for (;;) {
      const reach = nav.reachable(level.start.col, vrow(level.start), 'player');
      stages.push({ held: new Set(held), reach });
      const found = keys.filter((k) => reach.has(at(k)) && !held.has(k.color));
      if (!found.length) break;
      for (const k of found) held.add(k.color);
    }
    const out = { stages, reach: stages[stages.length - 1].reach, held: new Set(held) };
    held.clear();
    return out;
  }
  const allSecrets = secrets.map((sc) => sc.n);
  const open = keyStages(navWith(allSecrets)); // every secret open
  const shut = secrets.length ? keyStages(navWith([])) : open; // every secret shut
  const reach = open.reach;
  const allHeld = open.held;

  for (const t of level.things) {
    if (t.type === 'start' || t.type === 'vent' || t.type === 'spout' || t.type === 'icicle' || t.type === 'switch' || t.type === 'stash') continue; // checked below
    if (!reach.has(at(t))) {
      if (t.type === 'key') {
        problems.push(
          `${whereT(t)}: the ${KEY_COLORS[t.color].name} cutter can't be reached: it's behind a locked door it opens, ` +
            `or behind a door whose key you can't get first.`,
        );
      } else {
        problems.push(`${whereT(t)}: the ${thingName(t)} can't be reached from the start (walking, jumping, ladders, toaster pads or keys you can get).`);
      }
    } else if (t.type === 'key' && !shut.reach.has(at(t))) {
      problems.push(`${whereT(t)}: the ${KEY_COLORS[t.color].name} cutter can only be reached through a secret wall. Secrets are extras: keys can't be behind them.`);
    }
  }
  // Secrets are extras: the recipe and the exit can't need one.
  for (const [t, what] of [[level.recipe, 'recipe'], [level.exit, 'exit']]) {
    if (reach.has(at(t)) && !shut.reach.has(at(t))) {
      problems.push(`${whereT(t)}: the ${what} can only be reached through a secret wall. Secrets are extras: the recipe and the exit can't be behind them.`);
    }
  }
  // Every locked door needs a key of its color, and every key a door.
  for (const [color, info] of Object.entries(KEY_COLORS)) {
    const door = level.doors.find((d) => d.lock === color);
    const key = keys.find((k) => k.color === color);
    if (door && !key) problems.push(`${whereT(door)}: the ${info.name} door '${info.door}' needs a ${info.name} cutter '${info.key}' somewhere in the level.`);
    if (key && !door) problems.push(`${whereT(key)}: the ${info.name} cutter '${info.key}' has no ${info.name} door '${info.door}' to open.`);
  }

  // Each secret: its wall faces floor you can reach with it shut, its switch
  // (if any) can be reached without it, and exactly one Secret Stash is behind it.
  const without = new Map(secrets.map((sc) => [sc.n, keyStages(navWith(allSecrets.filter((n) => n !== sc.n))).reach]));
  const stashes = level.things.filter((t) => t.type === 'stash');
  const owners = new Map(stashes.map((t) => [t, secrets.filter((sc) => !without.get(sc.n).has(at(t))).map((sc) => sc.n)]));
  const shared = new Set(); // secrets that lead into a room with another secret's way in
  for (const t of stashes) {
    const o = owners.get(t);
    if (!reach.has(at(t))) problems.push(`${whereT(t)}: the Secret Stash can't be reached, even with every secret wall open.`);
    else if (o.length === 0 && !shut.reach.has(at(t))) {
      // Behind secret walls, but more than one of them leads into its room.
      const ways = secrets.filter((sc) => keyStages(navWith([sc.n])).reach.has(at(t))).map((sc) => sc.n);
      ways.forEach((n) => shared.add(n));
      problems.push(`${whereT(t)}: this Secret Stash's room has more than one secret wall into it (${ways.join(' and ')}). Give each secret its own room with its own stash.`);
    } else if (o.length === 0) problems.push(`${whereT(t)}: this Secret Stash isn't behind a secret wall. Put it in the room behind one.`);
    else if (o.length > 1) problems.push(`${whereT(t)}: this Secret Stash is behind ${o.length} secret walls (${o.join(' and ')}). Put each stash behind just one.`);
  }
  for (const sc of secrets) {
    const first = sc.cells[0];
    const w = without.get(sc.n);
    const facing = sc.cells.some((cl) =>
      [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => w.has((vrow(cl) + dr) * W + cl.col + dc) && spotCell(vrow(cl) + dr, cl.col + dc) !== 'secret'),
    );
    if (!facing) problems.push(`${whereT(first)}: you can't get next to secret wall ${sc.n} while it's shut, so you could never open it.`);
    const swRow = sc.switch && (sc.switch.layer ?? 0) * H + sc.switch.row;
    if (sc.switch && !w.has(swRow * W + sc.switch.col)) {
      problems.push(`${level.where(swRow, sc.switch.col)}: secret ${sc.n}'s switch can't be reached without opening secret ${sc.n} first.`);
    }
    const mine = stashes.filter((t) => owners.get(t).length === 1 && owners.get(t)[0] === sc.n).length;
    if (mine === 0 && !shared.has(sc.n)) problems.push(`${whereT(first)}: secret ${sc.n} needs a Secret Stash '$' in the room behind it.`);
    if (mine > 1) problems.push(`${whereT(first)}: secret ${sc.n} has ${mine} Secret Stashes; put just one in its room.`);
  }
  if (secrets.length > (limits.maxSecrets ?? 9)) problems.push(`${level.file}: ${secrets.length} secrets; the limit is ${limits.maxSecrets ?? 9} per level.`);

  // Traps: places you can get to but can't get back out of to the recipe and
  // exit. Checked at each key stage: with the keys you hold then, plus any you
  // could still pick up from there. Checked with every secret open, and again
  // with switch-only secrets shut (you might be stuck before you find the switch).
  const goalsReachable = reach.has(at(level.recipe)) && reach.has(at(level.exit));
  const reported = new Set();
  function traps(nav, { stages }, note = '') {
    const escapes = new Map();
    function escape(keySet) {
      const id = [...keySet].sort().join(',');
      if (escapes.has(id)) return escapes.get(id);
      // Keys you don't have yet that are still worth getting from here.
      const later = Object.keys(KEY_COLORS)
        .filter((c) => !keySet.has(c) && keys.some((k) => k.color === c))
        .map((c) => [c, escape(new Set([...keySet, c]))]);
      held.clear();
      for (const c of keySet) held.add(c);
      const toRecipe = nav.canReachTo(level.recipe.col, vrow(level.recipe));
      const toExit = nav.canReachTo(level.exit.col, vrow(level.exit));
      const out = { toRecipe, toExit, ok: new Set([...toRecipe].filter((k) => toExit.has(k))) };
      for (const [c, after] of later) {
        for (const k of keys.filter((x) => x.color === c && after.ok.has(at(x)))) {
          held.clear();
          for (const h of keySet) held.add(h);
          for (const cell of nav.canReachTo(k.col, vrow(k))) out.ok.add(cell);
        }
      }
      escapes.set(id, out);
      return out;
    }
    const seen = new Set();
    for (const stage of stages) {
      const esc = escape(stage.held);
      const trapped = new Set([...stage.reach].filter((k) => !esc.ok.has(k) && !seen.has(k)));
      const missingKeys = new Set([...allHeld].filter((c) => !stage.held.has(c)));
      const when = missingKeys.size ? ` before you have the ${colors(missingKeys)} cutter${missingKeys.size > 1 ? 's' : ''}` : '';
      for (const k of trapped) {
        if (seen.has(k)) continue;
        // Group touching trap cells into one area, reported at its first cell.
        const area = [k];
        seen.add(k);
        for (let i = 0; i < area.length; i++) {
          const c = area[i] % W;
          const r = (area[i] - c) / W;
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const n = (r + dr) * W + (c + dc);
            // (Neighbors on the same layer only.)
            if (c + dc < 0 || c + dc >= W || r + dr < 0 || Math.floor((r + dr) / H) !== Math.floor(r / H)) continue;
            if (trapped.has(n) && !seen.has(n)) {
              seen.add(n);
              area.push(n);
            }
          }
        }
        const first = Math.min(...area);
        if (reported.has(first)) continue;
        reported.add(first);
        const c = first % W;
        const r = (first - c) / W;
        const missing = [!esc.toRecipe.has(first) && 'the recipe', !esc.toExit.has(first) && 'the exit'].filter(Boolean).join(' or ') || 'the recipe and the exit';
        const more = area.length > 1 ? ` (and ${area.length - 1} cells around it)` : '';
        problems.push(`${level.where(r, c)}: trap! You can get here${more}${when}${note} but can't get back to ${missing}. Add a ladder, stairs or a toaster pad out.`);
      }
    }
    held.clear();
  }
  if (goalsReachable) {
    traps(navWith(allSecrets), open); // (any secret wall opens by walking into it, from either side)
  }

  const bosses = level.things.filter((t) => t.type === 'boss');
  if (bosses.length > (limits.maxBosses ?? 1)) {
    problems.push(`${level.file}: ${bosses.length} bosses ('G' or 'K'); the limit is ${limits.maxBosses ?? 1} per level.`);
  }
  for (const b of bosses.slice(0, 1)) {
    const pf = bossPlatform(level, b.col, b.row);
    const wide = pf.maxCol - pf.minCol + 1;
    const deep = pf.maxRow - pf.minRow + 1;
    const min = limits.minBossPlatform ?? 6;
    if (wide < min || deep < min || pf.cells.size < min * min) {
      problems.push(
        `${level.where(b.row, b.col)}: the boss's platform (the floor cells joined to it at the same height) is ` +
          `${wide}×${deep} cells; make it at least ${min}×${min}.`,
      );
    }
    if (!pf.cells.has(level.recipe.row * level.width + level.recipe.col)) {
      problems.push(`${level.where(b.row, b.col)}: the boss guards the recipe, so put the recipe 'R' on the boss's platform (same height, joined to it).`);
    }
    // Cherry Bombs grow back, so one on the platform could be farmed during the fight.
    for (const t of level.things) {
      if (t.type === 'bomb' && pf.cells.has(t.row * level.width + t.col)) {
        problems.push(`${whereT(t)}: a Cherry Bomb '*' on the boss's platform would grow back during the fight. Move it off the platform.`);
      }
    }
  }
  const donuts = level.things.filter((t) => t.type === 'donut').length;
  if (donuts > limits.maxDonuts) {
    problems.push(`${level.file}: ${donuts} placed donuts; the limit is ${limits.maxDonuts} per level.`);
  }
  for (const [type, sym, max] of [['vent', 'V', limits.maxVents], ['icicle', 'I', limits.maxIcicles], ['spout', '|', limits.maxSpouts]]) {
    const n = level.things.filter((t) => t.type === type).length;
    if (max !== undefined && n > max) problems.push(`${level.file}: ${n} ${thingName(type)}s ('${sym}'); the limit is ${max} per level.`);
  }
  // Floating shelves: enough room under each one for anyone to walk under it,
  // and nothing under it that would hit it.
  const layers = level.layers ?? [];
  const gap = moves.shelfGap ?? 4;
  const boss = level.things.find((t) => t.type === 'boss');
  const bossCells = boss ? bossPlatform(level, boss.col, boss.row).cells : new Set();
  const lowRuns = new Set();
  layers.forEach((layer, i) => {
    const k = i + 1;
    for (let row = 0; row < H; row++) {
      for (let col = 0; col < W; col++) {
        if (layer.cells[row][col] === 'void') continue;
        // Its lowest point (a floating ramp or stairs: the low end of the run,
        // since its underside is flat).
        const own = level.links.get(`${col},${k * H + row}`);
        const run = own && own.kind !== 'ladder' ? own.run : null;
        const top = run ? run.h0 : layer.heights[row][col];
        const here = level.where(k * H + row, col);
        // The highest thing under it: the floor (a ramp's high end) or a lower shelf.
        const highest = (j, h) => {
          const l = level.links.get(`${col},${j * H + row}`);
          return l ? Math.max(l.top, l.base) : h; // (a ladder reaches up to its top)
        };
        let below = highest(0, level.heights[row][col]);
        for (let j = 0; j < i; j++) if (layers[j].cells[row][col] !== 'void') below = Math.max(below, highest(j + 1, layers[j].heights[row][col]));
        if (top - below < gap - 1e-6 && !(run && lowRuns.has(run))) {
          if (run) lowRuns.add(run); // (once per run)
          const what = run ? `the ${run.kind === 'ramp' ? 'floating ramp' : 'floating stairs'} here starts only` : 'this shelf is only';
          problems.push(`${here}: ${what} ${Number((top - below).toFixed(1))} m above what's under it; its top needs to be at least ${gap} m above what's under it so everyone fits underneath.`);
        }
        const under = (type) => level.things.some((t) => t.type === type && t.col === col && t.row === row && (t.layer ?? 0) < k);
        const toasterUnder = level.cells[row][col] === 'toaster' || layers.slice(0, i).some((l) => l.cells[row][col] === 'toaster');
        if (toasterUnder) problems.push(`${here}: a toaster pad under a floating shelf would launch you into it. Move the pad or the shelf.`);
        if (under('icicle')) problems.push(`${here}: an icicle hangs from the ceiling, so it can't be under a floating shelf.`);
        if (bossCells.has(row * W + col)) problems.push(`${here}: a floating shelf can't be over the boss's platform (the boss is too big to fit under it).`);
      }
    }
  });
  problems.push(...layerThingProblems(level));
  // Snow drifts and conveyor belts (Step 25).
  const looksAt = (c, r) => level.looks?.[r]?.[c] ?? null;
  const inMap = (c, r) => c >= 0 && r >= 0 && c < W && r < H;
  const CLIMBS = ['ladder', 'ramp', 'stairs', 'toaster'];
  const near8 = (c, r, d = 1) => {
    const out = [];
    for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) if ((dr || dc) && inMap(c + dc, r + dr)) out.push([c + dc, r + dr]);
    return out;
  };
  const vents = new Set(level.things.filter((t) => t.type === 'vent' && !t.layer).map((t) => t.row * W + t.col));
  const snowGap = moves.snowClearance ?? 2;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      if (looksAt(c, r) !== 'snow') continue;
      const here = level.where(r, c);
      if (bossCells.has(r * W + c)) problems.push(`${here}: no snow drifts on a boss's platform.`);
      // Snow slows you, so it stays away from any ledge or climb you might need a run-up for.
      const ledge = near8(c, r, snowGap).find(([cc, rr]) => CLIMBS.includes(level.cells[rr][cc]) || (SURFACES.includes(level.cells[rr][cc]) && level.heights[rr][cc] !== level.heights[r][c]));
      if (ledge) problems.push(`${here}: a snow drift can't be within ${snowGap} cells of a ledge, ladder, ramp, stairs or toaster pad (${level.where(ledge[1], ledge[0])}).`);
    }
  }
  if ((level.belts ?? []).length && (moves.beltPush ?? 0) >= (moves.walkSpeed ?? Infinity)) problems.push(`${level.file}: belts push faster than you walk; you couldn't walk off one.`);
  for (const b of level.belts ?? []) {
    const here = level.where(b.row, b.col);
    if (bossCells.has(b.row * W + b.col)) problems.push(`${here}: no conveyor belts on a boss's platform.`);
    // Where it pushes you: never off the map, into a pit or down a drop.
    const [nc, nr] = [b.col + b.step[0], b.row + b.step[1]];
    const next = inMap(nc, nr) ? level.cells[nr][nc] : null;
    if (!next || next === 'void') problems.push(`${here}: this belt pushes off the map; point it at floor or a wall.`);
    else if (SURFACES.includes(next) && level.heights[nr][nc] < level.heights[b.row][b.col]) problems.push(`${here}: this belt pushes you off a drop (${level.where(nr, nc)}); point it at floor at its own height or a wall.`);
    for (const [cc, rr] of near8(b.col, b.row)) {
      const cell = level.cells[rr][cc];
      const look = looksAt(cc, rr);
      if ([...CLIMBS, 'mixer'].includes(cell)) problems.push(`${here}: a belt can't be next to a ladder, ramp, stairs, toaster pad or mixer (${level.where(rr, cc)}).`);
      else if (vents.has(rr * W + cc) || ['snow', 'cold', 'ice', 'grease'].includes(look)) problems.push(`${here}: a belt can't be next to a frost vent, snow, cold floor, ice or grease (${level.where(rr, cc)}).`);
    }
    // Nothing sits on a belt (a 'layer: things' block could put something there).
    const on = level.things.find((t) => t.col === b.col && t.row === b.row && (t.layer ?? 0) === 0);
    if (on) problems.push(`${here}: nothing can sit on a conveyor belt (${on.type}).`);
  }
  // Cocoa spouts: on the floor, off a boss platform, away from belts (a belt
  // could carry you into a column) and not right by the start.
  const beltCells = new Set((level.belts ?? []).map((b) => b.row * W + b.col));
  for (const t of level.things.filter((x) => x.type === 'spout')) {
    const here = whereT(t);
    if (t.layer) problems.push(`${here}: cocoa spouts go on the floor, not on a shelf or layer.`);
    if (bossCells.has(t.row * W + t.col)) problems.push(`${here}: no cocoa spouts on a boss's platform.`);
    const belt = near8(t.col, t.row).find(([cc, rr]) => beltCells.has(rr * W + cc));
    if (belt) problems.push(`${here}: a cocoa spout can't be next to a conveyor belt (${level.where(belt[1], belt[0])}).`);
    if (level.start && Math.max(Math.abs(level.start.col - t.col), Math.abs(level.start.row - t.row)) <= 1) problems.push(`${here}: a cocoa spout can't be right next to the start.`);
  }
  return problems;
}

/** Things that hang (from the ceiling) or fly, so they don't need anything under them. */
const HANGS_OR_FLIES = new Set(['icicle', 'creamPuff']);
/** Why a thing can't sit on a cell that isn't plain floor. */
const CANT_SIT = {
  ladder: 'you climb there, so nothing can sit on it',
  ramp: "it's a slope, so nothing can sit on it",
  stairs: "they're a climb, so nothing can sit on them",
  toaster: 'the pad would launch it',
  door: 'the door would shut on it',
};
/** A cell type's name for messages (from the palette), e.g. 'mixer' -> 'mixer', 'oven' -> 'tin can'. */
function cellName(cell) {
  const p = PIECES.find((q) => SYMBOLS[q.sym]?.cell === cell && !SYMBOLS[q.sym].thing);
  return (p?.name ?? cell).toLowerCase();
}

/**
 * Checks for things on layers with no board ('layer: things'): each sits on
 * whatever is under it, so it needs something to sit on (unless it hangs or
 * flies), and one spot has room for one thing that sits there, one icicle and
 * one Cream Puff.
 */
function layerThingProblems(level) {
  const problems = [];
  const H = level.height;
  const at = (t) => `${t.vrow ?? t.row},${t.col}`;
  const spotCell = (t) => {
    const k = Math.floor((t.vrow ?? t.row) / H);
    return k === 0 ? level.cells[t.row][t.col] : level.layers[k - 1].cells[t.row][t.col];
  };
  const name = (t) => {
    const n = thingName(t).toLowerCase();
    return `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`;
  };
  const spots = new Map();
  for (const t of level.things) spots.set(at(t), [...(spots.get(at(t)) ?? []), t]);
  for (const list of spots.values()) {
    const onLayer = list.filter((t) => t.fromLayer);
    if (!onLayer.length) continue;
    for (const t of onLayer) {
      const cell = spotCell(t);
      const where = level.whereThing(t);
      if (cell === 'void') problems.push(`${where}: ${name(t)} would float: there's nothing under it (outside the level).`);
      else if (cell === 'wall' || cell === 'secret') problems.push(`${where}: ${name(t)} would be inside ${cell === 'wall' ? 'a wall' : 'a secret wall'} under it. Move it over floor.`);
      else if (cell !== 'floor' && !HANGS_OR_FLIES.has(t.type)) {
        problems.push(`${where}: ${name(t)} can't sit on ${/^[aeiou]/.test(cellName(cell)) ? 'an' : 'a'} ${cellName(cell)}: ${CANT_SIT[cell] ?? 'it would be inside it'}.`);
      }
    }
    // Two things in one spot: only one of each kind (sits, hangs, flies) fits.
    const share = (kind, reason) => {
      const group = list.filter(kind);
      if (group.length < 2) return;
      const t = group.find((x) => x.fromLayer) ?? group[1];
      const other = group.find((x) => x !== t);
      problems.push(`${level.whereThing(t)}: ${name(t)} and ${name(other)} can't share this spot: ${reason}. Move one to another cell.`);
    };
    share((t) => !HANGS_OR_FLIES.has(t.type), "they'd sit in the same spot");
    share((t) => t.type === 'icicle', 'only one icicle can hang there');
    share((t) => t.type === 'creamPuff', "they'd start in the same spot");
  }
  return problems;
}
