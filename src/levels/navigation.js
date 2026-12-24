// Which spots you can move between on a level grid with heights. Plain
// JavaScript (no Babylon), shared by enemy pathfinding and `npm run check-levels`.
//
// Everyone can walk between cells at the same height, go up and down ramps
// and stairs (long runs of cells that rise a bit per cell), and drop off ledges.
// Enemies can also climb ladders and ride toaster pads, if their type's
// `climbs` in the config says so. Only the player can jump up (a jump plus an
// upward dash) or jump gaps (a jump plus a flat dash).
//
// Floating shelves: a cell can have its floor plus shelves above it (the
// level's `layers`). Each of those is a "spot". A spot's row is
// layer * rows + row, where rows is the map's height, so on a map with no
// shelves a spot is just a cell and its key is row * width + col as always.
// Walking into a neighbor cell lands you on the highest spot there that's no
// more than a step above you (dropping off a shelf edge, like off a counter),
// as long as no shelf above is in the way of your head. A wall (or secret
// wall) on a shelf goes from the shelf up to the ceiling, so it blocks the
// shelf but you can still walk under it.

const SURFACES = ['floor', 'ladder', 'ramp', 'stairs', 'toaster', 'door'];
const RAMPISH = ['ramp', 'stairs'];
const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * `level` is a parsed level. Options (meters, cells):
 *   step           height difference that counts as level ground (default 0.3)
 *   jumpUp         how high the player can jump onto something (default 2)
 *   dashLift       how much higher an upward air dash gets the player (default 0)
 *   dashCells      a jump plus a flat air dash lands this many cells away,
 *                  at the same height or lower (default 2: a one-cell gap, no dash)
 *   ladderReach    how far above a ladder's top your feet can get jumping (or
 *                  dashing) off it, with the usual margin (default: no jumping
 *                  off ladders, only climbing to the top)
 *   toasterHeight  how high a toaster pad launches you (default 6)
 *   toasterCells   how far (in cells) you can steer during a launch (default 3)
 *   shelfThickness how thick a floating shelf is (default 0.4)
 *   clearance      room you need over your feet (default 1.8)
 *   doorOpen       (col, spot row) => is that door open right now? Enemies can't
 *                  open doors, so they only go through open ones. The player
 *                  always can (doors open for you). Default: all closed.
 *   locked         (col, spot row) => is that a locked door you don't have the key
 *                  for? The player can't go through those. Default: none.
 */
