// The gun bench's setups: their maps (built here, so there are no new map
// symbols and nothing for the level checker to read) and where things go.
// Cells are 2 m: cell (c, r) has its middle at x = (c + .5) * 2, z = -(r + .5) * 2.

/** A map: a border of walls, '.' inside, with `paint(c, r)` overriding cells. Optional heights grid. */
function makeMap(name, w, h, paint, heights = null) {
  const rows = [];
  for (let r = 0; r < h; r++) {
    let line = '';
    for (let c = 0; c < w; c++) line += paint(c, r) ?? (c === 0 || r === 0 || c === w - 1 || r === h - 1 ? '#' : '.');
    rows.push(line);
  }
  let text = `name: ${name}\npar: 600, bonus 0\n${rows.join('\n')}\n`;
  if (heights) {
    const hs = [];
    for (let r = 0; r < h; r++) {
      let line = '';
      for (let c = 0; c < w; c++) line += heights(c, r) ?? '.';
      hs.push(line);
    }
    text += `\nheights:\n${hs.join('\n')}\n`;
  }
  return text;
}

// An open room for the charging fights.
const OPEN = makeMap('Bench Open', 26, 24, (c, r) => (c === 1 && r === 23 ? 'E' : c === 24 && r === 1 ? 'R' : c === 5 && r === 12 ? 'P' : null));

// A 1-cell hallway, 40 cells long.
const HALL = makeMap('Bench Hall', 40, 5, (c, r) => {
  if (r === 1 || r === 3) return '#';
  if (r === 2 && c === 0) return 'E';
  if (r === 2 && c === 1) return 'P';
  if (r === 2 && c === 38) return 'R';
  return null;
});

// A big room for long range: you stand at the south end.
const RANGE = makeMap('Bench Range', 26, 24, (c, r) => (c === 1 && r === 23 ? 'E' : c === 1 && r === 1 ? 'R' : c === 12 && r === 21 ? 'P' : null));

// An L: a north arm (columns 1-5) you stand in, turning east at the top
// (rows 1-3). The spitters are in the east arm, out of sight past the corner.
const CORNER = makeMap('Bench Corner', 20, 16, (c, r) => {
  if (c === 0 && r === 14) return 'E';
  if (c === 1 && r === 1) return 'R';
  if (c === 1 && r === 5) return 'P';
  if (r >= 4 && r <= 14 && c >= 6) return '#'; // the inside of the L is solid
  return null;
});

// A 4 m counter (heights digit 2) across the room, about 7 m in front of you.
const COVER_COUNTER = (c, r) => r >= 14 && r <= 15 && c >= 4 && c <= 15;
const COVER = makeMap(
  'Bench Cover',
  20,
  22,
  (c, r) => (c === 1 && r === 21 ? 'E' : c === 1 && r === 1 ? 'R' : c === 9 && r === 19 ? 'P' : null),
  (c, r) => (COVER_COUNTER(c, r) ? '2' : null),
);

const dough = (x, z) => ({ type: 'moldyDough', pos: [x, 0, z] });
const spitter = (x, z, track) => ({ type: 'crumbSpitter', pos: [x, 0, z], track });

/**
 * Each setup:
 * - kind: 'general' (the bot moves) or 'job' (it stands still in its start area);
 * - map (a custom level's text) or level (a main level's index, for bosses);
 * - start: where the bot stands (x, z) and faces (yaw);
 * - enemies: what's there at the start (awake unless the setup is a job one);
 * - waves: more groups that come once the last one is gone;
 * - cap: seconds;
 * - arena: for a boss, the cell (col, row) on its raised arena floor where the bot
 *   starts, about 12 m from the boss, as if it had just climbed up;
 * - bounce: for the Cookie Cutter's one-bounce shot, the wall plane to bounce off.
 */
export const SETUPS = {
  crowd: {
    n: 1, label: 'Crowd', kind: 'general', map: OPEN, cap: 120,
    start: [11, -25, Math.PI / 2],
    enemies: [[26, -23], [26, -25], [26, -27], [28, -22], [28, -24.5], [28, -27.5], [30, -24], [30, -26]].map(([x, z]) => dough(x, z)),
  },
  hallway: {
    n: 2, label: 'Hallway', kind: 'general', map: HALL, cap: 120,
    start: [3, -5, Math.PI / 2],
    enemies: [18, 21, 24, 27, 30, 33].map((x) => dough(x, -5)),
  },
  tough: {
    n: 3, label: 'Tough one', kind: 'general', map: OPEN, cap: 120,
    start: [11, -25, Math.PI / 2],
    enemies: [{ type: 'staleLoaf', pos: [26, 0, -25] }],
  },
  longFight: {
    n: 4, label: 'Long fight', kind: 'general', map: OPEN, cap: 180,
    start: [11, -25, Math.PI / 2],
    waves: [0, 1, 2].map(() => [[26, -21], [26, -24], [26, -27], [26, -30], [28.5, -22.5], [28.5, -25.5], [28.5, -28.5], [31, -21], [31, -25], [31, -29]].map(([x, z]) => dough(x, z))),
  },
  longRange: {
    n: 5, label: 'Long range', kind: 'job', map: RANGE, cap: 60,
    start: [25, -43, 0],
    // 25-35 m away, at least 8 m apart, two past 30 m.
    enemies: [spitter(13, -17, [1.5, 0]), spitter(37, -17, [1.5, 0]), spitter(20, -7, [1.5, 0]), spitter(31, -8, [1.5, 0])],
  },
  corner: {
    n: 6, label: 'Around the corner', kind: 'job', map: CORNER, cap: 60,
    // You stand at the west side of the north arm. The spitters keep near the
    // inside wall of the east arm (z = -8), so they're hidden, while a disc
    // bounced off the north wall (z = -2) clears the inner corner (12, -8).
    start: [3, -11, Math.PI / 4],
    enemies: [spitter(22, -6.5, [1.5, 0]), spitter(25, -6.5, [1.5, 0]), spitter(28, -6.5, [1.5, 0]), spitter(31, -6.5, [1.5, 0])],
    bounce: { axis: 2, at: -2 }, // the north wall's face (z = -2)
  },
  cover: {
    n: 7, label: 'Over the cover', kind: 'job', map: COVER, cap: 60,
    start: [19, -39, 0],
    // 8-12 m behind the counter (its far face is at z = -28).
    enemies: [spitter(14, -20, [1.5, 0]), spitter(24, -20, [1.5, 0]), spitter(12, -16, [1.5, 0]), spitter(26, -16, [1.5, 0])],
    counter: { min: [8, 0, -32], max: [32, 4, -28] },
  },
  burntLoaf: { n: 8, label: 'Burnt Loaf boss', kind: 'general', level: 2, cap: 120, boss: true, arena: [2, 7] },
  fruitcake: { n: 9, label: 'Frozen Fruitcake boss', kind: 'general', level: 5, cap: 120, boss: true, arena: [14, 7] },
};

export const SETUP_IDS = Object.keys(SETUPS);
