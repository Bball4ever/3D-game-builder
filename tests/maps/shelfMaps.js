// Test maps for Step 16d part 2. 20 wide x 14 tall map; shelves on layer 1 (and 2).
const W = 20;
const pad = (rows, n = 14) => [...rows, ...Array(n - rows.length).fill('')];
export const room = (marks = {}) => {
  const rows = [];
  for (let r = 0; r < 14; r++) {
    let line = r === 0 || r === 13 ? '#'.repeat(W) : '#' + '.'.repeat(W - 2) + '#';
    if (r === 12) line = 'EP' + '.'.repeat(W - 3) + '#';
    rows.push(line.split(''));
  }
  rows[10][6] = 'R';
  for (const [k, ch] of Object.entries(marks)) { const [c, r] = k.split(',').map(Number); rows[r][c] = ch; }
  return rows.map((r) => r.join(''));
};
export const level = ({ name = 'Test', map = room(), heights = null, layers = [], extra = '' }) => {
  let t = `name: ${name}\npar: 120, bonus 0\n${extra}\n${map.join('\n')}\n`;
  if (heights) t += `\nheights:\n${heights.join('\n')}\n`;
  for (const l of layers) {
    t += `\nlayer:\n${pad(l.grid).join('\n')}\nheights:\n${pad(l.heights).join('\n')}\n`;
    if (l.looks) t += `looks:\n${pad(l.looks).join('\n')}\n`;
  }
  return t;
};
const sp = (n) => ' '.repeat(n);
// A: a shelf 8 m up (cols 8-15, rows 2-7) reached by stairs on the map (row 5, cols 3-7),
// with a secret room (stash) and a door on it, and a dough.
export const A = level({
  name: 'Shelf Rooms',
  extra: '',
  map: room({ '3,5': 'B', '4,5': 'B', '5,5': 'B', '6,5': 'B', '7,5': 'B' }),
  layers: [{
    grid: ['', '', sp(8) + '####....', sp(8) + '#$.1....', sp(8) + '####....', sp(8) + '........', sp(8) + '##D##...', sp(8) + '.m......'],
    heights: ['', '', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444'],
  }],
});
// B: shelf 4 m up (cols 4-7, rows 3-5), shelf 8 m up (cols 12-15, rows 3-5), a floating
// ramp between them on row 4 (cols 8-11); a toaster pad on the floor to get up.
export const B = level({
  name: 'Floating Ramp',
  map: room({ '5,7': 'T' }),
  layers: [{
    grid: ['', '', '', sp(4) + '....' + sp(4) + '....', sp(4) + '....////..u.', sp(4) + '....' + sp(4) + '....'],
    heights: ['', '', '', sp(4) + '2222' + sp(4) + '4444', sp(4) + '2222' + sp(4) + '4444', sp(4) + '2222' + sp(4) + '4444'],
  }],
});
// C: hazards on a shelf 8 m up (cols 8-15, rows 2-7), stairs up from the floor.
export const C = level({
  name: 'Shelf Hazards',
  map: room({ '3,5': 'B', '4,5': 'B', '5,5': 'B', '6,5': 'B', '7,5': 'B' }),
  layers: [{
    grid: ['', '', sp(8) + '........', sp(8) + '.X....U.', sp(8) + '........', sp(8) + '...V....', sp(8) + '......I.', sp(8) + '........'],
    heights: ['', '', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444'],
    looks: ['', '', sp(8) + 'ss......', sp(8) + '........', sp(8) + '....gg..', sp(8) + '....ee..', sp(8) + 'ww......', ''],
  }],
});
// D: the exit and a secret switch on a shelf (stairs up).
export const D = level({
  name: 'Shelf Exit',
  map: room({ '0,12': '#', '3,5': 'B', '4,5': 'B', '5,5': 'B', '6,5': 'B', '7,5': 'B' }),
  extra: 'secret 1: switch 14,4,1',
  layers: [{
    grid: ['', '', sp(8) + '#####..#', sp(8) + '#$..1..E', sp(8) + '#####..#', sp(8) + '........', sp(8) + '........', sp(8) + '........'],
    heights: ['', '', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444', sp(8) + '44444444'],
  }],
});
