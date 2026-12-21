import { cellOf, cellCenter } from '../levels/buildLevel.js';

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Flow field toward the player on the level grid. Whenever the player enters
 * a new cell, one search gives every cell an enemy could move from the time
 * it takes to get to the player. Every chasing enemy then heads for the
 * neighbor that gets it there soonest, so all enemies of one kind share one
 * search. `nav` (from navigation.js) says which moves enemies can make: walk,
 * ramps, stairs and drops, plus ladders and toaster pads if `climbs` says so.
 * Never jumps.
 *
 * Each move costs the seconds it really takes (`speed` is the enemy's
 * walking speed; `costs` holds the shared numbers), so slow ladders and pads
 * only get used when they're quicker or the only way.
 */
export function createFlowField(nav, { climbs = {}, speed = 3 } = {}, costs = {}, moveList = null) {
  const { width, height } = nav;
  const { cellSize = 2, climbSpeed = 1.5, gravity = 25, toasterHeight = 9, toasterWait = 0.6 } = costs;
  const dist = new Float64Array(width * height); // seconds to the player, or -1
  let targetKey = -1;
  let into = null; // for each cell, [from, seconds] of the moves that end there
  const inside = (c, r) => c >= 0 && r >= 0 && c < width && r < height;
  const open = (c, r) => nav.isSurface(c, r);
  const walkTime = cellSize / speed;
  const launchUp = Math.sqrt(2 * gravity * toasterHeight);

  /** Seconds a move from (c, r) to (nc, nr) takes. */
  function moveTime(c, r, nc, nr, kind) {
    if (kind === 'ladder') {
      // Walk up to it, climb it, step off at the top.
      const l = nav.link(c, r);
      return walkTime + Math.max(0, l.top - nav.h(c, r)) / climbSpeed;
    }
    if (kind === 'toaster') {
      // Get onto the pad, wait for a turn, fly up and come down on the landing cell.
      const rise = nav.h(nc, nr) - nav.h(c, r);
      const air = (launchUp + Math.sqrt(Math.max(0, launchUp * launchUp - 2 * gravity * rise))) / gravity;
      return walkTime / 2 + toasterWait + air;
    }
    return walkTime;
  }

  /** Every move into every cell, with its time. Built once, and again when a door opens or shuts. */
  function buildInto() {
    into = Array.from({ length: width * height }, () => []);
    for (const [c, r, nc, nr, kind] of moveList ? moveList() : allMoves(nav, climbs)) {
      into[nr * width + nc].push([r * width + c, moveTime(c, r, nc, nr, kind)]);
    }
  }

  // A small binary heap of [seconds, key], quickest first.
  const heap = [];
  function push(item) {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= item[0]) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = item;
  }
  function pop() {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        const a = 2 * i + 1;
        const b = a + 1;
        let m = i;
        let mv = last[0];
        if (a < heap.length && heap[a][0] < mv) {
          m = a;
          mv = heap[a][0];
        }
        if (b < heap.length && heap[b][0] < mv) m = b;
        if (m === i) break;
        heap[i] = heap[m];
        i = m;
      }
      heap[i] = last;
    }
    return top;
  }

  /** Recompute if the player moved to another cell. */
  function update(x, z) {
    const [c, r] = cellOf(x, z);
    if (!inside(c, r)) return;
    const key = r * width + c;
    if (key === targetKey) return;
    targetKey = key;
    if (!into) buildInto();
    dist.fill(-1);
    heap.length = 0;
    const reach = (nk, d) => {
      if (dist[nk] !== -1 && dist[nk] <= d) return;
      dist[nk] = d;
      push([d, nk]);
    };
    // Seed from the player's cell even if it isn't walkable (e.g. standing on
    // a counter): enemies then path to the cells around it.
    reach(key, 0);
    if (!nav.isSurface(c, r)) {
      for (const [dc, dr] of ORTHO) if (open(c + dc, r + dr)) reach((r + dr) * width + c + dc, walkTime);
    }
    while (heap.length) {
      const [d, k] = pop();
      if (d > dist[k]) continue; // already reached quicker
      // Search backwards: every cell an enemy can move here from.
      for (const [from, t] of into[k]) reach(from, d + t);
    }
  }

  /**
   * The next move from (x, z) toward the player, or null if already in the
   * player's cell or no path is known (then head straight at the player):
   *   { kind: 'walk', dir }                  walk this way (unit [dx, dz])
   *   { kind: 'ladder', dir, cell, top }     climb the ladder in `cell` up to `top`
   *   { kind: 'toaster', dir, cell, land }   ride the pad in `cell`, landing on `land`
   * It picks the move that gets it to the player soonest. `dir` always
   * points at the next cell's center.
   */
  function next(x, z) {
    const [c, r] = cellOf(x, z);
    if (!inside(c, r)) return null;
    const here = dist[r * width + c];
    if (here <= 0) return null;
    let best = null;
    let bestTotal = Infinity;
    let kind = 'walk';
    const consider = (nc, nr, time, how = 'walk') => {
      if (!inside(nc, nr)) return;
      const d = dist[nr * width + nc];
      // It has to get closer, and be the quickest way from here (ties go to the earlier move).
      if (d < 0 || d >= here || d + time >= bestTotal - 1e-6) return;
      bestTotal = d + time;
      best = [nc, nr];
      kind = how;
    };
    // Only cells it can actually step to (not up a ledge), unless the next
    // cell is you standing on something it can't walk on (then crowd close).
    const hereOpen = nav.isSurface(c, r);
    for (const [dc, dr] of ORTHO) {
      const isPlayerCell = inside(c + dc, r + dr) && dist[(r + dr) * width + (c + dc)] === 0 && !nav.isSurface(c + dc, r + dr);
      if (!hereOpen || isPlayerCell || nav.canWalk(c, r, dc, dr)) consider(c + dc, r + dr, walkTime);
    }
    // Diagonals only across flat ground at one height (no ramps, no ledges),
    // so enemies don't cut corners.
    const hHere = nav.h(c, r);
    if (nav.flatWith(c, r, hHere)) {
      for (const [dc, dr] of DIAG) {
        if (!inside(c + dc, r + dr)) continue;
        const isPlayerCell = dist[(r + dr) * width + (c + dc)] === 0;
        if (nav.flatWith(c + dc, r, hHere) && nav.flatWith(c, r + dr, hHere) && (nav.flatWith(c + dc, r + dr, hHere) || isPlayerCell)) {
          consider(c + dc, r + dr, walkTime * Math.SQRT2);
        }
      }
    }
    // Climbing: only when it's quicker than walking.
    if (hereOpen && climbs.ladders) {
      const top = nav.ladderTop(c, r);
      if (top) consider(top[0], top[1], moveTime(c, r, top[0], top[1], 'ladder'), 'ladder');
    }
    if (hereOpen && climbs.toasters) {
      for (const [nc, nr] of nav.toasterLandings(c, r)) consider(nc, nr, moveTime(c, r, nc, nr, 'toaster'), 'toaster');
    }
    if (!best) return null;
    const [tx, , tz] = cellCenter(best[0], best[1]);
    const dx = tx - x;
    const dz = tz - z;
    const len = Math.hypot(dx, dz) || 1;
    const dir = [dx / len, dz / len];
    if (kind === 'ladder') return { kind, dir, cell: [c, r], top: best };
    if (kind === 'toaster') return { kind, dir, cell: [c, r], land: best };
    return { kind, dir };
  }

  /** Unit direction [dx, dz] toward the next cell on the way to the player, or null. */
  function direction(x, z) {
    return next(x, z)?.dir ?? null;
  }

  return {
    update,
    next,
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
    /** Seconds from (x, z) to the player, or -1 if unknown. */
    stepsAt(x, z) {
      const [c, r] = cellOf(x, z);
      return inside(c, r) ? dist[r * width + c] : -1;
    },
    /** Search again next update, with the doors as they are now. */
    reset() {
      targetKey = -1;
      into = null;
    },
  };
}

