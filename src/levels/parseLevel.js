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
  d: { cell: 'floor', thing: 'donut' },
  a: { cell: 'floor', thing: 'ammo' },
  L: { cell: 'ladder' },
  '/': { cell: 'ramp' },
  B: { cell: 'stairs' },
  T: { cell: 'toaster' },
  '=': { cell: 'counter' },
  f: { cell: 'flour' },
  O: { cell: 'oven' },
  H: { cell: 'shelf' },
};

export const OBSTACLES = ['counter', 'flour', 'oven', 'shelf'];
/** Cells you can stand on (at the cell's height from the heights grid). */
export const SURFACES = ['floor', 'ladder', 'ramp', 'stairs', 'toaster'];
/** Cells that climb to the one higher cell next to them. */
export const CLIMBERS = ['ladder', 'ramp', 'stairs'];
export const ENEMY_TYPES = ['moldyDough', 'crumbSpitter'];
/** Letters in the optional looks grid: how a raised block looks (never how it plays). */
export const LOOKS = { c: 'counter', i: 'island', s: 'stove', k: 'sink', f: 'fridge', h: 'shelf', b: 'box' };

export class LevelError extends Error {}

/**
 * Parse a level file.
 * Returns { name, width, height, cells[row][col], heights[row][col] (meters),
 *           looks[row][col] (a LOOKS name, or null for the default),
 *           links (climber cell "col,row" -> { dc, dr, base, top }),
 *           things: [{ type, col, row, id }], start, exit, recipe }.
 * Options: heightUnit (meters per height digit), maxRise (height digits a ramp or
 * stairs may climb).
 * Throws LevelError with the file, line and column of the first problem.
 */
export function parseLevel(text, file = 'level', { heightUnit = 1, maxRise = 2 } = {}) {
  const lines = text.replace(/\r/g, '').split('\n');
  let name = file;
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

  const where = (row, col) => `${file}, line ${gridLines[row].lineNo}, column ${col + 1}`;
  const height = gridLines.length;
  const width = Math.max(...gridLines.map((l) => l.text.length));
  const cells = [];
  const things = [];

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
      if (sym.thing) things.push({ type: sym.thing, col, row, id: `${sym.thing}@${col},${row}` });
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
        if (h > 0 && !SURFACES.includes(cells[row][col]) && !OBSTACLES.includes(cells[row][col])) {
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
        looks[row][col] = LOOKS[ch];
      }
    });
  }

  // Ladders, ramps and stairs climb to the one higher cell next to them.
  const NAMES = { ladder: "ladder 'L'", ramp: "ramp '/'", stairs: "stairs 'B'" };
  const links = new Map();
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const cell = cells[row][col];
      if (!CLIMBERS.includes(cell)) continue;
      const base = heights[row][col];
      const higher = [];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = cellAt(row + dr, col + dc);
        if (!SURFACES.includes(n) || CLIMBERS.includes(n)) continue;
        const h = heights[row + dr][col + dc];
        if (h > base + 1e-6) higher.push({ dc, dr, top: h });
      }
      if (higher.length !== 1) {
        throw new LevelError(
          `${where(row, col)}: the ${NAMES[cell]} needs exactly one higher floor cell next to it (found ${higher.length}).`,
        );
      }
      const [up] = higher;
      if (cell !== 'ladder' && up.top - base > maxRise * heightUnit + 1e-6) {
        throw new LevelError(
          `${where(row, col)}: the ${NAMES[cell]} climbs ${(up.top - base) / heightUnit} height steps; the most is ${maxRise}. Add a landing in between.`,
        );
      }
      links.set(`${col},${row}`, { dc: up.dc, dr: up.dr, base, top: up.top, kind: cell });
    }
  }

  return { name, file, width, height, cells, heights, looks, links, things, start, exit, recipe, where };
}

/** Cells you can stand on. */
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
  const nav = createNav(level, moves);
  const reach = nav.reachable(level.start.col, level.start.row, 'player');
  for (const t of level.things) {
    if (t.type === 'start') continue;
    if (!reach.has(t.row * level.width + t.col)) {
      problems.push(`${level.where(t.row, t.col)}: the ${t.type} can't be reached from the start (walking, jumping, ladders or toaster pads).`);
    }
  }
  // Traps: places you can get to but can't get back out of to the recipe and exit.
  const toRecipe = nav.canReachTo(level.recipe.col, level.recipe.row);
  const toExit = nav.canReachTo(level.exit.col, level.exit.row);
  // (Only once the recipe and exit can be reached at all; otherwise that's the problem to fix.)
  const goalsReachable = reach.has(level.recipe.row * level.width + level.recipe.col) && reach.has(level.exit.row * level.width + level.exit.col);
  const trapped = new Set(goalsReachable ? [...reach].filter((k) => !toRecipe.has(k) || !toExit.has(k)) : []);
  const seen = new Set();
  for (const k of trapped) {
    if (seen.has(k)) continue;
    // Group touching trap cells into one area, reported at its first cell.
    const area = [k];
    seen.add(k);
    for (let i = 0; i < area.length; i++) {
      const c = area[i] % level.width;
      const r = (area[i] - c) / level.width;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (r + dr) * level.width + (c + dc);
        if (c + dc < 0 || c + dc >= level.width || r + dr < 0 || r + dr >= level.height) continue;
        if (trapped.has(n) && !seen.has(n)) {
          seen.add(n);
          area.push(n);
        }
      }
    }
    const first = Math.min(...area);
    const c = first % level.width;
    const r = (first - c) / level.width;
    const missing = [!toRecipe.has(first) && 'the recipe', !toExit.has(first) && 'the exit'].filter(Boolean).join(' or ');
    const more = area.length > 1 ? ` (and ${area.length - 1} cells around it)` : '';
    problems.push(`${level.where(r, c)}: trap! You can get here${more} but can't get back to ${missing}. Add a ladder, stairs or a toaster pad out.`);
  }

  const enemies = level.things.filter((t) => ENEMY_TYPES.includes(t.type));
  const spitters = enemies.filter((t) => t.type === 'crumbSpitter').length;
  if (spitters > limits.maxSpitters) {
    problems.push(`${level.file}: ${spitters} Crumb Spitters; the limit is ${limits.maxSpitters} per level.`);
  }
  if (enemies.length && spitters / enemies.length > limits.maxSpitterShare) {
    problems.push(
      `${level.file}: ${spitters} of ${enemies.length} enemies are Crumb Spitters; ` +
        `at most ${Math.round(limits.maxSpitterShare * 100)}% are allowed.`,
    );
  }
  const donuts = level.things.filter((t) => t.type === 'donut').length;
  if (donuts > limits.maxDonuts) {
    problems.push(`${level.file}: ${donuts} placed donuts; the limit is ${limits.maxDonuts} per level.`);
  }
  return problems;
}
