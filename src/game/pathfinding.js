import { cellOf, cellCenter } from '../levels/buildLevel.js';

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Flow field toward the player on the level grid. Whenever the player enters
 * a new cell, one breadth-first search gives every cell an enemy could walk
 * from its number of steps to the player. Every chasing enemy then steps
 * toward its neighbor cell with the fewest steps, so all enemies share one
 * search. `nav` (from navigation.js) says which moves enemies can make: walk,
 * ramps, stairs and drops, but never ladders, toasters or jumps.
 */
export function createFlowField(nav) {
  const { width, height } = nav;
  const dist = new Int32Array(width * height);
  const queue = new Int32Array(width * height);
  let targetKey = -1;
  const inside = (c, r) => c >= 0 && r >= 0 && c < width && r < height;
  const open = (c, r) => nav.isSurface(c, r);

  /** Recompute if the player moved to another cell. */
  function update(x, z) {
    const [c, r] = cellOf(x, z);
    if (!inside(c, r)) return;
    const key = r * width + c;
    if (key === targetKey) return;
    targetKey = key;
    dist.fill(-1);
    // Seed from the player's cell even if it isn't walkable (e.g. standing on
    // a counter): enemies then path to the cells around it.
    dist[key] = 0;
    const seedIsSurface = nav.isSurface(c, r);
    let head = 0;
    let tail = 0;
    queue[tail++] = key;
    while (head < tail) {
      const k = queue[head++];
      const kc = k % width;
      const kr = (k - kc) / width;
      for (const [dc, dr] of ORTHO) {
        const nc = kc + dc;
        const nr = kr + dr;
        if (!open(nc, nr)) continue;
        // Search backwards: can an enemy walk from the neighbor to this cell?
        if (!(k === key && !seedIsSurface) && !nav.canWalk(nc, nr, -dc, -dr)) continue;
        const nk = nr * width + nc;
        if (dist[nk] !== -1) continue;
        dist[nk] = dist[k] + 1;
        queue[tail++] = nk;
      }
    }
  }

  /**
   * Unit direction [dx, dz] to walk from (x, z) toward the player, or null if
   * already in the player's cell or no path is known (then head straight at
   * the player).
   */
  function direction(x, z) {
    const [c, r] = cellOf(x, z);
    if (!inside(c, r)) return null;
    const here = dist[r * width + c];
    if (here <= 0) return null;
    let best = null;
    let bestDist = here;
    const consider = (nc, nr) => {
      if (!inside(nc, nr)) return;
      const d = dist[nr * width + nc];
      if (d < 0 || d >= bestDist) return;
      bestDist = d;
      best = [nc, nr];
    };
    // Only cells it can actually step to (not up a ledge), unless the next
    // cell is you standing on something it can't walk on (then crowd close).
    const hereOpen = nav.isSurface(c, r);
    for (const [dc, dr] of ORTHO) {
      const isPlayerCell = inside(c + dc, r + dr) && dist[(r + dr) * width + (c + dc)] === 0 && !nav.isSurface(c + dc, r + dr);
      if (!hereOpen || isPlayerCell || nav.canWalk(c, r, dc, dr)) consider(c + dc, r + dr);
    }
    // Diagonals only across flat ground at one height (no ramps, no ledges),
    // so enemies don't cut corners.
    const hHere = nav.h(c, r);
    if (nav.flatWith(c, r, hHere)) {
      for (const [dc, dr] of DIAG) {
        if (!inside(c + dc, r + dr)) continue;
        const isPlayerCell = dist[(r + dr) * width + (c + dc)] === 0;
        if (nav.flatWith(c + dc, r, hHere) && nav.flatWith(c, r + dr, hHere) && (nav.flatWith(c + dc, r + dr, hHere) || isPlayerCell)) {
          consider(c + dc, r + dr);
        }
      }
    }
    if (!best) return null;
    const [tx, , tz] = cellCenter(best[0], best[1]);
    const dx = tx - x;
    const dz = tz - z;
    const len = Math.hypot(dx, dz) || 1;
    return [dx / len, dz / len];
  }

  return {
    update,
    direction,
    /** Floor height of the walkable cell at (x, z), or Infinity if it isn't one. */
    floorAt(x, z) {
      const [c, r] = cellOf(x, z);
      if (!nav.isSurface(c, r)) return Infinity;
      const l = nav.link(c, r);
      if (!l || l.kind === 'ladder') return nav.h(c, r);
      // Ramps and stairs: the height of the slope right here.
      const [cx, , cz] = cellCenter(c, r);
      const t = Math.min(1, Math.max(0, ((x - cx) * l.dc - (z - cz) * l.dr) / 2 + 0.5));
      return l.base + (l.top - l.base) * t;
    },
    /** Steps from (x, z) to the player, or -1 if unknown. */
    stepsAt(x, z) {
      const [c, r] = cellOf(x, z);
      return inside(c, r) ? dist[r * width + c] : -1;
    },
    reset() {
      targetKey = -1;
    },
  };
}
