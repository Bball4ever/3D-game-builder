// Which cells you can move between on a level grid with heights. Plain
// JavaScript (no Babylon), shared by enemy pathfinding and `npm run check-levels`.
//
// Everyone can walk between cells at the same height, go up and down ramps
// and stairs (long runs of cells that rise a bit per cell), and drop off ledges.
// Enemies can also climb ladders and ride toaster pads, if their type's
// `climbs` in the config says so. Only the player can jump up or jump a
// one-cell gap.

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
 *   locked         (col, row) => is that a locked door you don't have the key
 *                  for? The player can't go through those. Default: none.
 */
export function createNav(level, { step = 0.3, jumpUp = 2, toasterHeight = 6, toasterCells = 3, doorOpen = () => false, locked = () => false } = {}) {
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

  /** The cell a ladder at (c, r) leans on (where climbing it gets you), or null. */
  function ladderTop(c, r) {
    const l = link(c, r);
    return cell(c, r) === 'ladder' && l ? [c + l.dc, r + l.dr] : null;
  }

  /**
   * Cells a toaster pad at (c, r) can land you on: anything within
   * `toasterCells` that isn't too high and has a clear line through the air.
   */
  function toasterLandings(c, r) {
    if (cell(c, r) !== 'toaster') return [];
    const out = [];
    const hA = standHeight(c, r);
    const R = Math.floor(toasterCells);
    for (let dr = -R; dr <= R; dr++) {
      for (let dc = -R; dc <= R; dc++) {
        const nc = c + dc;
        const nr = r + dr;
        if ((dc === 0 && dr === 0) || Math.hypot(dc, dr) > toasterCells || !isSurface(nc, nr)) continue;
        if (h(nc, nr) <= hA + toasterHeight - 0.5 && clearFlight(c, r, nc, nr)) out.push([nc, nr]);
      }
    }
    return out;
  }

  /**
   * Moves an enemy can make from (c, r), as [col, row, kind] with kind
   * 'walk' (walking, ramps, stairs and drops), 'ladder' or 'toaster'. Ladders
   * and toaster pads only when `climbs` allows them.
   */
  function enemyMoveList(c, r, who = 'enemy', climbs = {}) {
    const out = [];
    for (const [dc, dr] of ORTHO) if (canWalk(c, r, dc, dr, who)) out.push([c + dc, r + dr, 'walk']);
    if (!isSurface(c, r)) return out;
    // A closed door: enemies can't go through those.
    const shut = (nc, nr) => who !== 'player' && cell(nc, nr) === 'door' && !doorOpen(nc, nr);
    const add = (nc, nr, kind) => {
      if (!shut(nc, nr) && !out.some(([x, y]) => x === nc && y === nr)) out.push([nc, nr, kind]);
    };
    if (climbs.ladders) {
      const top = ladderTop(c, r);
      if (top) add(top[0], top[1], 'ladder');
    }
    if (climbs.toasters) for (const [nc, nr] of toasterLandings(c, r)) add(nc, nr, 'toaster');
    return out;
  }

  /** Cells an enemy can move to in one move from (c, r) (see enemyMoveList). */
  function enemyMoves(c, r, who = 'enemy', climbs = {}) {
    return enemyMoveList(c, r, who, climbs).map(([nc, nr]) => [nc, nr]);
  }

  /** Does a straight line between two cell centers stay clear of walls? */
  function clearFlight(c0, r0, c1, r1) {
    const n = Math.ceil(Math.hypot(c1 - c0, r1 - r0) * 3);
    for (let i = 1; i < n; i++) {
      const c = Math.floor(c0 + 0.5 + ((c1 - c0) * i) / n);
      const r = Math.floor(r0 + 0.5 + ((r1 - r0) * i) / n);
      if (['wall', 'void', 'shelf', 'door', 'secret'].includes(cell(c, r))) return false; // a door has wall above it
    }
    return true;
  }

  /** A locked door you don't have the key for: the player can't get into (or over) it. */
  const lockedDoor = (c, r) => cell(c, r) === 'door' && locked(c, r);

  /** Cells the player can reach in one move from (c, r). */
  function playerMoves(c, r) {
    if (lockedDoor(c, r)) return [];
    // Walking, ladders and toaster pads, like a climbing enemy...
    const out = enemyMoves(c, r, 'player', { ladders: true, toasters: true }).filter(([nc, nr]) => !lockedDoor(nc, nr));
    if (!isSurface(c, r)) return out;
    const hA = standHeight(c, r);
    const add = (nc, nr) => {
      if (!lockedDoor(nc, nr) && !out.some(([x, y]) => x === nc && y === nr)) out.push([nc, nr]);
    };
    // ...plus jumps.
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
      if (isSurface(gc, gr) && !['wall', 'void', 'shelf', 'secret'].includes(mid) && !lockedDoor(nc, nr) && midLow && h(gc, gr) <= hA + step) add(gc, gr);
    }
    return out;
  }

  /**
   * Every cell reachable from (c, r) as a Set of keys (row * width + col).
   * For an enemy, `climbs` says whether it can use ladders and toaster pads.
   */
  function reachable(c, r, who = 'player', climbs = {}) {
    const moves = who === 'player' ? playerMoves : (mc, mr) => enemyMoves(mc, mr, who, climbs);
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

  return { width, height, inside, isSurface, h, link, edge, canWalk, ladderTop, toasterLandings, enemyMoveList, enemyMoves, playerMoves, reachable, canReachTo, flatWith };
}
