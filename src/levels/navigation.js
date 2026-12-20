// Which cells you can move between on a level grid with heights. Plain
// JavaScript (no Babylon), shared by enemy pathfinding and `npm run check-levels`.
//
// Everyone can walk between cells at the same height, go up and down ramps
// and stairs (long runs of cells that rise a bit per cell), and drop off ledges. Only the player can also jump up, jump a
// one-cell gap, climb ladders and ride toaster pads.

const SURFACES = ['floor', 'ladder', 'ramp', 'stairs', 'toaster', 'door'];
const RAMPISH = ['ramp', 'stairs'];
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * `level` is a parsed level. Options (meters, cells):
 *   step           height difference that counts as level ground (default 0.3)
 *   jumpUp         how high the player can jump onto something (default 2)
 *   toasterHeight  how high a toaster pad launches you (default 6)
 *   toasterCells   how far (in cells) you can steer during a launch (default 3)
 *   doorOpen       (col, row) => is that door open right now? Enemies can't
 *                  open doors, so they only go through open ones. The player
 *                  always can (doors open for you). Default: all closed.
 */
export function createNav(level, { step = 0.3, jumpUp = 2, toasterHeight = 6, toasterCells = 3, doorOpen = () => false } = {}) {
  const { width, height, cells, heights, links } = level;
  const inside = (c, r) => c >= 0 && r >= 0 && c < width && r < height;
  const cell = (c, r) => (inside(c, r) ? cells[r][c] : 'void');
  const isSurface = (c, r) => SURFACES.includes(cell(c, r));
  const h = (c, r) => heights[r][c];
  const link = (c, r) => links.get(`${c},${r}`);

  /**
   * Heights along the side of (c, r) that faces (dc, dr), as [low, high].
   * Flat cells are level; a ramp or stairs cell is at its high edge on its
   * uphill side, its low edge on its downhill side, and counts as its middle
   * height on its other two sides (where you'd cross onto it).
   */
  function edge(c, r, dc, dr) {
    const l = RAMPISH.includes(cell(c, r)) ? link(c, r) : null;
    if (!l) return [h(c, r), h(c, r)];
    if (dc === l.dc && dr === l.dr) return [l.top, l.top];
    if (dc === -l.dc && dr === -l.dr) return [l.base, l.base];
    return [h(c, r), h(c, r)];
  }

  /**
   * Can anyone walk (or drop) from (c, r) to the neighbor (c + dc, r + dr)?
   * Yes if the lowest point of the neighbor's near side is at most a step
   * above the highest point of this cell's side facing it.
   */
  function canWalk(c, r, dc, dr, who = 'enemy') {
    const nc = c + dc;
    const nr = r + dr;
    if (!isSurface(c, r) || !isSurface(nc, nr)) return false;
    if (who !== 'player' && ((cell(c, r) === 'door' && !doorOpen(c, r)) || (cell(nc, nr) === 'door' && !doorOpen(nc, nr)))) return false;
    return edge(nc, nr, -dc, -dr)[0] <= edge(c, r, dc, dr)[1] + step;
  }

  /** Where you stand to jump from (c, r): the low edge on a ramp or stairs, to be safe. */
  const standHeight = (c, r) => (RAMPISH.includes(cell(c, r)) ? link(c, r).base : h(c, r));

  /** Cells an enemy can move to in one step from (c, r). */
  function enemyMoves(c, r, who = 'enemy') {
    const out = [];
    for (const [dc, dr] of ORTHO) if (canWalk(c, r, dc, dr, who)) out.push([c + dc, r + dr]);
    return out;
  }

  /** Does a straight line between two cell centers stay clear of walls? */
  function clearFlight(c0, r0, c1, r1) {
    const n = Math.ceil(Math.hypot(c1 - c0, r1 - r0) * 3);
    for (let i = 1; i < n; i++) {
      const c = Math.floor(c0 + 0.5 + ((c1 - c0) * i) / n);
      const r = Math.floor(r0 + 0.5 + ((r1 - r0) * i) / n);
      if (['wall', 'void', 'shelf', 'door'].includes(cell(c, r))) return false; // a door has wall above it
    }
    return true;
  }

  /** Cells the player can reach in one move from (c, r). */
  function playerMoves(c, r) {
    const out = enemyMoves(c, r, 'player');
    if (!isSurface(c, r)) return out;
    const hA = standHeight(c, r);
    const add = (nc, nr) => {
      if (!out.some(([x, y]) => x === nc && y === nr)) out.push([nc, nr]);
    };
    for (const [dc, dr] of ORTHO) {
      const nc = c + dc;
      const nr = r + dr;
      // Jump up onto a neighbor.
      if (isSurface(nc, nr) && !RAMPISH.includes(cell(nc, nr)) && h(nc, nr) <= hA + jumpUp) add(nc, nr);
      // Jump a one-cell gap to the same height or lower.
      const gc = c + 2 * dc;
      const gr = r + 2 * dr;
      const mid = cell(nc, nr);
      // The middle can't be taller than where you jump from (no jumping through blocks).
      const midLow = inside(nc, nr) && h(nc, nr) <= hA + step;
      if (isSurface(gc, gr) && !['wall', 'void', 'shelf'].includes(mid) && midLow && h(gc, gr) <= hA + step) add(gc, gr);
    }
    // Ladder: climb to the cell it leans on.
    const l = link(c, r);
    if (cell(c, r) === 'ladder' && l) add(c + l.dc, r + l.dr);
    // Toaster pad: launch, then steer to anything in range that isn't too high.
    if (cell(c, r) === 'toaster') {
      const R = Math.floor(toasterCells);
      for (let dr = -R; dr <= R; dr++) {
        for (let dc = -R; dc <= R; dc++) {
          const nc = c + dc;
          const nr = r + dr;
          if (Math.hypot(dc, dr) > toasterCells || !isSurface(nc, nr)) continue;
          if (h(nc, nr) <= hA + toasterHeight - 0.5 && clearFlight(c, r, nc, nr)) add(nc, nr);
        }
      }
    }
    return out;
  }

  /** Every cell reachable from (c, r) as a Set of keys (row * width + col). */
  function reachable(c, r, who = 'player') {
    const moves = who === 'player' ? playerMoves : enemyMoves;
    const seen = new Set([r * width + c]);
    const queue = [[c, r]];
    while (queue.length) {
      const [qc, qr] = queue.shift();
      for (const [nc, nr] of moves(qc, qr)) {
        const k = nr * width + nc;
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push([nc, nr]);
      }
    }
    return seen;
  }

  /**
   * Every cell (as row * width + col) from which the player can get to (c, r):
   * a backwards search over the player's moves.
   */
  function canReachTo(c, r) {
    const into = new Map(); // target key -> list of source keys
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        if (!isSurface(col, row)) continue;
        for (const [nc, nr] of playerMoves(col, row)) {
          const k = nr * width + nc;
          if (!into.has(k)) into.set(k, []);
          into.get(k).push(row * width + col);
        }
      }
    }
    const goal = r * width + c;
    const seen = new Set([goal]);
    const queue = [goal];
    while (queue.length) {
      const k = queue.pop();
      for (const from of into.get(k) ?? []) {
        if (seen.has(from)) continue;
        seen.add(from);
        queue.push(from);
      }
    }
    return seen;
  }

  /** Plain level ground (no ramp) at the same height, for diagonal steps. */
  function flatWith(c, r, hRef) {
    return isSurface(c, r) && !RAMPISH.includes(cell(c, r)) && Math.abs(h(c, r) - hRef) <= step;
  }

  return { width, height, inside, isSurface, h, link, edge, canWalk, enemyMoves, playerMoves, reachable, canReachTo, flatWith };
}
