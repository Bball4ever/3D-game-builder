// Level Builder templates: ready-made pieces you stamp onto the grid.
//
// Each template is a few small grids in the same letters as a level file:
// map, heights and looks rows (all the same size), and for some a floating
// shelf part. In every grid '~' means "leave that cell as it is", so a
// template doesn't have to be a full rectangle. A '1' in a map is a secret
// wall: stamping it uses the next free secret number. `switch` is the spot
// (row, col in the template) of that secret's switch, on the floor.
import { SYMBOLS } from '../levels/parseLevel.js';
import { blankLayer, cloneModel, secretsInMap } from './mapText.js';
import { CONFIG } from '../config.js';

export const TEMPLATES = [
  {
    id: 'fridge',
    name: 'Walk-in fridge room',
    tip: 'A walk-in fridge with a door and spare ammo inside. The longer you stay in, the slower you get (enemies too).',
    map: [
      '#######',
      '#.....#',
      '#..a..#',
      '#.....#',
      '#.....#',
      '###D###',
    ],
    looks: [
      'fffffff',
      'fwwwwwf',
      'fwwwwwf',
      'fwwwwwf',
      'fwwwwwf',
      'fffwfff',
    ],
  },
  {
    id: 'freezer',
    name: 'Freezer room',
    tip: 'An icy room behind a door, with a frost vent and icicles over a Cherry Bomb. Ice is slippery for everyone.',
    map: [
      '#######',
      '#.I.I.#',
      '#..V..#',
      '#.I*I.#',
      '#.....#',
      '###D###',
    ],
    looks: [
      '.......',
      '.eeeee.',
      '.eeeee.',
      '.eeeee.',
      '.eeeee.',
      '.......',
    ],
  },
  {
    id: 'toasterRecipe',
    name: 'Recipe room with toaster walls',
    tip: 'The recipe inside a ring of 8 m counters. Too high to jump: the toaster pad outside launches you over, and the one inside gets you back out. Moves the recipe here.',
    map: [
      '....T....',
      '.........',
      '.........',
      '...T.....',
      '....R....',
      '.........',
      '.........',
      '.........',
      '.........',
    ],
    heights: [
      '.........',
      '.4444444.',
      '.4.....4.',
      '.4.....4.',
      '.4.....4.',
      '.4.....4.',
      '.4.....4.',
      '.4444444.',
      '.........',
    ],
  },
  {
    id: 'stairs',
    name: 'Staircase with a landing',
    tip: 'Cookbook stairs up to a landing (4 m), then a turn and more stairs up to a top ledge (8 m) with a Cherry Bomb.',
    map: [
      '....*.',
      '.....B',
      '.....B',
      '.....B',
      '......',
      '.BBB..',
    ],
    heights: [
      '...444',
      '......',
      '......',
      '......',
      '....22',
      '....22',
    ],
  },
  {
    id: 'lockedDoor',
    name: 'Locked door with its key',
    tip: 'A small room behind a red heart door, with its key outside. Pick up the key and the door opens for you.',
    map: [
      '#####',
      '#.a.#',
      '#...#',
      '##J##',
      '.....',
      '..j..',
    ],
  },
  {
    id: 'secret',
    name: 'Secret room',
    tip: 'A shut room with a Secret Stash, behind a secret wall that looks like the wall around it. Walk into it, shoot it twice, bomb it, or step on its switch. Uses the next free secret number.',
    map: [
      '#####',
      '#.$.#',
      '#...#',
      '##1##',
      '.....',
    ],
    switch: [4, 0],
  },
  {
    id: 'shelf',
    name: 'Floating shelf',
    tip: 'A shelf 4 m up that you can walk under and stand on, with stairs up to it and ammo on top. Goes on the first shelf (adds one if there is none).',
    map: [
      '.........',
      '.BBB.....',
      '.........',
    ],
    shelf: {
      map: [
        '~~~~.....',
        '~~~~..a..',
        '~~~~.....',
      ],
      heights: [
        '~~~~22222',
        '~~~~22222',
        '~~~~22222',
      ],
    },
  },
  {
    id: 'boss',
    name: 'Boss arena',
    tip: "The Burnt Loaf on an 8×8 platform 2 m up, with the recipe and a ramp up. The fight starts when you step on it. Moves the recipe (and any boss) here.",
    map: [
      '........',
      '........',
      '........',
      '...G....',
      '........',
      '.....R..',
      '........',
      '........',
      '.../....',
      '.../....',
      '........',
    ],
    heights: [
      '11111111',
      '11111111',
      '11111111',
      '11111111',
      '11111111',
      '11111111',
      '11111111',
      '11111111',
      '........',
      '........',
      '........',
    ],
  },
  {
    id: 'belts',
    name: 'Conveyor loop',
    tip: 'A room with two conveyor belts running opposite ways and ammo between them. Belts push 3 m/s: walk against one to get off it.',
    map: [
      '#######',
      '#>>>>.#',
      '#.....#',
      '#..a..#',
      '#.....#',
      '#.<<<<#',
      '###D###',
    ],
  },
];

