import { cellOf, cellCenter } from '../levels/buildLevel.js';

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Flow field toward the player on the level grid. Whenever the player enters
 * a new cell, one breadth-first search gives every walkable cell its number of
 * steps to the player. Every chasing enemy then steps toward its neighbor cell
 * with the fewest steps, so all enemies share one search.
 */
export function createFlowField({ width, height, walkable }) {
  const dist = new Int32Array(width * height);
  const queue = new Int32Array(width * height);
  let targetKey = -1;
  const inside = (c, r) => c >= 0 && r >= 0 && c < width && r < height;
  const open = (c, r) => inside(c, r) && walkable[r * width + c] === 1;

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
    for (const [dc, dr] of ORTHO) consider(c + dc, r + dr);
    // Diagonals only when both sides are open, so enemies don't cut corners.
    for (const [dc, dr] of DIAG) {
      const target = dist[(r + dr) * width + (c + dc)];
      const isPlayerCell = inside(c + dc, r + dr) && target === 0;
      if ((open(c + dc, r) && open(c, r + dr)) && (open(c + dc, r + dr) || isPlayerCell)) consider(c + dc, r + dr);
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
