// Level Builder: turns the editor's grids into level file text and back.
// The text is the same format as the real level files in src/levels.
import level1 from '../levels/level1.txt?raw';
import { LOOKS, SYMBOLS, THEMES } from '../levels/parseLevel.js';
import { MAX_LEVEL_GUNS, gunLine, parseGunLine } from '../game/gunRecipe.js';
import { ENEMY_SYMBOLS, enemyLine, parseEnemyLine } from '../game/enemyRecipe.js';
import { CONFIG } from '../config.js';

/** The legend comments at the top of every level file (taken from level 1, so they stay in step). */
export const LEGEND = level1
  .replace(/\r/g, '')
  .split('\n')
  .filter((l, i, all) => l.startsWith('//') && all.slice(0, i).every((x) => x.startsWith('//')))
  .join('\n');

/**
 * The editor's level: { name, par, bonus, theme, width, height,
 *   map[row][col] (a map symbol), heights[row][col] (digit 0-9),
 *   looks[row][col] (a looks letter or '.'),
 *   doors: null, or { open, close } (meters, seconds) when this level sets its own door timing,
 *   secrets: { [n]: { switch: { col, row } | null } } (0-based), the secrets that have a switch too,
 *   layers: [{ kind, map[row][col], heights[row][col], looks[row][col] }] the 'layer:' blocks, lowest first:
 *     kind 'shelf' is a floating shelf (a space is no shelf; heights are how high each shelf's top is),
 *     kind 'things' is a layer with no board (a space is nothing; its things sit on what's under them),
 *   guns: [{ name, base, color, values }] custom gun recipes written into the level (Step 23 part 2),
 *   enemies: { [symbol]: { name, base, color, values } } custom enemy recipes, by their map symbol (Step 23 part 3) }.
 */
export function blankModel(width, height, { name = 'My Level', par = CONFIG.builder.newPar, bonus = 0, doors = null, theme = 'kitchen', secrets = {}, guns = [], enemies = {} } = {}) {
  const map = [];
  for (let r = 0; r < height; r++) {
    const row = [];
    for (let c = 0; c < width; c++) row.push(r === 0 || c === 0 || r === height - 1 || c === width - 1 ? '#' : '.');
    map.push(row);
  }
  return { name, par, bonus, theme, width, height, map, heights: grid(width, height, 0), looks: grid(width, height, '.'), doors, secrets: cloneSecrets(secrets), layers: [], guns: guns.map((g) => ({ ...g, values: { ...g.values } })), enemies: cloneEnemies(enemies) };
}

/** A new level that already plays: walls all around, a start, an exit next to it and a recipe. */
export function starterModel(width = CONFIG.builder.newWidth, height = CONFIG.builder.newHeight) {
  const m = blankModel(width, height);
  const mid = Math.floor(width / 2);
  m.map[height - 1][mid] = 'E';
  m.map[height - 2][mid] = 'P';
  m.map[1][mid] = 'R';
  return m;
}

/** An empty layer for an editor level: a floating shelf (no shelf anywhere yet) or, with kind 'things', a layer with no board. */
export function blankLayer(m, kind = 'shelf') {
  return { kind, map: grid(m.width, m.height, ' '), heights: grid(m.width, m.height, 0), looks: grid(m.width, m.height, '.') };
}

function grid(width, height, value) {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => value));
}

const cloneSecrets = (s) => Object.fromEntries(Object.entries(s ?? {}).map(([n, x]) => [n, { switch: x.switch ? { ...x.switch } : null }]));

const cloneEnemies = (e) => Object.fromEntries(Object.entries(e ?? {}).map(([k, r]) => [k, { ...r, values: { ...r.values } }]));

export function cloneModel(m) {
  return {
    ...m,
    map: m.map.map((r) => [...r]),
    heights: m.heights.map((r) => [...r]),
    looks: m.looks.map((r) => [...r]),
    secrets: cloneSecrets(m.secrets),
    guns: (m.guns ?? []).map((g) => ({ ...g, values: { ...g.values } })),
    enemies: cloneEnemies(m.enemies),
    layers: (m.layers ?? []).map((l) => ({ kind: l.kind ?? 'shelf', map: l.map.map((r) => [...r]), heights: l.heights.map((r) => [...r]), looks: (l.looks ?? grid(m.width, m.height, '.')).map((r) => [...r]) })),
  };
}