const KEEP = '~';
/** Things there's only one of in a level: stamping one moves it here. (Either boss counts as the one boss.) */
const ONLY_ONE = { P: 'P', E: 'E', R: 'R', G: 'boss', K: 'boss' };

/** A conveyor belt's arrow after a quarter turn clockwise (right -> down -> left -> up). */
const BELT_TURN = { '>': '}', '}': '<', '<': '{', '{': '>' };

/** Turn a grid of rows a quarter turn clockwise (belt arrows turn with it in a map). */
function turnRows(rows, isMap = false) {
  const h = rows.length;
  const w = rows[0].length;
  const turn = (ch) => (isMap ? (BELT_TURN[ch] ?? ch) : ch);
  return Array.from({ length: w }, (_, r) => Array.from({ length: h }, (_, c) => turn(rows[h - 1 - c][r])).join(''));
}

/**
 * A template turned `turns` quarter turns clockwise, ready to stamp:
 * { width, height, map, heights, looks, shelf, switch } with every grid filled in.
 */
export function turnTemplate(t, turns = 0) {
  const fill = (rows, ch) => rows ?? t.map.map((row) => [...row].map((m) => (m === KEEP ? KEEP : ch)).join(''));
  let out = {
    map: t.map,
    heights: fill(t.heights, '.'),
    looks: fill(t.looks, '.'),
    shelf: t.shelf && { map: t.shelf.map, heights: t.shelf.heights, looks: t.shelf.looks ?? t.shelf.map.map((row) => [...row].map((m) => (m === KEEP ? KEEP : '.')).join('')) },
    switch: t.switch,
  };
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
    const h = out.map.length;
    out = {
      map: turnRows(out.map, true),
      heights: turnRows(out.heights),
      looks: turnRows(out.looks),
      shelf: out.shelf && { map: turnRows(out.shelf.map, true), heights: turnRows(out.shelf.heights), looks: turnRows(out.shelf.looks) },
      switch: out.switch && [out.switch[1], h - 1 - out.switch[0]],
    };
  }
  return { ...out, width: out.map[0].length, height: out.map.length };
}

/** Where a template's top-left corner goes so its middle is on (row, col). */
export function templateCorner(turned, row, col) {
  return { row: row - Math.floor(turned.height / 2), col: col - Math.floor(turned.width / 2) };
}

/**
 * Stamp a template onto a copy of the level, centered on (row, col).
 * Returns { model } (the new level), or { problem } (a sentence) when it
 * can't go there. Everything under it is replaced: piece, height and look,
 * and with a shelf part the first shelf's cells there too.
 */
