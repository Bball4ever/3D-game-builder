import { CONFIG } from '../config.js';

const ZC = CONFIG.guns.zapper;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Where a Toaster Zapper's zap jumps after its first hit: from `start`, the
 * nearest target within `stats.jumpRange` that isn't in `used` and has a clear
 * line (`sees(from, to)`), then the nearest from there, `stats.jumps` times.
 * `targets` are { ref, pos }. The nearest are tried first, and the search stops
 * at the first one with a clear line, so it only raycasts as much as it needs.
 * Adds the targets it picks to `used`; returns them in order.
 */
export function zapJumps(start, targets, used, stats, sees) {
  const hops = [];
  let from = start;
  for (let j = 0; j < stats.jumps; j++) {
    const near = [];
    for (const t of targets) {
      if (used.has(t.ref)) continue;
      const d = dist(from, t.pos);
      if (d <= stats.jumpRange) near.push({ t, d });
    }
    near.sort((a, b) => a.d - b.d);
    const pick = near.find((c) => sees(from, c.t.pos));
    if (!pick) break;
    used.add(pick.t.ref);
    hops.push(pick.t);
    from = pick.t.pos;
  }
  return hops;
}

/**
 * The crackle lines a zap leaves between the enemies it jumps through: pooled
 * pieces that flash for `lineTime`, at most `maxLines` at once (the oldest goes).
 */
export function createZapLines(looks) {
  const pool = looks.line_zap;
  const live = []; // { mesh, left }

  function line(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...d);
    if (len < 0.05) return;
    if (live.length >= ZC.maxLines) pool.give(live.shift().mesh);
    const mesh = pool.take();
    mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    mesh.rotation.set(-Math.asin(d[1] / len), Math.atan2(d[0], d[2]), Math.random() * Math.PI);
    mesh.scaling.set(1, 1, len);
    live.push({ mesh, left: ZC.lineTime });
  }

  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const z = live[i];
      z.left -= dt;
      // A quick flicker while it lasts.
      z.mesh.scaling.x = z.mesh.scaling.y = 0.6 + Math.random() * 0.8;
      if (z.left <= 0) {
        pool.give(z.mesh);
        live.splice(i, 1);
      }
    }
  }

  function clear() {
    while (live.length) pool.give(live.pop().mesh);
  }

  return { line, tick, clear, live };
}