export function createNav(
  level,
  { step = 0.3, jumpUp = 2, dashLift = 0, dashCells = 2, ladderReach = null, toasterHeight = 6, toasterCells = 3, shelfThickness = 0.4, clearance = 1.8, doorOpen = () => false, locked = () => false } = {},
) {
  const { width, links } = level;
  const rows = level.height;
  const layers = level.layers ?? [];
  // Every spot row: the map's rows, then each shelf layer's rows.
  const cells = [...level.cells, ...layers.flatMap((l) => l.cells)];
  const heights = [...level.heights, ...layers.flatMap((l) => l.heights)];
  const height = cells.length;
  const jumpHeight = jumpUp + 0.4; // how high your feet get in a jump
  const reachUp = jumpUp + dashLift; // a jump with an upward dash at the top
  const gapReach = Math.max(2, Math.floor(dashCells)); // cells away a jump (with a flat dash) lands
  const inside = (c, r) => c >= 0 && r >= 0 && c < width && r < height;
  const cell = (c, r) => (inside(c, r) ? cells[r][c] : 'void');
  const isSurface = (c, r) => SURFACES.includes(cell(c, r));
  const h = (c, r) => heights[r][c];
  const link = (c, r) => links.get(`${c},${r}`);
  /** The spot rows of the cell at (c, row) on the map, floor first: [spot row, ...]. */
  const column = (c, row) => {
    const out = [];
    for (let k = 0; k <= layers.length; k++) if (cell(c, k * rows + row) !== 'void') out.push(k * rows + row);
    return out;
  };
  /** Walls on a shelf go from the shelf up to the ceiling. */
  const tallOnShelf = (c, v) => v >= rows && ['wall', 'secret'].includes(cell(c, v));
  /** Is a shelf board (or a wall standing on a shelf) in cell (c, row) in the way of anyone between heights y0 and y1? */
  function shelfBetween(c, row, y0, y1) {
    for (let k = 1; k <= layers.length; k++) {
      const v = k * rows + row;
      if (cell(c, v) === 'void') continue;
      const top = h(c, v);
      if ((top > y0 + 1e-6 || tallOnShelf(c, v)) && top - shelfThickness < y1 - 1e-6) return true;
    }
    return false;
  }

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
   * The spot you get to walking (or dropping) from (c, r) into the neighbor
   * cell that way, or -1 if you can't. It's the highest spot there whose near
   * side is at most a step above the side of this one facing it, if that's
   * somewhere you can stand and no shelf is in the way of your head.
   */
  function walkTarget(c, r, dc, dr, who = 'enemy') {
    if (!isSurface(c, r)) return -1;
    const row = r % rows;
    const nc = c + dc;
    const nrow = row + dr;
    if (nc < 0 || nc >= width || nrow < 0 || nrow >= rows) return -1;
    const mine = edge(c, r, dc, dr)[1];
    let best = -1;
    let bestH = -Infinity;
    for (const v of column(nc, nrow)) {
      const low = SURFACES.includes(cell(nc, v)) ? edge(nc, v, -dc, -dr)[0] : h(nc, v);
      if (v < rows && ['wall', 'secret'].includes(cell(nc, v))) return -1; // walls go all the way up
      if (low <= mine + step && low > bestH) {
        best = v;
        bestH = low;
      }
    }
    if (best < 0 || !isSurface(nc, best)) return -1;
    if (who !== 'player' && ((cell(c, r) === 'door' && !doorOpen(c, r)) || (cell(nc, best) === 'door' && !doorOpen(nc, best)))) return -1;
    if (shelfBetween(nc, nrow, Math.max(bestH, h(nc, best)), Math.max(mine, bestH) + clearance)) return -1;
    return best;
  }

  /** Can anyone walk (or drop) from (c, r) to the neighbor cell that way? */
  function canWalk(c, r, dc, dr, who = 'enemy') {
    return walkTarget(c, r, dc, dr, who) >= 0;
  }

  /** Where you stand to jump from (c, r): the low edge on a ramp or stairs, to be safe. */
  const standHeight = (c, r) => (RAMPISH.includes(cell(c, r)) ? link(c, r).base : h(c, r));

  /** The spot a ladder at (c, r) leans on (where climbing it gets you), or null. */
  function ladderTop(c, r) {
    const l = link(c, r);
    return cell(c, r) === 'ladder' && l ? [c + l.dc, l.toRow ?? r + l.dr] : null;
  }

  /**
   * Spots a toaster pad at (c, r) can land you on: in each cell within
   * `toasterCells` with a clear line through the air, the highest spot that
   * isn't too high, if nothing hangs over it lower than you fly.
   */
  function toasterLandings(c, r) {
    if (cell(c, r) !== 'toaster') return [];
    const out = [];
    const hA = standHeight(c, r);
    const apex = hA + toasterHeight;
    const row = r % rows;
    if (shelfBetween(c, row, hA, apex + clearance)) return []; // it would launch you into a shelf
    const R = Math.floor(toasterCells);
    for (let dr = -R; dr <= R; dr++) {
      for (let dc = -R; dc <= R; dc++) {
        const nc = c + dc;
        const nrow = row + dr;
        if ((dc === 0 && dr === 0) || Math.hypot(dc, dr) > toasterCells || nc < 0 || nc >= width || nrow < 0 || nrow >= rows) continue;
        let best = -1;
        for (const v of column(nc, nrow)) if (h(nc, v) <= apex - 0.5 && (best < 0 || h(nc, v) > h(nc, best))) best = v;
        if (best < 0 || !isSurface(nc, best)) continue;
        if (shelfBetween(nc, nrow, h(nc, best), apex + 0.5)) continue;
        if (clearFlight(c, row, nc, nrow, apex)) out.push([nc, best]);
      }
    }
    return out;
  }

  /**
   * Moves an enemy can make from (c, r), as [col, spot row, kind] with kind
   * 'walk' (walking, ramps, stairs and drops), 'ladder' or 'toaster'. Ladders
   * and toaster pads only when `climbs` allows them.
   */
  function enemyMoveList(c, r, who = 'enemy', climbs = {}) {
    const out = [];
    for (const [dc, dr] of ORTHO) {
      const v = walkTarget(c, r, dc, dr, who);
      if (v >= 0) out.push([c + dc, v, 'walk']);
    }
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

  /** Spots an enemy can move to in one move from (c, r) (see enemyMoveList). */
  function enemyMoves(c, r, who = 'enemy', climbs = {}) {
    return enemyMoveList(c, r, who, climbs).map(([nc, nr]) => [nc, nr]);
  }

  /**
   * Does a straight line between two cell centers (map rows) stay clear of
   * walls? Walls, doors and secret walls on a shelf count too, if you'd fly
   * up past the shelf (they go up to the ceiling).
   */
  function clearFlight(c0, r0, c1, r1, apex = Infinity) {
    const n = Math.ceil(Math.hypot(c1 - c0, r1 - r0) * 3);
    for (let i = 1; i < n; i++) {
      const c = Math.floor(c0 + 0.5 + ((c1 - c0) * i) / n);
      const r = Math.floor(r0 + 0.5 + ((r1 - r0) * i) / n);
      if (['wall', 'void', 'shelf', 'door', 'secret'].includes(cell(c, r))) return false; // a door has wall above it
      for (let k = 1; k <= layers.length; k++) {
        const v = k * rows + r;
        if (['wall', 'door', 'secret'].includes(cell(c, v)) && h(c, v) - shelfThickness < apex) return false;
      }
    }
    return true;
  }

  /** A locked door you don't have the key for: the player can't get into (or over) it. */
  const lockedDoor = (c, r) => cell(c, r) === 'door' && locked(c, r);

  /** Spots the player can reach in one move from (c, r). */
  function playerMoves(c, r) {
    if (lockedDoor(c, r)) return [];
    // Walking, ladders and toaster pads, like a climbing enemy...
    const out = enemyMoves(c, r, 'player', { ladders: true, toasters: true }).filter(([nc, nr]) => !lockedDoor(nc, nr));
    if (!isSurface(c, r)) return out;
    const hA = standHeight(c, r);
    const row = r % rows;
    const add = (nc, nr) => {
      if (!lockedDoor(nc, nr) && !out.some(([x, y]) => x === nc && y === nr)) out.push([nc, nr]);
    };
    /** The highest spot in cell (nc, nrow) at most `top` high, or -1. */
    const highest = (nc, nrow, top) => {
      let best = -1;
      for (const v of column(nc, nrow)) if (h(nc, v) <= top && (best < 0 || h(nc, v) > h(nc, best))) best = v;
      return best;
    };
    const inMap = (nc, nrow) => nc >= 0 && nc < width && nrow >= 0 && nrow < rows;
    // ...plus jumps.
    for (const [dc, dr] of ORTHO) {
      const nc = c + dc;
      const nrow = row + dr;
      if (!inMap(nc, nrow)) continue;
      // Jump (and dash up) onto a neighbor (no shelf over either cell in the way of your head).
      const up = highest(nc, nrow, hA + reachUp);
      if (up >= 0 && isSurface(nc, up) && !RAMPISH.includes(cell(nc, up))) {
        const land = Math.max(hA, h(nc, up));
        if (!shelfBetween(c, row, land, land + clearance) && !shelfBetween(nc, nrow, land, land + clearance)) add(nc, up);
      }
      // Jump a gap to the same height or lower: one cell with a plain jump,
      // more with a flat dash in the air (up to gapReach cells away). Every
      // cell you pass over has to be something you can fly over: the highest
      // spot there that isn't taller than where you jump from (no jumping
      // through blocks), on the map or a floating shelf. Not a wall, outside
      // or a tall cereal box. And no shelf in the way of the arc.
      const arc = hA + jumpHeight + clearance; // (a flat dash adds no height)
      for (let k = 2; k <= gapReach; k++) {
        const gc = c + k * dc;
        const grow = row + k * dr;
        if (!inMap(gc, grow)) break;
        let midOk = true;
        for (let j = 1; j < k && midOk; j++) {
          const mc = c + j * dc;
          const mrow = row + j * dr;
          const midV = highest(mc, mrow, hA + step);
          midOk = midV >= 0 && !['wall', 'void', 'shelf', 'secret'].includes(cell(mc, midV)) && !lockedDoor(mc, midV);
        }
        if (!midOk) break; // nothing further this way either
        const path = Array.from({ length: k + 1 }, (_, j) => [c + j * dc, row + j * dr]);
        if (path.some(([x, y]) => shelfBetween(x, y, hA + step, arc))) break;
        const far = highest(gc, grow, hA + step);
        if (far >= 0 && isSurface(gc, far)) add(gc, far);
      }
    }
    // Off a ladder: you can jump or dash off it anywhere up to its top, away
    // from it (every way but into it). The cells right beside a ladder are
    // never higher than its foot (the map checker allows only one higher
    // neighbor), so this reaches cells 2 or more away, over a gap, up to
    // ladderReach above the top. Climbing still goes only up (to the top);
    // coming down from the top is a drop back into this cell.
    const top = ladderReach === null ? null : ladderTop(c, r);
    if (top) {
      const hT = h(top[0], top[1]);
      const l = link(c, r);
      const arc = hT + ladderReach + 0.4 + clearance;
      for (const [dc, dr] of ORTHO) {
        if (dc === l.dc && dr === l.dr) continue; // into the ladder
        for (let k = 2; k <= gapReach; k++) {
          const gc = c + k * dc;
          const grow = row + k * dr;
          if (!inMap(gc, grow)) break;
          let midOk = true;
          for (let j = 1; j < k && midOk; j++) {
            const mc = c + j * dc;
            const mrow = row + j * dr;
            const midV = highest(mc, mrow, hT + step);
            midOk = midV >= 0 && !['wall', 'void', 'shelf', 'secret'].includes(cell(mc, midV)) && !lockedDoor(mc, midV);
          }
          if (!midOk) break;
          const path = Array.from({ length: k + 1 }, (_, j) => [c + j * dc, row + j * dr]);
          if (path.some(([x, y]) => shelfBetween(x, y, hT + step, arc))) break;
          const far = highest(gc, grow, hT + ladderReach);
          if (far >= 0 && isSurface(gc, far) && !RAMPISH.includes(cell(gc, far))) {
            const land = h(gc, far);
            if (!shelfBetween(gc, grow, land, land + clearance)) add(gc, far);
          }
        }
      }
    }
    return out;
  }

  /**
   * Every spot reachable from (c, r) as a Set of keys (spot row * width + col).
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
   * Every spot (as spot row * width + col) from which the player can get to
   * (c, r): a backwards search over the player's moves.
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

  /**
   * The spot row you're on in the cell at (c, row) with your feet at `feet`:
   * the highest spot there you could be standing on. On a map without
   * shelves it's always `row`.
   */
  function spotAt(c, row, feet) {
    let best = row;
    for (const v of column(c, row)) if (v >= rows && isSurface(c, v) && h(c, v) <= feet + 0.6) best = v;
    return best;
  }

  /** How high the underside of the lowest shelf over (c, row) above `feet` is (Infinity if none). */
  function ceilingAt(c, row, feet) {
    let best = Infinity;
    for (let k = 1; k <= layers.length; k++) {
      const v = k * rows + row;
      if (cell(c, v) === 'void') continue;
      const under = h(c, v) - shelfThickness;
      if (under > feet && under < best) best = under;
    }
    return best;
  }

  return {
    width,
    height,
    rows,
    layers: layers.length,
    inside,
    isSurface,
    h,
    link,
    edge,
    canWalk,
    walkTarget,
    ladderTop,
    toasterLandings,
    enemyMoveList,
    enemyMoves,
    playerMoves,
    reachable,
    canReachTo,
    flatWith,
    spotAt,
    ceilingAt,
  };
}
