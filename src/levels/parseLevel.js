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
  '=': { cell: 'counter' },
  f: { cell: 'flour' },
  O: { cell: 'oven' },
  H: { cell: 'shelf' },
};

export const OBSTACLES = ['counter', 'flour', 'oven', 'shelf'];
export const ENEMY_TYPES = ['moldyDough', 'crumbSpitter'];

export class LevelError extends Error {}

/**
 * Parse a level file.
 * Returns { name, width, height, cells[row][col], things: [{ type, col, row, id }],
 *           start, exit, recipe } where start/exit/recipe are things.
 * Throws LevelError with the file, line and column of the first problem.
 */
export function parseLevel(text, file = 'level') {
  const lines = text.replace(/\r/g, '').split('\n');
  let name = file;
  const gridLines = []; // { text, lineNo }
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//')) return;
    const nameMatch = /^name:\s*(.+)$/.exec(trimmed);
    if (nameMatch && gridLines.length === 0) {
      name = nameMatch[1].trim();
      return;
    }
    if (gridLines.length === 0 && trimmed === '') return; // blank lines before the grid
    gridLines.push({ text: line.replace(/\s+$/, ''), lineNo: i + 1 });
  });
  while (gridLines.length && gridLines[gridLines.length - 1].text === '') gridLines.pop();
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

  return { name, file, width, height, cells, things, start, exit, recipe, where };
}

/** Cells enemies (and the reachability check) can walk on. */
export function isWalkable(cell) {
  return cell === 'floor';
}

/**
 * Which cells can be reached on foot from (col, row), moving between floor
 * cells (no jumping). Returns a Set of "col,row" keys.
 */
export function reachableFrom(level, col, row) {
  const seen = new Set([`${col},${row}`]);
  const queue = [[col, row]];
  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      const key = `${nc},${nr}`;
      if (seen.has(key) || nr < 0 || nc < 0 || nr >= level.height || nc >= level.width) continue;
      if (!isWalkable(level.cells[nr][nc])) continue;
      seen.add(key);
      queue.push([nc, nr]);
    }
  }
  return seen;
}

/**
 * Design checks beyond parsing: the recipe and exit can be reached on foot,
 * Crumb Spitters stay rare and there are few placed donuts. Returns a list of problem messages.
 */
export function checkLevel(level, limits) {
  const problems = [];
  const reach = reachableFrom(level, level.start.col, level.start.row);
  for (const t of level.things) {
    if (t.type === 'start') continue;
    if (!reach.has(`${t.col},${t.row}`)) {
      problems.push(`${level.where(t.row, t.col)}: the ${t.type} can't be reached on foot from the start.`);
    }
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