/** Every enemy move on the level as [col, row, toCol, toRow, kind]. */
function allMoves(nav, climbs) {
  const out = [];
  for (let r = 0; r < nav.height; r++) {
    for (let c = 0; c < nav.width; c++) {
      if (!nav.isSurface(c, r)) continue;
      for (const [nc, nr, kind] of nav.enemyMoveList(c, r, 'enemy', climbs)) out.push([c, r, nc, nr, kind]);
    }
  }
  return out;
}

/**
 * One flow field for each kind of enemy movement on the level: what it can
 * climb and how fast it walks (most levels need a few). `get(cfg)` gives the
 * field for an enemy type's config; fields are made the first time they're
 * asked for. `costs` holds the shared numbers moves are timed with:
 * { cellSize, climbSpeed, gravity, toasterHeight, toasterWait }.
 */
export function createFlowFields(nav, costs = {}) {
  const fields = new Map();
  const moves = new Map(); // the move list for each kind of climbing, shared by fields of any speed
  let last = null; // where the player was at the last update
  function get({ climbs = {}, speed = 3 } = {}) {
    const how = { ladders: !!climbs.ladders, toasters: !!climbs.toasters };
    const climbKey = `${how.ladders ? 'L' : ''}${how.toasters ? 'T' : ''}`;
    const key = `${climbKey}${speed}`;
    let f = fields.get(key);
    if (!f) {
      const moveList = () => {
        if (!moves.has(climbKey)) moves.set(climbKey, allMoves(nav, how));
        return moves.get(climbKey);
      };
      f = createFlowField(nav, { climbs: how, speed }, costs, moveList);
      fields.set(key, f);
      if (last) f.update(...last);
    }
    return f;
  }
  const ALL = { climbs: { ladders: true, toasters: true } };
  return {
    get,
    update(x, z) {
      last = [x, z];
      for (const f of fields.values()) f.update(x, z);
    },
    reset() {
      moves.clear();
      for (const f of fields.values()) f.reset();
    },
    /** Floor height at (x, z) (the same for every field). */
    floorAt: (x, z) => get(ALL).floorAt(x, z),
    /** Seconds from (x, z) to the player for an enemy with this config (default: climbs everything), or -1. */
    stepsAt: (x, z, cfg = ALL) => get(cfg).stepsAt(x, z),
    direction: (x, z, cfg = ALL) => get(cfg).direction(x, z),
  };
}
