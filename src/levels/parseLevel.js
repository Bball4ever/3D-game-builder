import { createNav } from './navigation.js';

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
  V: { cell: 'floor', thing: 'vent' },
  I: { cell: 'floor', thing: 'icicle' },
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
  { sym: '1', group: 'Secrets', name: 'Secret wall', tip: "A wall that opens. The digit (1-9) is which secret; cells with the same digit open together. Put it in a wall line like a door, with floor on both open sides. Pick how it opens in the Secrets panel." },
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

/** Level themes: how a level looks ('theme:' line; kitchen is the default). */
export const THEMES = ['kitchen', 'freezer'];

/** Cells with something solid on them (you jump onto some; mixers and cookers are hazards). */
export const OBSTACLES = ['counter', 'flour', 'oven', 'shelf', 'mixer', 'cooker'];
/** Cells you can stand on (at the cell's height from the heights grid). */
export const SURFACES = ['floor', 'ladder', 'ramp', 'stairs', 'toaster', 'door'];
/** Cells that climb: ladders lean on one higher cell; ramps and stairs run between a lower and a higher cell. */
export const CLIMBERS = ['ladder', 'ramp', 'stairs'];
const RAMPS_AND_STAIRS = ['ramp', 'stairs'];
export const ENEMY_TYPES = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkleSwarm', 'creamPuff'];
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
export function parseLevel(text, file = 'level', { heightUnit = 1, cellSize = 2, maxRampSlope = 30, maxStairSlope = 40, doorLimits = null } = {}) {
  const lines = text.replace(/\r/g, '').split('\n');
  let name = file;
  let par = null; // { seconds, bonus }
  let doorTiming = null; // { openDistance, closeDelay } from an optional 'doors:' line
  let theme = 'kitchen'; // from an optional 'theme:' line
  const secretLines = new Map(); // secret number -> { ways: Set, switch: { col, row } | null, lineNo } from 'secret N:' lines
  const gridLines = []; // { text, lineNo }
  let heightLines = null; // lines after 'heights:', if any
  let lookLines = null; // lines after 'looks:', if any
  let target = gridLines;
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//')) return;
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
    if (/^secret\b/.test(trimmed) && gridLines.length === 0) {
      const m = /^secret\s+([1-9])\s*:\s*(.*)$/.exec(trimmed);
      const how = "write a secret line like 'secret 1: walk, shoot, bomb, switch 12,5' (the secret's digit, then any of walk, shoot, bomb and switch with its column,row)";
      if (!m) throw new LevelError(`${file}, line ${i + 1}: ${how}.`);
      const n = Number(m[1]);
      if (secretLines.has(n)) throw new LevelError(`${file}, line ${i + 1}: secret ${n} already has a line.`);
      const ways = new Set();
      let sw = null;
      if (m[2].split(',').some((x) => x.trim() === 'switch')) {
        throw new LevelError(`${file}, line ${i + 1}: secret ${n} opens by a switch, so it needs the switch's spot: write its column and row, like 'switch 12,5' (in the builder, use Place switch).`);
      }
      for (const part of m[2].split(',').map((x) => x.trim())) {
        const w = /^(walk|shoot|bomb)$/.exec(part);
        const sm = /^switch\s+(\d+)$/.exec(part);
        if (w) ways.add(w[1]);
        else if (sm && !sw) {
          sw = { col: Number(sm[1]) - 1, row: null }; // the row comes next, after the comma
          ways.add('switch');
        } else if (sw && sw.row === null && /^\d+$/.test(part)) sw.row = Number(part) - 1;
        else throw new LevelError(`${file}, line ${i + 1}: '${part}' isn't a way to open a secret: ${how}.`);
      }
      if (sw && sw.row === null) throw new LevelError(`${file}, line ${i + 1}: give the switch's column and row, like 'switch 12,5'.`);
      if (!ways.size) throw new LevelError(`${file}, line ${i + 1}: secret ${n} needs at least one way to open: ${how}.`);
      secretLines.set(n, { ways, switch: sw, lineNo: i + 1 });
      return;
    }
    if (/^heights:\s*$/.test(trimmed)) {
      target = heightLines = [];
      return;
    }
    if (/^looks:\s*$/.test(trimmed)) {
      target = lookLines = [];
      return;
    }
    if (target.length === 0 && trimmed === '') return; // blank lines before a grid
    target.push({ text: line.replace(/\s+$/, ''), lineNo: i + 1 });
  });
  for (const list of [gridLines, heightLines ?? [], lookLines ?? []]) {
    while (list.length && list[list.length - 1].text === '') list.pop();
  }
  if (gridLines.length === 0) throw new LevelError(`${file}: no map grid found`);
  if (!par) throw new LevelError(`${file}: add a par time line above the map, like 'par: 150, bonus 10' (seconds, then coins).`);

  const where = (row, col) => `${file}, line ${gridLines[row].lineNo}, column ${col + 1}`;
  const height = gridLines.length;
  const width = Math.max(...gridLines.map((l) => l.text.length));
  const cells = [];
  const things = [];
  const locks = new Map(); // "col,row" -> color, for locked doors
  const secretCells = new Map(); // "col,row" -> secret number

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
      if (sym.lock) locks.set(`${col},${row}`, sym.lock);
      if (sym.secret) secretCells.set(`${col},${row}`, sym.secret);
      if (sym.thing) {
        things.push({ type: sym.thing, col, row, id: `${sym.thing}@${col},${row}`, ...(sym.boss && { boss: sym.boss }), ...(sym.color && { color: sym.color }) });
      }
    }
    cells.push(rowCells);
  }

  const one = (type, symbol) => {
    const found = things.filter((t) => t.type === type);
    if (found.length === 0) throw new LevelError(`${file}: the map needs one '${symbol}' (${type}).`);
    if (found.length > 1) {
      const t = found[1];
      throw new LevelError(`${where(t.row, t.col)}: only one '${symbol}' (${type}) is allowed.`);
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
      if (row === exit.row && col === exit.col) continue;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (cellAt(row + dr, col + dc) === 'void') {
          throw new LevelError(`${where(row, col)}: this cell touches the outside. Close the level with '#' walls.`);
        }
      }
    }
  }
  const exitSides = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  if (!exitSides.some(([dr, dc]) => cellAt(exit.row + dr, exit.col + dc) === 'floor')) {
    throw new LevelError(`${where(exit.row, exit.col)}: the exit 'E' needs a floor cell next to it.`);
  }
  if (!exitSides.some(([dr, dc]) => ['wall', 'void'].includes(cellAt(exit.row + dr, exit.col + dc)))) {
    throw new LevelError(`${where(exit.row, exit.col)}: put the exit 'E' against a wall so it has a door.`);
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

  const NAMES = { ladder: "ladder 'L'", ramp: "ramp '/'", stairs: "stairs 'B'" };
  const links = new Map();
  const isLanding = (r, c) => SURFACES.includes(cellAt(r, c)) && !CLIMBERS.includes(cellAt(r, c));
  const m = (v) => `${Number(v.toFixed(1))} m`;

  // Ladders lean on the one higher cell next to them.
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      if (cells[row][col] !== 'ladder') continue;
      const base = heights[row][col];
      const higher = [];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!isLanding(row + dr, col + dc)) continue;
        const h = heights[row + dr][col + dc];
        if (h > base + 1e-6) higher.push({ dc, dr, top: h });
      }
      if (higher.length !== 1) {
        throw new LevelError(`${where(row, col)}: the ${NAMES.ladder} needs exactly one higher floor cell next to it (found ${higher.length}).`);
      }
      const [up] = higher;
      links.set(`${col},${row}`, { dc: up.dc, dr: up.dr, base, top: up.top, kind: 'ladder' });
    }
  }

  // Ramps and stairs: a straight run of '/' or 'B' cells, from a lower floor
  // cell at one end (the bottom) to a higher one at the other end (the top).
  const runs = [];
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
        if (!isLanding(br - dr, bc - dc) || !isLanding(tr + dr, tc + dc)) continue;
        const h0 = heights[br - dr][bc - dc];
        const h1 = heights[tr + dr][tc + dc];
        if (h1 > h0 + 1e-6) options.push({ dc, dr, cellsUp, h0, h1 });
      }
      if (options.length === 0) {
        throw new LevelError(
          `${where(row, col)}: ${it.this} ('${kind === 'ramp' ? '/' : 'B'}') need${it.s} a lower floor cell at one end and a higher floor cell at the other end, in line with ${it.it}.`,
        );
      }
      if (options.length > 1) {
        throw new LevelError(`${where(row, col)}: can't tell which way ${it.this} go${kind === 'ramp' ? 'es' : ''} up; there's a higher floor cell at both ends.`);
      }
      const { dc, dr, cellsUp, h0, h1 } = options[0];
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
      const run = { kind, cells: cellsUp, dc, dr, h0, h1, angle };
      runs.push(run);
      cellsUp.forEach(([c, r], i) => {
        const base = h0 + (rise * i) / n;
        const top = h0 + (rise * (i + 1)) / n;
        heights[r][c] = (base + top) / 2;
        links.set(`${c},${r}`, { dc, dr, base, top, kind, run, index: i });
      });
    }
  }

  // Doors sit in a 1-cell gap between two walls, with floor at the door's
  // height on both open sides.
  const doors = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      if (cells[row][col] !== 'door') continue;
      const lock = locks.get(`${col},${row}`) ?? null;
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
      doors.push({ col, row, axis: wallsLR ? 'x' : 'z', lock }); // the panel runs along x (walls left and right) or z
    }
  }

  // Secret walls: digits in a wall line, like a door ('#' or more secret wall
  // on two opposite sides, floor at its height on the other two).
  const secrets = [];
  for (const [key, n] of secretCells) {
    const [col, row] = key.split(',').map(Number);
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
        `${where(row, col)}: a secret wall '${n}' goes in a wall line, like a door: wall (or more secret wall) on two opposite sides, and plain floor at its height on the other two.`,
      );
    }
    if (!secretLines.has(n)) throw new LevelError(`${where(row, col)}: secret ${n} needs a line above the map saying how it opens, like 'secret ${n}: walk, shoot'.`);
    let s = secrets.find((x) => x.n === n);
    if (!s) secrets.push((s = { n, cells: [], ways: [...secretLines.get(n).ways], switch: secretLines.get(n).switch }));
    s.cells.push({ col, row, axis: lr ? 'x' : 'z' });
  }
  for (const [n, line] of secretLines) {
    if (!secrets.some((s) => s.n === n)) throw new LevelError(`${file}, line ${line.lineNo}: there's no secret wall '${n}' in the map for this line.`);
    const sw = line.switch;
    if (sw && (sw.row < 0 || sw.row >= height || sw.col < 0 || sw.col >= width || cells[sw.row][sw.col] !== 'floor')) {
      throw new LevelError(`${file}, line ${line.lineNo}: secret ${n}'s switch at column ${sw.col + 1}, row ${sw.row + 1} must be on a plain floor cell.`);
    }
  }
  secrets.sort((a, b) => a.n - b.n);
  // Which secret each Secret Stash is behind: the secret walls its room touches
  // (walking the room's cells, ignoring heights). The checker makes sure it's exactly one.
  for (const t of things.filter((x) => x.type === 'stash')) {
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
        if (secretCells.has(k)) touches.add(secretCells.get(k));
        else if (!['wall', 'void', 'door'].includes(cells[nr][nc])) todo.push([nc, nr]);
      }
    }
    if (touches.size === 1) t.secret = [...touches][0];
  }
  for (const s of secrets) {
    if (s.switch) things.push({ type: 'switch', col: s.switch.col, row: s.switch.row, id: `switch@${s.n}`, secret: s.n });
  }

  return { name, file, par, theme, width, height, cells, heights, looks, links, runs, things, start, exit, recipe, where, doors, doorTiming, secrets };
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
  const W = level.width;
  const at = (t) => t.row * W + t.col;
  // Keys and locked doors. `held` is the key colors you have right now; the
  // player can't go through a locked door without its key.
  const held = new Set();
  const lockAt = new Map(level.doors.filter((d) => d.lock).map((d) => [d.row * W + d.col, d.lock]));
  const locked = (c, r) => lockAt.has(r * W + c) && !held.has(lockAt.get(r * W + c));
  const keys = level.things.filter((t) => t.type === 'key');
  const colors = (set) => [...set].map((c) => KEY_COLORS[c].name).join(' and ');

  // Secrets: a nav where some secret walls are open (their cells count as floor).
  const secrets = level.secrets ?? [];
  const secretOf = new Map(secrets.flatMap((sc) => sc.cells.map((c) => [c.row * W + c.col, sc.n])));
  const navs = new Map();
  function navWith(open) {
    const id = [...open].sort().join(',');
    if (!navs.has(id)) {
      const cells = level.cells.map((row, r) => row.map((cell, c) => (cell === 'secret' && open.includes(secretOf.get(r * W + c)) ? 'floor' : cell)));
      navs.set(id, createNav({ ...level, cells }, { ...moves, locked }));
    }
    return navs.get(id);
  }
  // Key stages: what you can reach with no keys, then with every key found so
  // far, until no new key turns up. The last stage is everything you can reach.
  function keyStages(nav) {
    held.clear();
    const stages = [];
    for (;;) {
      const reach = nav.reachable(level.start.col, level.start.row, 'player');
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
    if (t.type === 'start' || t.type === 'vent' || t.type === 'icicle' || t.type === 'switch' || t.type === 'stash') continue; // checked below
    if (!reach.has(at(t))) {
      if (t.type === 'key') {
        problems.push(
          `${level.where(t.row, t.col)}: the ${KEY_COLORS[t.color].name} cutter can't be reached: it's behind a locked door it opens, ` +
            `or behind a door whose key you can't get first.`,
        );
      } else {
        problems.push(`${level.where(t.row, t.col)}: the ${thingName(t)} can't be reached from the start (walking, jumping, ladders, toaster pads or keys you can get).`);
      }
    } else if (t.type === 'key' && !shut.reach.has(at(t))) {
      problems.push(`${level.where(t.row, t.col)}: the ${KEY_COLORS[t.color].name} cutter can only be reached through a secret wall. Secrets are extras: keys can't be behind them.`);
    }
  }
  // Secrets are extras: the recipe and the exit can't need one.
  for (const [t, what] of [[level.recipe, 'recipe'], [level.exit, 'exit']]) {
    if (reach.has(at(t)) && !shut.reach.has(at(t))) {
      problems.push(`${level.where(t.row, t.col)}: the ${what} can only be reached through a secret wall. Secrets are extras: the recipe and the exit can't be behind them.`);
    }
  }
  // Every locked door needs a key of its color, and every key a door.
  for (const [color, info] of Object.entries(KEY_COLORS)) {
    const door = level.doors.find((d) => d.lock === color);
    const key = keys.find((k) => k.color === color);
    if (door && !key) problems.push(`${level.where(door.row, door.col)}: the ${info.name} door '${info.door}' needs a ${info.name} cutter '${info.key}' somewhere in the level.`);
    if (key && !door) problems.push(`${level.where(key.row, key.col)}: the ${info.name} cutter '${info.key}' has no ${info.name} door '${info.door}' to open.`);
  }

  // Each secret: its wall faces floor you can reach with it shut, its switch
  // (if any) can be reached without it, and exactly one Secret Stash is behind it.
  const without = new Map(secrets.map((sc) => [sc.n, keyStages(navWith(allSecrets.filter((n) => n !== sc.n))).reach]));
  const stashes = level.things.filter((t) => t.type === 'stash');
  const owners = new Map(stashes.map((t) => [t, secrets.filter((sc) => !without.get(sc.n).has(at(t))).map((sc) => sc.n)]));
  const shared = new Set(); // secrets that lead into a room with another secret's way in
  for (const t of stashes) {
    const o = owners.get(t);
    if (!reach.has(at(t))) problems.push(`${level.where(t.row, t.col)}: the Secret Stash can't be reached, even with every secret wall open.`);
    else if (o.length === 0 && !shut.reach.has(at(t))) {
      // Behind secret walls, but more than one of them leads into its room.
      const ways = secrets.filter((sc) => keyStages(navWith([sc.n])).reach.has(at(t))).map((sc) => sc.n);
      ways.forEach((n) => shared.add(n));
      problems.push(`${level.where(t.row, t.col)}: this Secret Stash's room has more than one secret wall into it (${ways.join(' and ')}). Give each secret its own room with its own stash.`);
    } else if (o.length === 0) problems.push(`${level.where(t.row, t.col)}: this Secret Stash isn't behind a secret wall. Put it in the room behind one.`);
    else if (o.length > 1) problems.push(`${level.where(t.row, t.col)}: this Secret Stash is behind ${o.length} secret walls (${o.join(' and ')}). Put each stash behind just one.`);
  }
  for (const sc of secrets) {
    const first = sc.cells[0];
    const w = without.get(sc.n);
    const facing = sc.cells.some(({ col, row }) =>
      [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => w.has((row + dr) * W + col + dc) && level.cells[row + dr]?.[col + dc] !== 'secret'),
    );
    if (!facing) problems.push(`${level.where(first.row, first.col)}: you can't get next to secret wall ${sc.n} while it's shut, so you could never open it.`);
    if (sc.switch && !w.has(sc.switch.row * W + sc.switch.col)) {
      problems.push(`${level.where(sc.switch.row, sc.switch.col)}: secret ${sc.n}'s switch can't be reached without opening secret ${sc.n} first.`);
    }
    const mine = stashes.filter((t) => owners.get(t).length === 1 && owners.get(t)[0] === sc.n).length;
    if (mine === 0 && !shared.has(sc.n)) problems.push(`${level.where(first.row, first.col)}: secret ${sc.n} needs a Secret Stash '$' in the room behind it.`);
    if (mine > 1) problems.push(`${level.where(first.row, first.col)}: secret ${sc.n} has ${mine} Secret Stashes; put just one in its room.`);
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
      const toRecipe = nav.canReachTo(level.recipe.col, level.recipe.row);
      const toExit = nav.canReachTo(level.exit.col, level.exit.row);
      const out = { toRecipe, toExit, ok: new Set([...toRecipe].filter((k) => toExit.has(k))) };
      for (const [c, after] of later) {
        for (const k of keys.filter((x) => x.color === c && after.ok.has(at(x)))) {
          held.clear();
          for (const h of keySet) held.add(h);
          for (const cell of nav.canReachTo(k.col, k.row)) out.ok.add(cell);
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
            if (c + dc < 0 || c + dc >= W || r + dr < 0 || r + dr >= level.height) continue;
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
    traps(navWith(allSecrets), open);
    const switchOnly = secrets.filter((sc) => sc.ways.length === 1 && sc.ways[0] === 'switch').map((sc) => sc.n);
    if (switchOnly.length) {
      const nav = navWith(allSecrets.filter((n) => !switchOnly.includes(n)));
      const list = switchOnly.map((n) => `secret ${n}'s`).join(' or ');
      traps(nav, keyStages(nav), ` before you step on ${list} switch`);
    }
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
        problems.push(`${level.where(t.row, t.col)}: a Cherry Bomb '*' on the boss's platform would grow back during the fight. Move it off the platform.`);
      }
    }
  }
  const donuts = level.things.filter((t) => t.type === 'donut').length;
  if (donuts > limits.maxDonuts) {
    problems.push(`${level.file}: ${donuts} placed donuts; the limit is ${limits.maxDonuts} per level.`);
  }
  for (const [type, sym, max] of [['vent', 'V', limits.maxVents], ['icicle', 'I', limits.maxIcicles]]) {
    const n = level.things.filter((t) => t.type === type).length;
    if (max !== undefined && n > max) problems.push(`${level.file}: ${n} ${thingName(type)}s ('${sym}'); the limit is ${max} per level.`);
  }
  return problems;
}
