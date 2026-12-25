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
export function createFlowField(nav, { climbs = {}, speed = 3, wait = [4, 10] } = {}, costs = {}, moveList = null, shared = newClaims()) {
  const { width, height } = nav;
  const { cellSize = 2, climbSpeed = 1.5, gravity = 25, toasterHeight = 9, toasterWait = 0.6, waitSpacing = 2, edgeReach = 0.75, edgeStep = 0.6, sees = null } = costs;
  const dist = new Float64Array(width * height); // seconds to the player, or -1
  let targetKey = -1;
  let target = [0, 0, 0]; // the player's middle
  let version = 0; // goes up every time the field changes
  let into = null; // for each cell, [from, seconds] of the moves that end there
  const inside = (c, r) => c >= 0 && r >= 0 && c < width && r < height;
  const open = (c, r) => nav.isSurface(c, r);
  // Floating shelves: a "cell" here is a spot (see navigation.js): its row is
  // layer * rows + row. On a map without shelves that's just the cell.
  const rows = nav.rows ?? height;
  const layerCount = nav.layers ?? 0;
  /** A spot's center at floor height. */
  const center = (c, r) => cellCenter(c, r % rows);
  /** The spot [col, spot row] at (x, z) with your feet at `feet` ([-1, -1] off the map). */
  // (`exact`: just the cell under the point, for "is there floor here?")
  const spotOf = (x, feet, z, exact = false) => {
    const [c, row] = cellOf(x, z);
    if (c < 0 || row < 0 || c >= width || row >= rows) return [-1, -1];
    const r = nav.spotAt ? nav.spotAt(c, row, feet) : row;
    // Standing on the very edge of a floating shelf, with your middle already
    // past it: you're still on the shelf (not on the floor far below).
    if (!exact && nav.layers && nav.h(c, r) < feet - edgeStep) {
      for (const [dx, dz] of [[-edgeReach, 0], [edgeReach, 0], [0, -edgeReach], [0, edgeReach]]) {
        const [c2, row2] = cellOf(x + dx, z + dz);
        if ((c2 === c && row2 === row) || c2 < 0 || row2 < 0 || c2 >= width || row2 >= rows) continue;
        const r2 = nav.spotAt(c2, row2, feet);
        if (r2 >= rows && nav.isSurface(c2, r2) && Math.abs(nav.h(c2, r2) - feet) <= edgeStep) return [c2, r2];
      }
    }
    return [c, r];
  };
  const walkTime = cellSize / speed;
  // Step 25: snow slows a walk and belts speed it up or slow it down (an
  // enemy is pushed at most half its own speed). Floor cells only.
  const { snowCells = null, beltCells = null, snowSlow = 1, beltPush = 0 } = costs;
  const beltSpeed = Math.min(beltPush, 0.5 * speed);
  function groundWalkTime(c, r, nc, nr) {
    if (r >= rows || nr >= rows) return walkTime;
    if (!(speed > 0)) return walkTime; // a still enemy (speed 0): Infinity, never NaN (NaN would break the search)
    const len = Math.hypot(nc - c, nr - r) || 1;
    let t = 0;
    for (const [cc, rr] of [[c, r], [nc, nr]]) {
      // Half the move is in each cell (plain floor: walkTime, as before).
      const key = rr * width + cc;
      let v = speed * (snowCells?.has(key) ? snowSlow : 1);
      const b = beltCells?.get(key);
      if (b) v += (beltSpeed * ((nc - c) * b[0] + (nr - r) * b[1])) / len;
      t += walkTime / 2 * (speed / Math.max(0.25, v));
    }
    return t;
  }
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
    if (snowCells || beltCells) return groundWalkTime(c, r, nc, nr);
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

  /**
   * Fill `arr` with the seconds from every cell to the nearest seed
   * ([key, seconds] pairs), searching backwards over enemy moves; -1 where
   * no seed can be reached.
   */
  function search(arr, seeds) {
    if (!into) buildInto();
    arr.fill(-1);
    heap.length = 0;
    const reach = (nk, d) => {
      if (arr[nk] !== -1 && arr[nk] <= d) return;
      arr[nk] = d;
      push([d, nk]);
    };
    for (const [k, d] of seeds) reach(k, d);
    while (heap.length) {
      const [d, k] = pop();
      if (d > arr[k]) continue; // already reached quicker
      // Every cell an enemy can move here from.
      for (const [from, t] of into[k]) reach(from, d + t);
    }
  }

  /** Recompute if the player moved to another spot. `y` is the player's middle height. */
  function update(x, z, y = target[1]) {
    target = [x, y, z];
    const [c, r] = spotOf(x, y - 0.9, z);
    if (!inside(c, r)) return;
    const key = r * width + c;
    if (key === targetKey) return;
    targetKey = key;
    version++;
    spotsVersion = -1; // waiting spots are worked out again when needed
    // Seed from the player's cell even if it isn't walkable (e.g. standing on
    // a cereal box): enemies then path to the cells around it.
    const seeds = [[key, 0]];
    if (!nav.isSurface(c, r)) {
      for (const [dc, dr] of ORTHO) if (open(c + dc, r + dr)) seeds.push([(r + dr) * width + c + dc, walkTime]);
    }
    search(dist, seeds);
  }

  /**
   * The next move from (x, z) toward the player, or null if already in the
   * player's cell or no path is known:
   *   { kind: 'walk', dir, to }                  walk this way (unit [dx, dz]) to cell `to`
   *   { kind: 'ladder', dir, to, cell, top }     climb the ladder in `cell` up to `top`
   *   { kind: 'toaster', dir, to, cell, land }   ride the pad in `cell`, landing on `land`
   * It picks the move that gets it to the player soonest. `dir` always
   * points at the next cell's center.
   */
  function next(x, feet, z) {
    return stepOn(dist, x, feet, z, true);
  }

  /** The quickest next move from (x, z), feet at `feet`, down the times in `arr` (see next). */
  function stepOn(arr, x, feet, z, toPlayer) {
    const [c, r] = spotOf(x, feet, z);
    if (!inside(c, r)) return null;
    const here = arr[r * width + c];
    if (here <= 0) return null;
    let best = null;
    let bestTotal = Infinity;
    let kind = 'walk';
    const consider = (nc, nr, time, how = 'walk') => {
      if (!inside(nc, nr)) return;
      const d = arr[nr * width + nc];
      // It has to get closer, and be the quickest way from here (ties go to the earlier move).
      if (d < 0 || d >= here || d + time >= bestTotal - 1e-6) return;
      bestTotal = d + time;
      best = [nc, nr];
      kind = how;
    };
    // You standing on something it can't walk on at all (like a cereal box):
    // it may crowd up close. Never when you're on a raised floor it could
    // reach some other way: then it takes the real path.
    const playerOnBlock = (nc, nr) => toPlayer && inside(nc, nr) && arr[nr * width + nc] === 0 && !nav.isSurface(nc, nr);
    // Only cells it can actually step to (not up a ledge).
    const hereOpen = nav.isSurface(c, r);
    for (const [dc, dr] of ORTHO) {
      if (!hereOpen || playerOnBlock(c + dc, r + dr)) consider(c + dc, r + dr, walkTime);
      else {
        // Where walking that way gets it (on a shelf, or dropping off one).
        const to = nav.walkTarget ? nav.walkTarget(c, r, dc, dr) : nav.canWalk(c, r, dc, dr) ? r + dr : -1;
        if (to >= 0) consider(c + dc, to, walkTime);
      }
    }
    // Diagonals only across flat ground at one height (no ramps, no ledges),
    // so enemies don't cut corners.
    const hHere = nav.h(c, r);
    if (nav.flatWith(c, r, hHere)) {
      for (const [dc, dr] of DIAG) {
        if (!inside(c + dc, r + dr)) continue;
        if (nav.flatWith(c + dc, r, hHere) && nav.flatWith(c, r + dr, hHere) && (nav.flatWith(c + dc, r + dr, hHere) || playerOnBlock(c + dc, r + dr))) {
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
    const [tx, , tz] = center(best[0], best[1]);
    const dx = tx - x;
    const dz = tz - z;
    const len = Math.hypot(dx, dz) || 1;
    const dir = [dx / len, dz / len];
    if (kind === 'ladder') return { kind, dir, to: best, cell: [c, r], top: best };
    if (kind === 'toaster') return { kind, dir, to: best, cell: [c, r], land: best };
    return { kind, dir, to: best };
  }

  // --- Waiting spots: when there's no way to you at all, enemies wait spread
  // out nearby where they can see you, instead of piling up against a wall.
  const waitDist = new Float64Array(width * height); // seconds to the nearest free spot, or -1
  let spots = new Set(); // cells (keys) that make good waiting spots
  let spotsVersion = -1;
  let seenChanges = -1; // claims.changes when the free spots were last searched
  const { claims } = shared; // spot key -> the enemy waiting there (shared by every kind of enemy)
  const claimed = () => {
    shared.changes++;
  };

  /** Cells `wait[0]`..`wait[1]` m from you sideways, with no path to you, that can see you. */
  function findSpots() {
    spots = new Set();
    const [px, py, pz] = target;
    const R = Math.ceil(wait[1] / cellSize);
    const [pc, pr] = cellOf(px, pz);
    for (let mr = pr - R; mr <= pr + R; mr++) {
      for (let c = pc - R; c <= pc + R; c++) {
       if (mr < 0 || mr >= rows) continue;
       for (let k = 0; k <= layerCount; k++) {
        const r = k * rows + mr;
        if (!inside(c, r) || !open(c, r) || dist[r * width + c] !== -1) continue;
        const [cx, , cz] = center(c, r);
        const side = Math.hypot(cx - px, cz - pz);
        if (side < wait[0] || side > wait[1]) continue;
        const floor = nav.h(c, r);
        if (floor > py) continue; // not above you
        if (sees && !sees([cx, floor + 1, cz], target)) continue;
        spots.add(r * width + c);
       }
      }
    }
    spotsVersion = version;
    seenChanges = -1;
  }

  /** Is spot `k` too close to one another enemy is already waiting at? */
  function crowded(k, who) {
    const kc = k % width;
    const kr = ((k - kc) / width) % rows;
    for (const [ck, owner] of claims) {
      if (owner === who) continue;
      const cc = ck % width;
      if (Math.hypot(cc - kc, (((ck - cc) / width) % rows) - kr) * cellSize < waitSpacing) return true;
    }
    return false;
  }

  /** Let go of the spot `who` was waiting at, if any. */
  function release(who) {
    for (const [k, owner] of claims) {
      if (owner === who) {
        claims.delete(k);
        claimed();
      }
    }
  }

  /**
   * Where enemy `who` at (x, z) should go when it has no way to you:
   *   { kind: 'stay' }                 it's at its waiting spot
   *   a move like next() returns       head for the nearest free spot
   *   null                             there's no spot it can get to
   */
  function waitMove(x, feet, z, who) {
    if (targetKey < 0) return null;
    if (spotsVersion !== version) findSpots();
    const [c, r] = spotOf(x, feet, z);
    if (!inside(c, r)) return null;
    const k = r * width + c;
    /** Stand in the middle of spot (cc, cr): walk there, or stay once close. */
    const settle = (cc, cr) => {
      const [tx, , tz] = center(cc, cr);
      const len = Math.hypot(tx - x, tz - z);
      if (len < 0.2) return { kind: 'stay' };
      return { kind: 'walk', dir: [(tx - x) / len, (tz - z) / len], to: [cc, cr] };
    };
    for (const [ck, owner] of claims) {
      if (owner !== who) continue;
      // Its spot: stand in the middle. Nudged off it: step back if it's right
      // there, else find another.
      const cc = ck % width;
      const cr = (ck - cc) / width;
      if (Math.abs(cc - c) <= 1 && Math.abs(cr - r) <= 1) return settle(cc, cr);
      release(who);
    }
    if (spots.has(k) && !claims.has(k) && !crowded(k, who)) {
      claims.set(k, who);
      claimed();
      return settle(c, r);
    }
    if (seenChanges !== shared.changes) {
      // The spots no one is waiting at (or too close to).
      const seeds = [];
      for (const sk of spots) if (!claims.has(sk) && !crowded(sk, null)) seeds.push([sk, 0]);
      search(waitDist, seeds);
      seenChanges = shared.changes;
    }
    // Head for the nearest free spot (null if there's none it can get to).
    return stepOn(waitDist, x, feet, z, false);
  }

  /** Unit direction [dx, dz] toward the next cell on the way to the player, or null. */
  function direction(x, feet, z) {
    return next(x, feet, z)?.dir ?? null;
  }

  return {
    update,
    next,
    direction,
    waitMove,
    release,
    /** Goes up every time the way to the player changes. */
    get version() {
      return version;
    },
    /** The key of the spot at (x, z) with feet at `feet`. */
    keyAt(x, feet, z) {
      const [c, r] = spotOf(x, feet, z);
      return inside(c, r) ? r * width + c : -1;
    },
    /** A spot's center [x, 0, z]. */
    centerOf: center,
    /** A spot's floor height. */
    heightOf: (c, r) => nav.h(c, r),
    /** The cells enemies are waiting at, and the good waiting spots (for tests). */
    waiting: () => ({ spots: [...spots], claimed: [...claims.keys()] }),
    /** Floor height of the walkable spot at (x, z) under feet at `feet`, or Infinity if it isn't one. */
    floorAt(x, feet, z) {
      const [c, r] = spotOf(x, feet, z, true);
      if (!inside(c, r) || !nav.isSurface(c, r)) return Infinity;
      const l = nav.link(c, r);
      if (!l || l.kind === 'ladder') return nav.h(c, r);
      // Ramps and stairs: the height of the slope right here.
      const [cx, , cz] = center(c, r);
      const t = Math.min(1, Math.max(0, ((x - cx) * l.dc - (z - cz) * l.dr) / 2 + 0.5));
      return l.base + (l.top - l.base) * t;
    },
    /** Seconds from (x, z), feet at `feet`, to the player, or -1 if unknown. */
    stepsAt(x, feet, z) {
      const [c, r] = spotOf(x, feet, z);
      return inside(c, r) ? dist[r * width + c] : -1;
    },
    /** Search again next update, with the doors as they are now. */
    reset() {
      targetKey = -1;
      into = null;
      version++;
      spotsVersion = -1;
    },
  };
}

/** Which waiting spots are taken: shared by all the flow fields of a level. */
function newClaims() {
  return { claims: new Map(), changes: 0 };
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
 * { cellSize, climbSpeed, gravity, toasterHeight, toasterWait }, plus the
 * waiting rules for when there's no way to you: { waitDistance [min, max] m,
 * waitSpacing m, sees(from, to) → is there a clear line? }.
 */
export function createFlowFields(nav, costs = {}) {
  const fields = new Map();
  const moves = new Map(); // the move list for each kind of climbing, shared by fields of any speed
  const shared = newClaims(); // waiting spots taken, by any kind of enemy
  let last = null; // where the player was at the last update
  let lastCell = -1;
  function get({ climbs = {}, speed = 3, minDistance, maxDistance } = {}) {
    const how = { ladders: !!climbs.ladders, toasters: !!climbs.toasters };
    const climbKey = `${how.ladders ? 'L' : ''}${how.toasters ? 'T' : ''}`;
    // Where it waits when there's no way to you: Crumb Spitters at their
    // shooting distance, everyone else at the shared waiting distance.
    const wait = minDistance ? [minDistance, maxDistance] : costs.waitDistance ?? [4, 10];
    const key = `${climbKey}${speed}w${wait}`;
    let f = fields.get(key);
    if (!f) {
      const moveList = () => {
        if (!moves.has(climbKey)) moves.set(climbKey, allMoves(nav, how));
        return moves.get(climbKey);
      };
      f = createFlowField(nav, { climbs: how, speed, wait }, costs, moveList, shared);
      fields.set(key, f);
      if (last) f.update(...last);
    }
    return f;
  }
  const ALL = { climbs: { ladders: true, toasters: true } };
  return {
    get,
    update(x, z, y) {
      last = [x, z, y];
      // You moved to another spot: everyone picks waiting spots afresh.
      const [c, row] = cellOf(x, z);
      const r = c >= 0 && row >= 0 && c < nav.width && row < (nav.rows ?? nav.height) && nav.spotAt ? nav.spotAt(c, row, y - 0.9) : row;
      if (r * nav.width + c !== lastCell) {
        lastCell = r * nav.width + c;
        shared.claims.clear();
        shared.changes++;
      }
      for (const f of fields.values()) f.update(x, z, y);
    },
    /** An enemy is gone: free its waiting spot. */
    release(who) {
      for (const f of fields.values()) f.release(who);
    },
    reset() {
      moves.clear();
      shared.claims.clear();
      shared.changes++;
      for (const f of fields.values()) f.reset();
    },
    /** Floor height at (x, z) under feet at `feet` (the same for every field). */
    floorAt: (x, feet, z) => get(ALL).floorAt(x, feet, z),
    /** The underside of the lowest floating shelf over (x, z) above `feet` (Infinity if none). */
    ceilingAt(x, feet, z) {
      const [c, row] = cellOf(x, z);
      if (!nav.ceilingAt || c < 0 || row < 0 || c >= nav.width || row >= (nav.rows ?? nav.height)) return Infinity;
      return nav.ceilingAt(c, row, feet);
    },
    centerOf: (c, r) => get(ALL).centerOf(c, r),
    heightOf: (c, r) => nav.h(c, r),
    /** Seconds from (x, z), feet at `feet`, to the player for an enemy with this config (default: climbs everything), or -1. */
    stepsAt: (x, feet, z, cfg = ALL) => get(cfg).stepsAt(x, feet, z),
    direction: (x, feet, z, cfg = ALL) => get(cfg).direction(x, feet, z),
  };
}