export function stampTemplate(model, t, row, col, turns = 0) {
  const s = turnTemplate(t, turns);
  const top = templateCorner(s, row, col);
  const cells = [];
  for (let r = 0; r < s.height; r++) {
    for (let c = 0; c < s.width; c++) {
      if (s.map[r][c] !== KEEP || (s.shelf && s.shelf.map[r][c] !== KEEP)) cells.push([r, c]);
    }
  }
  if (cells.some(([r, c]) => top.row + r < 0 || top.col + c < 0 || top.row + r >= model.height || top.col + c >= model.width)) {
    return { problem: `${t.name} doesn't fit there: move it so all of it is on the grid.` };
  }
  const m = cloneModel(model);

  // A secret wall uses the next free secret number.
  let secret = null;
  if (s.map.some((row) => row.includes('1'))) {
    const used = new Set([...secretsInMap(m), ...Object.keys(m.secrets).map(Number)].map(String));
    secret = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].find((n) => !used.has(n));
    if (!secret) return { problem: 'This level already has 9 secrets, the most a level can have.' };
  }

  // The shelf part goes on the first shelf; add one if there's none yet.
  let shelfK = 0;
  if (s.shelf) {
    shelfK = m.layers.findIndex((l) => l.kind !== 'things') + 1;
    if (!shelfK) {
      if (m.layers.length >= CONFIG.levelLimits.maxLayers) {
        return { problem: `${t.name} needs a shelf, and this level already has ${CONFIG.levelLimits.maxLayers} shelves and layers (the most). Change one of its layers to a shelf or remove one.` };
      }
      m.layers.push(blankLayer(m, 'shelf'));
      shelfK = m.layers.length;
    }
  }

  // Only one start, exit, recipe and boss: stamping one moves it.
  const stamped = new Set(s.map.join('') + (s.shelf ? s.shelf.map.join('') : ''));
  for (const sym of Object.keys(ONLY_ONE)) {
    if (!stamped.has(sym)) continue;
    for (let k = 0; k <= m.layers.length; k++) {
      const g = k === 0 ? m : m.layers[k - 1];
      for (let r = 0; r < m.height; r++) {
        for (let c = 0; c < m.width; c++) {
          const ch = g.map[r][c];
          if (ch !== ' ' && ONLY_ONE[ch] === ONLY_ONE[sym]) g.map[r][c] = ch === 'E' && k === 0 ? '#' : k > 0 && m.layers[k - 1].kind === 'things' ? ' ' : '.';
        }
      }
    }
  }

  const height = (ch) => (ch === '.' || ch === ' ' ? 0 : Number(ch));
  for (const [r, c] of cells) {
    const R = top.row + r;
    const C = top.col + c;
    const sym = s.map[r][c];
    if (sym !== KEEP) {
      m.map[R][C] = sym === '1' ? secret : sym;
      if (s.heights[r][c] !== KEEP) m.heights[R][C] = height(s.heights[r][c]);
      if (s.looks[r][c] !== KEEP) m.looks[R][C] = s.looks[r][c];
    }
    if (s.shelf && s.shelf.map[r][c] !== KEEP) {
      const g = m.layers[shelfK - 1];
      g.map[R][C] = s.shelf.map[r][c];
      g.heights[R][C] = s.shelf.map[r][c] === ' ' ? 0 : height(s.shelf.heights[r][c]);
      g.looks[R][C] = s.shelf.looks[r][c] === KEEP ? '.' : s.shelf.looks[r][c];
    }
  }
  if (secret) m.secrets[secret] = { switch: s.switch ? { row: top.row + s.switch[0], col: top.col + s.switch[1] } : null };
  return { model: m, secret, shelf: shelfK, corner: top, turned: s };
}

/** Is every symbol in a template one the game knows? (For the tests.) */
export const templateSymbolsOk = (t) => [t.map, t.shelf?.map ?? []].flat().every((row) => [...row].every((ch) => ch === KEEP || ch in SYMBOLS));
