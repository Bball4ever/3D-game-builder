/**
 * Marshmallow Mortar shells. Each one flies an exact curve, worked out when
 * it's fired, from the muzzle to a landing spot on a floor: `flightTime`
 * seconds, with the top of the arc `arcHeight` above the higher end (so the
 * gravity is picked to fit). It bursts on the first thing it touches on the way
 * (a wall, a shelf, an enemy), or at the landing spot.
 *
 * A ring lies on the landing spot of every shell in the air, and one more
 * shows where the next shell would land while you hold the Mortar.
 *
 * Callbacks:
 * - wallHit(a, dir, len): the first collider along a→a+dir*len, { t } or null;
 * - bodyHit(a, b, radius): the first enemy or boss along a→b, { point } or null;
 * - onBurst(point, stats): the blast.
 */
import { CONFIG } from '../config.js';
// The look is built at the normal size; an edited size (number editor) scales it.
const NORMAL_SIZE = CONFIG.guns.mortar.size;
export function createMortars(looks, { wallHit, bodyHit, onBurst }) {
  const live = []; // { stats, mesh, ring, start, target, vx, vz, vy, g, t, spin }
  const fading = []; // rings of landed shells, shrinking away
  let aimRing = null;

  /** The curve from `start` to `target` taking `time`, peaking `arc` above the higher end. */
  function curve(start, target, time, arc) {
    const top = Math.max(start[1], target[1]) + arc;
    const rootG = (Math.sqrt(2 * (top - start[1])) + Math.sqrt(2 * (top - target[1]))) / time;
    const g = rootG * rootG;
    return {
      g,
      vy: Math.sqrt(2 * g * (top - start[1])),
      vx: (target[0] - start[0]) / time,
      vz: (target[2] - start[2]) / time,
    };
  }

  const at = (s, t) => [s.start[0] + s.vx * t, s.start[1] + s.vy * t - 0.5 * s.g * t * t, s.start[2] + s.vz * t];

  function showRing(mesh, point, radius) {
    mesh.position.set(point[0], point[1] + 0.03, point[2]);
    mesh.scaling.setAll(radius * 2);
  }

  /** Fire one from `start` to land on `floor` (a spot on a floor). */
  function fire(start, floor, stats) {
    const target = [floor[0], floor[1] + stats.size / 2, floor[2]]; // its middle, resting on the floor
    const s = { stats, mesh: looks.shot_mortar.take(), ring: looks.ring_mortar.take(), start: [...start], target: [...target], t: 0, spin: 0, ...curve(start, target, stats.flightTime, stats.arcHeight) };
    s.mesh.position.set(...start);
    s.mesh.scaling.setAll(stats.size / NORMAL_SIZE);
    showRing(s.ring, floor, stats.splashRadius);
    live.push(s);
    return s;
  }

  function land(i, point) {
    const [s] = live.splice(i, 1);
    looks.shot_mortar.give(s.mesh);
    fading.push({ ring: s.ring, left: s.stats.ringTime, time: s.stats.ringTime, radius: s.stats.splashRadius });
    onBurst(point, s.stats);
  }

  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i];
      const from = at(s, s.t);
      s.t = Math.min(s.t + dt, s.stats.flightTime);
      const to = at(s, s.t);
      const d = to.map((v, k) => v - from[k]);
      const len = Math.hypot(...d);
      if (len > 1e-9) {
        const dir = d.map((v) => v / len);
        const wall = wallHit(from, dir, len);
        const body = bodyHit(from, wall ? from.map((v, k) => v + dir[k] * wall.t) : to, s.stats.size / 2);
        if (body) {
          land(i, body.point);
          continue;
        }
        if (wall && s.t < s.stats.flightTime) {
          // Something in the way: it bursts there, backed off into the open.
          land(i, from.map((v, k) => v + dir[k] * Math.max(0, wall.t - 0.1)));
          continue;
        }
      }
      if (s.t >= s.stats.flightTime) {
        land(i, [...s.target]);
        continue;
      }
      s.spin += s.stats.spinSpeed * dt;
      s.mesh.position.set(...to);
      s.mesh.rotation.set(s.spin, 0, s.spin * 0.6);
    }
    for (let i = fading.length - 1; i >= 0; i--) {
      const f = fading[i];
      f.left -= dt;
      if (f.left <= 0) {
        looks.ring_mortar.give(f.ring);
        fading.splice(i, 1);
      } else f.ring.scaling.setAll(f.radius * 2 * (f.left / f.time));
    }
  }

  /** The aiming ring: at `point` (with the blast's radius), or hidden for null. */
  function aim(point, radius) {
    if (!point) {
      if (aimRing) looks.ring_mortar.give(aimRing);
      aimRing = null;
      return;
    }
    aimRing ??= looks.ring_mortar.take();
    showRing(aimRing, point, radius);
  }

  function clear() {
    while (live.length) {
      const s = live.pop();
      looks.shot_mortar.give(s.mesh);
      looks.ring_mortar.give(s.ring);
    }
    while (fading.length) looks.ring_mortar.give(fading.pop().ring);
    aim(null);
  }

  return {
    live,
    fire,
    tick,
    aim,
    clear,
    get aimRing() {
      return aimRing;
    },
  };
}