/** The first map row written to the file (rows that are all outside at the top are left out). */
function firstRow(m) {
  let r = 0;
  while (r < m.height - 1 && m.map[r].every((ch) => ch === ' ')) r++;
  return r;
}

/** The secret numbers that have wall cells in the map or on a floating shelf. */
export function secretsInMap(m) {
  const found = new Set();
  for (const grid of [m.map, ...(m.layers ?? []).map((l) => l.map)]) for (const row of grid) for (const ch of row) if (/[1-9]/.test(ch)) found.add(Number(ch));
  return [...found].sort((a, b) => a - b);
}

/** A safe download name: 'Boss Rush #2!' -> 'boss-rush-2.txt'. */
export function safeFileName(name) {
  const base = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return `${base || 'level'}.txt`;
}

/**
 * Write a level file. Returns { text, rowOfLine(lineNo), layerOfLine(lineNo) }:
 * they turn a line number from a parser message back into a grid row (or
 * null) and the layer it's in (0 for the floor, k for shelf layer k).
 * Heights and looks grids are only written if something is set.
 */
export function modelToText(m, { legend = true } = {}) {
  const lines = legend ? [...LEGEND.split('\n'), ''] : [];
  lines.push(`name: ${m.name.replace(/\s+/g, ' ').trim() || 'My Level'}`);
  lines.push(`par: ${m.par}, bonus ${m.bonus}`);
  if (m.theme && m.theme !== 'kitchen') lines.push(`theme: ${m.theme}`);
  if (m.doors) lines.push(`doors: open ${m.doors.open}, close ${m.doors.close}`);
  for (const g of m.guns ?? []) lines.push(gunLine(g));
  // Custom enemies: a line for each symbol that's on the map (unused ones are left out).
  const onMap = new Set([m, ...(m.layers ?? [])].flatMap((g) => g.map.flat()));
  for (const sym of ENEMY_SYMBOLS) if (m.enemies?.[sym] && onMap.has(sym)) lines.push(enemyLine(sym, m.enemies[sym]));
  // A 'secret' line for each secret wall in the map that has a switch (written 1-based, like the parser reads it).
  const top = firstRow(m);
  for (const n of secretsInMap(m)) {
    const sw = m.secrets?.[n]?.switch;
    if (sw) lines.push(`secret ${n}: switch ${sw.col + 1},${sw.row + 1 - top}${sw.layer ? `,${sw.layer}` : ''}`);
  }
  lines.push('');
  // Rows that are all outside at the top or bottom would be read as blank
  // lines, so leave them out of the file.
  const blank = (r) => m.map[r].every((ch) => ch === ' ');
  const first = top;
  let last = m.height - 1;
  while (last > first && blank(last)) last--;
  const rowLines = new Map(); // line number -> { row, layer }
  let layerNow = 0;
  const section = (rows) => {
    for (let r = first; r <= last; r++) {
      lines.push(rows(r));
      rowLines.set(lines.length, { row: r, layer: layerNow });
    }
  };
  section((r) => m.map[r].join('').replace(/\s+$/, ''));
  // Trailing '.' trimmed (the map can be narrower than the grid), but keep
  // one so a row is never blank.
  const trim = (s) => s.replace(/\.+$/, '') || '.';
  if (m.heights.some((row, r) => r >= first && r <= last && row.some((h) => h > 0))) {
    lines.push('', 'heights:');
    section((r) => trim(m.heights[r].map((h) => (h > 0 ? String(h) : '.')).join('')));
  }
  if (m.looks.some((row, r) => r >= first && r <= last && row.some((l) => l !== '.'))) {
    lines.push('', 'looks:');
    section((r) => trim(m.looks[r].join('')));
  }
  // Floating shelf layers: in these grids every line is a row (a blank line is a row with no shelves).
  // (Blank rows at the end are left out: the parser fills them in.)
  const trimEnd = () => {
    while (lines[lines.length - 1] === '') {
      lines.pop();
      rowLines.delete(lines.length + 1);
    }
  };
  for (const [i, l] of (m.layers ?? []).entries()) {
    layerNow = i + 1;
    lines.push('', `layer: ${l.kind === 'things' ? 'things' : 'shelf'}`);
    section((r) => l.map[r].join('').replace(/\s+$/, ''));
    trimEnd();
    if (l.kind === 'things') continue; // (no board: no heights or looks)
    lines.push('heights:');
    section((r) => l.heights[r].map((h) => (h > 0 ? String(h) : ' ')).join('').replace(/\s+$/, ''));
    trimEnd();
    if (l.looks?.some((row, r) => r >= first && r <= last && row.some((x) => x !== '.'))) {
      lines.push('looks:');
      section((r) => l.looks[r].join('').replace(/\.+$/, ''));
      trimEnd();
    }
  }
  return { text: `${lines.join('\n')}\n`, rowOfLine: (n) => rowLines.get(n)?.row ?? null, layerOfLine: (n) => rowLines.get(n)?.layer ?? 0 };
}

