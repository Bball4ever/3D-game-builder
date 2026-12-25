/**
 * Croissant Boomerang throws. A croissant flies straight out up to
 * `stats.outRange`, then curves back to you and is caught within
 * `catchRadius`. It passes through enemies (each one is hit at most once going
 * out and once coming back). A wall or closed door turns it back early on the
 * way out; on the way back it breaks against the wall and pops back into your
 * hand, like one that's still out after `maxFlight` seconds. It can never be lost.
 *
 * Callbacks:
 * - segmentHits(a, b, radius): targets along the segment a→b, as [{ ref, point }];
 * - wallHit(a, dir, len): the first wall along a→a+dir*len, { t, normal } or null;
 * - home(): where it flies back to (around your chest);
 * - onHit(c, ref, point): it passed through a target;
 * - onWall(c, point, normal): it hit a wall (splat, secret walls);
 * - onBack(c, popped): it's back in your hand (`popped`: it broke or timed out on the way).
 */
import { CONFIG } from '../config.js';
// The look is built at the normal size; an edited size (number editor) scales it.
const NORMAL_SIZE = CONFIG.guns.croissant.size;
export function createCroissants(looks, { segmentHits, wallHit, home, onHit, onWall, onBack }) {
  const pool = looks.shot_croissant;
  const live = []; // { stats, mesh, pos, dir, phase, traveled, age, spin, hitOut, hitBack }

  function place(c) {
    c.mesh.position.set(...c.pos);
    c.mesh.rotation.set(0, c.spin, 0);
  }

  /** Throw one from `origin` along `dir`. */
  function throwOne(origin, dir, stats) {
    const c = {
      stats,
      mesh: pool.take(),
      pos: [...origin],
      dir: [...dir],
      phase: 'out',
      traveled: 0,
      age: 0,
      spin: 0,
      hitOut: new Set(),
      hitBack: new Set(),
    };
    c.mesh.scaling.setAll(stats.size / NORMAL_SIZE);
    live.push(c);
    place(c);
    return c;
  }

  function end(i, popped) {
    const [c] = live.splice(i, 1);
    pool.give(c.mesh);
    onBack(c, popped);
  }

  /** Move it from c.pos by `len` along c.dir, hitting what's in the way. Returns the wall hit, if any. */
  function fly(c, len) {
    const wall = wallHit(c.pos, c.dir, len);
    const go = wall ? Math.max(0, wall.t - 0.05) : len;
    const to = c.pos.map((p, k) => p + c.dir[k] * go);
    const seen = c.phase === 'out' ? c.hitOut : c.hitBack;
    for (const h of segmentHits(c.pos, to, c.stats.size / 2)) {
      if (seen.has(h.ref)) continue;
      seen.add(h.ref);
      onHit(c, h.ref, h.point);
    }
    c.pos = to;
    c.traveled += go;
    return wall;
  }

  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const c = live[i];
      c.age += dt;
      c.spin += c.stats.spinSpeed * dt;
      if (c.age >= c.stats.maxFlight) {
        end(i, true);
        continue;
      }
      const step = c.stats.flySpeed * dt;
      if (c.phase === 'out') {
        const len = Math.min(step, c.stats.outRange - c.traveled);
        const wall = fly(c, len);
        if (wall) {
          onWall(c, c.pos.map((p, k) => p + c.dir[k] * 0.05), wall.normal);
          // Bounce off it straight back toward you (so it doesn't dig into the floor).
          c.phase = 'back';
          const h = home();
          const d = h.map((v, k) => v - c.pos[k]);
          const l = Math.hypot(...d) || 1;
          c.dir = d.map((v) => v / l);
        } else if (c.traveled >= c.stats.outRange - 1e-6) c.phase = 'back';
      } else {
        // Curve round toward you, straight in once close.
        const h = home();
        const d = h.map((v, k) => v - c.pos[k]);
        const dist = Math.hypot(...d);
        if (dist <= c.stats.catchRadius) {
          end(i, false);
          continue;
        }
        const want = d.map((v) => v / dist);
        const turn = dist < 3 ? 1 : Math.min(1, 10 * dt);
        const nd = c.dir.map((v, k) => v + (want[k] - v) * turn);
        const nl = Math.hypot(...nd) || 1;
        c.dir = nd.map((v) => v / nl);
        const wall = fly(c, Math.min(step, dist));
        if (wall) {
          onWall(c, c.pos.map((p, k) => p + c.dir[k] * 0.05), wall.normal);
          end(i, true);
          continue;
        }
        if (Math.hypot(...h.map((v, k) => v - c.pos[k])) <= c.stats.catchRadius) {
          end(i, false);
          continue;
        }
      }
      place(c);
    }
  }

  /** Drop every croissant in the air without giving it back (respawn and level changes re-equip you). */
  function clear() {
    while (live.length) pool.give(live.pop().mesh);
  }

  return { throwOne, tick, clear, live };
}
