// Secret walls look exactly like the walls around them. Any of these opens one:
// walking into it, a Cherry Bomb popping close enough, its switch (if it has
// one), or shooting it twice: the first hit only shows a crack, and the second
// (at least shotGap seconds later) opens it. An opened wall sinks into the floor
// and stays open for the rest of the level (even after you die).
//
// The meshes and colliders come from buildLevel; this decides when they open.
import { CONFIG } from '../config.js';

const SE = CONFIG.secrets;

/** Distance from a point to an axis-aligned box { min, max }. */
function distToBox(p, box) {
  let d2 = 0;
  for (let k = 0; k < 3; k++) {
    const v = p[k] < box.min[k] ? box.min[k] - p[k] : p[k] > box.max[k] ? p[k] - box.max[k] : 0;
    d2 += v * v;
  }
  return Math.sqrt(d2);
}

export function createSecrets({ onOpen = () => {}, onCrack = () => {} } = {}) {
  let list = []; // { s (from buildLevel), open, push, crackedAt (time of the first hit, or null) }
  let time = 0;

  /** Use a new level's secrets. `opened`: the numbers already open (they start sunk). */
  function setLevel(built, opened = new Set()) {
    list = (built.secrets ?? []).map((s) => ({ s, open: opened.has(s.n), push: 0, crackedAt: null }));
    for (const x of list) x.s.setAmount(x.open ? 1 : 0);
    for (const x of list) x.s.setCracked(false);
    for (const x of list) x.s.switch?.setPressed(x.open);
  }

  function open(x, how) {
    if (x.open) return;
    x.open = true;
    x.s.switch?.setPressed(true);
    onOpen(x.s.n, how);
  }

  const can = (x, way) => !x.open && x.s.ways.includes(way);

  /** Walking into a wall and stepping on switches; and the sinking. */
  function tick(dt, player) {
    time += dt;
    const p = player.state.position;
    const h = player.half;
    const feet = p[1] - h[1];
    for (const x of list) {
      if (x.open) {
        if (x.s.amount < 1) x.s.setAmount(x.s.amount + dt / SE.sinkTime);
        continue;
      }
      if (can(x, 'walk')) {
        // Pressed up against it (the wall stops you flush against its box).
        const touching = x.s.cells.some(({ box }) => {
          const m = 0.08;
          return (
            p[0] + h[0] + m > box.min[0] && p[0] - h[0] - m < box.max[0] &&
            p[2] + h[2] + m > box.min[2] && p[2] - h[2] - m < box.max[2] &&
            feet < box.max[1] && feet > box.min[1] - 0.5
          );
        });
        x.push = touching ? x.push + dt : 0;
        if (x.push >= SE.walkPush) open(x, 'walk');
      }
      const sw = x.s.switch;
      if (sw && can(x, 'switch')) {
        const half = CONFIG.level.cellSize / 2 - 0.2;
        if (Math.abs(p[0] - sw.pos[0]) < half && Math.abs(p[2] - sw.pos[2]) < half && Math.abs(feet - sw.pos[1]) < 0.5) open(x, 'switch');
      }
    }
  }

  /**
   * A shot (or a rocket) hit a surface at `point`. On a secret wall, the first
   * hit shows its crack and a later one (shotGap seconds on) opens it.
   */
  function shotAt(point, normal = null) {
    // Nudged into the surface it hit, the point is inside a wall it hit (not the floor next to it).
    const inside = normal ? point.map((v, k) => v - normal[k] * 0.05) : point;
    const near = normal ? 0.01 : 0.1; // (a rocket's blast point has no normal)
    for (const x of list) {
      if (!can(x, 'shoot')) continue;
      if (x.s.cells.some(({ box }) => distToBox(inside, box) < near)) {
        if (x.crackedAt === null) {
          x.crackedAt = time;
          x.s.setCracked(true);
          onCrack(x.s.n, point);
        } else if (time - x.crackedAt >= SE.shotGap) open(x, 'shoot');
        return true;
      }
    }
    return false;
  }

  /** A Cherry Bomb popped at `point`: opens 'bomb' secrets with a wall within `radius`. */
  function blastAt(point, radius) {
    for (const x of list) {
      if (can(x, 'bomb') && x.s.cells.some(({ box }) => distToBox(point, box) <= radius)) open(x, 'bomb');
    }
  }

  return {
    setLevel,
    tick,
    shotAt,
    blastAt,
    /** Numbers of the secrets that are open. */
    opened: () => list.filter((x) => x.open).map((x) => x.s.n),
    count: () => list.length,
    /** For tests: open one by number. */
    open: (n) => {
      const x = list.find((y) => y.s.n === n);
      if (x) open(x, 'test');
    },
    get list() {
      return list.map((x) => ({ n: x.s.n, ways: x.s.ways, open: x.open, cracked: x.crackedAt !== null, amount: x.s.amount }));
    },
  };
}