export class MapTextError extends Error {}

/**
 * Read level file text into an editor level. Only checks what the editor
 * needs (a grid, known symbols, sizes); the level checks report the rest.
 */
export function textToModel(text) {
  const { minSize, maxSize } = CONFIG.builder;
  const lines = String(text).replace(/\r/g, '').split('\n');
  let name = 'My Level';
  let par = CONFIG.builder.newPar;
  let bonus = 0;
  let doors = null;
  let theme = 'kitchen';
  const secrets = {};
  const guns = [];
  const enemies = {};
  const parts = { map: [], heights: null, looks: null, layers: [] };
  let target = parts.map;
  lines.forEach((line, i) => {
    const t = line.trim();
    // (A floating shelf's row can start with a ramp '//' after spaces: only a line starting with '//' is a comment there.)
    const cur = parts.layers[parts.layers.length - 1];
    const inLayerGrid = cur && [cur.map, cur.heights, cur.looks].includes(target);
    if (inLayerGrid ? line.startsWith('//') : t.startsWith('//')) return;
    const nm = /^name:\s*(.+)$/.exec(t);
    if (nm && parts.map.length === 0) {
      name = nm[1].trim();
      return;
    }
    if (/^par:/.test(t) && parts.map.length === 0) {
      const pm = /^par:\s*(\d+)\s*,\s*bonus\s+(\d+)\s*$/.exec(t);
      if (!pm) throw new MapTextError(`Line ${i + 1}: write the par line like 'par: 150, bonus 10' (seconds, then coins).`);
      par = Number(pm[1]);
      bonus = Number(pm[2]);
      return;
    }
    if (/^doors:/.test(t) && parts.map.length === 0) {
      const dm = /^doors:\s*open\s+(\d+(?:\.\d+)?)\s*,\s*close\s+(\d+(?:\.\d+)?)\s*$/.exec(t);
      if (!dm) throw new MapTextError(`Line ${i + 1}: write the doors line like 'doors: open 4, close 3' (meters, then seconds).`);
      doors = { open: Number(dm[1]), close: Number(dm[2]) };
      return;
    }
    if (/^theme:/.test(t) && parts.map.length === 0) {
      const tm = /^theme:\s*(\w+)\s*$/.exec(t);
      if (!tm || !THEMES.includes(tm[1])) throw new MapTextError(`Line ${i + 1}: write the theme line like 'theme: freezer' (pick ${THEMES.join(' or ')}).`);
      theme = tm[1];
      return;
    }
    if (/^enemy\b/.test(t) && parts.map.length === 0) {
      try {
        const { sym, recipe } = parseEnemyLine(t);
        enemies[sym] = recipe;
      } catch (err) {
        throw new MapTextError(`Line ${i + 1}: ${err.message}.`);
      }
      return;
    }
    if (/^gun:/.test(t) && parts.map.length === 0) {
      if (guns.length >= MAX_LEVEL_GUNS) throw new MapTextError(`Line ${i + 1}: a level can have at most ${MAX_LEVEL_GUNS} custom guns.`);
      try {
        guns.push(parseGunLine(t.slice(4)));
      } catch (err) {
        throw new MapTextError(`Line ${i + 1}: ${err.message}.`);
      }
      return;
    }
    if (/^secret\b/.test(t) && parts.map.length === 0) {
      const how = "write a secret line like 'secret 1: switch 12,5'";
      const sm = /^secret\s+([1-9])\s*:\s*(.*)$/.exec(t);
      if (!sm) throw new MapTextError(`Line ${i + 1}: ${how}.`);
      const s = { switch: null };
      for (const part of sm[2].split(',').map((x) => x.trim()).filter(Boolean)) {
        const sw = /^switch\s+(\d+)$/.exec(part);
        if (sw) s.switch = { col: Number(sw[1]) - 1, row: null };
        else if (/^\d+$/.test(part) && s.switch && s.switch.row === null) s.switch.row = Number(part) - 1;
        else if (/^\d+$/.test(part) && s.switch && s.switch.layer === undefined) s.switch.layer = Number(part); // on a floating shelf
        else if (/^(walk|shoot|bomb)$/.test(part)) continue; // (older lines: every way works now)
        else throw new MapTextError(`Line ${i + 1}: '${part}' isn't something a secret line takes: ${how}.`);
      }
      if (s.switch && s.switch.row === null) throw new MapTextError(`Line ${i + 1}: ${how}.`);
      secrets[sm[1]] = s;
      return;
    }
    const lm = /^layer:\s*(\w*)\s*$/.exec(t);
    if (lm) {
      const kind = lm[1] || 'shelf';
      if (!['shelf', 'things'].includes(kind)) throw new MapTextError(`Line ${i + 1}: write 'layer: shelf' or 'layer: things', not 'layer: ${lm[1]}'.`);
      const l = { kind, map: [], heights: null, looks: null };
      parts.layers.push(l);
      target = l.map;
      return;
    }
    const layer = parts.layers[parts.layers.length - 1];
    if (/^heights:\s*$/.test(t)) {
      if (layer) target = layer.heights = [];
      else target = parts.heights = [];
      return;
    }
    if (/^looks:\s*$/.test(t)) {
      if (layer) target = layer.looks = [];
      else target = parts.looks = [];
      return;
    }
    // (In a layer's grids every line is a row, blank ones too.)
    if (!layer && target.length === 0 && t === '') return;
    target.push({ text: line.replace(/\s+$/, ''), lineNo: i + 1 });
  });
  for (const list of [parts.map, parts.heights ?? [], parts.looks ?? [], ...parts.layers.flatMap((l) => [l.map, l.heights ?? [], l.looks ?? []])]) {
    while (list.length && list[list.length - 1].text === '') list.pop();
  }
  if (parts.map.length === 0) throw new MapTextError('No map grid found. Paste a whole level file, from its name line to the end of its map.');
  const height = parts.map.length;
  const width = Math.max(...parts.map.map((l) => l.text.length));
  if (width > maxSize || height > maxSize) throw new MapTextError(`This map is ${width}×${height} cells; the most is ${maxSize}×${maxSize}.`);
  const m = blankModel(Math.max(width, 1), height, { name, par, bonus, doors, theme, secrets, guns, enemies });
  m.map = parts.map.map(({ text: t, lineNo }) => {
    const row = t.padEnd(width, ' ').split('');
    row.forEach((ch, c) => {
      if (!SYMBOLS[ch]) throw new MapTextError(`Line ${lineNo}, column ${c + 1}: unknown symbol '${ch}'.`);
    });
    return row;
  });
  const extra = (list, what, read) => {
    if (!list) return null;
    if (list.length !== height) {
      throw new MapTextError(`The ${what} grid has ${list.length} rows; it needs ${height}, the same as the map.`);
    }
    return list.map(({ text: t, lineNo }) => {
      if (t.length > width) throw new MapTextError(`Line ${lineNo}: the ${what} grid is wider than the map (${width} columns).`);
      return t.padEnd(width, '.').split('').map((ch, c) => read(ch, lineNo, c));
    });
  };
  m.heights =
    extra(parts.heights, 'heights', (ch, lineNo, c) => {
      if (ch === ' ' || ch === '.') return 0;
      if (!/[0-9]/.test(ch)) throw new MapTextError(`Line ${lineNo}, column ${c + 1}: heights must be digits 0-9 (or '.'), not '${ch}'.`);
      return Number(ch);
    }) ?? m.heights;
  m.looks =
    extra(parts.looks, 'looks', (ch, lineNo, c) => {
      if (ch === ' ' || ch === '.') return '.';
      if (!LOOKS[ch]) throw new MapTextError(`Line ${lineNo}, column ${c + 1}: unknown look '${ch}'.`);
      return ch;
    }) ?? m.looks;
  m.layers = parts.layers.map((l, k) => {
    const things = l.kind === 'things';
    const rowsOf = (list, what, read, blank) => {
      if (list.length > height) throw new MapTextError(`Layer ${k + 1}'s ${what} has ${list.length} rows; the map has ${height}.`);
      return Array.from({ length: height }, (_, r) => {
        const { text: t = '', lineNo = 0 } = list[r] ?? {};
        if (t.length > width) throw new MapTextError(`Line ${lineNo}: layer ${k + 1}'s ${what} is wider than the map (${width} columns).`);
        return t.padEnd(width, blank).split('').map((ch, c) => read(ch, lineNo, c));
      });
    };
    return {
      kind: l.kind,
      map: rowsOf(l.map, 'grid', (ch, lineNo, c) => {
        if (!SYMBOLS[ch]) throw new MapTextError(`Line ${lineNo}, column ${c + 1}: unknown symbol '${ch}'.`);
        return things && ch === '.' ? ' ' : ch; // (on a layer with no board, '.' is nothing too)
      }, ' '),
      heights: rowsOf(l.heights ?? [], 'heights grid', (ch, lineNo, c) => {
        if (ch === ' ' || ch === '.') return 0;
        if (!/[0-9]/.test(ch)) throw new MapTextError(`Line ${lineNo}, column ${c + 1}: heights must be digits 0-9 (or '.'), not '${ch}'.`);
        return Number(ch);
      }, ' '),
      looks: rowsOf(l.looks ?? [], 'looks grid', (ch, lineNo, c) => {
        if (ch === ' ' || ch === '.') return '.';
        if (!LOOKS[ch]) throw new MapTextError(`Line ${lineNo}, column ${c + 1}: unknown look '${ch}'.`);
        return ch;
      }, '.'),
    };
  });
  // Small maps grow to the smallest size the builder allows, with outside around them.
  if (width < minSize || height < minSize) return resizeModel(m, Math.max(width, minSize), Math.max(height, minSize), { wallEdges: false });
  return m;
}

/**
 * Resize, keeping the top-left. New cells are floor; with wallEdges, the
 * cells on the new outer edge become walls (the exit stays) so the level
 * stays closed in.
 */
export function resizeModel(m, width, height, { wallEdges = true } = {}) {
  const out = blankModel(width, height, m);
  // Floating shelf layers keep their top-left too; new cells have no shelf.
  out.layers = (m.layers ?? []).map((l) => ({
    kind: l.kind ?? 'shelf',
    map: Array.from({ length: height }, (_, r) => Array.from({ length: width }, (_, c) => (r < m.height && c < m.width ? l.map[r][c] : ' '))),
    heights: Array.from({ length: height }, (_, r) => Array.from({ length: width }, (_, c) => (r < m.height && c < m.width ? l.heights[r][c] : 0))),
    looks: Array.from({ length: height }, (_, r) => Array.from({ length: width }, (_, c) => (r < m.height && c < m.width ? l.looks?.[r]?.[c] ?? '.' : '.'))),
  }));
  for (const s of Object.values(out.secrets)) if (s.switch && (s.switch.col >= width || s.switch.row >= height)) s.switch = null;
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const inside = r < m.height && c < m.width;
      out.map[r][c] = inside ? m.map[r][c] : wallEdges ? '.' : ' ';
      out.heights[r][c] = inside ? m.heights[r][c] : 0;
      out.looks[r][c] = inside ? m.looks[r][c] : '.';
      const edge = r === 0 || c === 0 || r === height - 1 || c === width - 1;
      if (wallEdges && edge && !['#', ' ', 'E'].includes(out.map[r][c])) {
        out.map[r][c] = '#';
        out.heights[r][c] = 0;
        if (!['f'].includes(out.looks[r][c])) out.looks[r][c] = '.';
      }
    }
  }
  return out;
}
