import { CONFIG } from '../config.js';
// The look is built at the normal size; an edited size (number editor) scales it.
const NORMAL_SIZE = CONFIG.guns.gumdrop.size;
import { GUM_COLORS } from './effectLooks.js';

/**
 * Gumdrop Mine Layer mines. A gumdrop is lobbed in a low arc and sticks to the
 * first thing it touches:
 * - a floor, wall or counter: it sits there, kept a little out from the surface;
 * - a door or secret wall (they move): it doesn't stick and drops to the floor;
 * - an enemy or the boss: it rides along and pops `armTime + blinkTime` after
 *   sticking (if that enemy dies first, it drops and becomes a normal mine).
 * `armTime` after sticking it's armed (it glows). An armed one blinks for
 * `blinkTime` once a target comes within `triggerRadius` with a clear line,
 * then pops. One going off fizzles the others within `clearRadius`, so blasts
 * never stack. At most `maxOut` are out (one more fizzles the oldest), each
 * fizzles after `lifetime` seconds, and they aren't solid.
 *
 * Callbacks:
 * - wallHit(a, dir, len): the first collider along a→a+dir*len, { t, normal, box } or null;
 * - bodyHit(a, b, radius): the first enemy or boss along a→b, { ref, point } or null;
 * - alive(ref): is that enemy or boss still alive?
 * - triggered(point, radius): is a target within `radius` with a clear line?
 * - onPop(point, stats): the blast.
 */
export function createGumdrops(looks, { wallHit, bodyHit, alive, triggered, onPop }) {
  const live = []; // { stats, color, mesh, lit, pos, vel, phase, ref, offset, stuckAge, age, check, blink }
  let nextColor = 0;

  function setLook(g, lit) {
    if (g.mesh && g.lit === lit) return;
    if (g.mesh) looks[`shot_${g.color}${g.lit ? 'Lit' : ''}`].give(g.mesh);
    g.lit = lit;
    g.mesh = looks[`shot_${g.color}${lit ? 'Lit' : ''}`].take();
    g.mesh.scaling.setAll(g.stats.size / NORMAL_SIZE);
    place(g);
  }

  function place(g) {
    g.mesh.position.set(...g.pos);
  }

  function remove(g) {
    const i = live.indexOf(g);
    if (i >= 0) live.splice(i, 1);
    looks[`shot_${g.color}${g.lit ? 'Lit' : ''}`].give(g.mesh);
  }

  /** Lob one from `origin` along `dir` (the extra lift is added here). */
  function throwOne(origin, dir, stats) {
    // One too many: the oldest fizzles first.
    while (live.length >= stats.maxOut) remove(live[0]);
    const up = [dir[0], dir[1] + stats.lift, dir[2]];
    const len = Math.hypot(...up);
    const g = {
      stats,
      color: GUM_COLORS[nextColor++ % GUM_COLORS.length],
      mesh: null,
      lit: false,
      pos: [...origin],
      vel: up.map((v) => (v / len) * stats.throwSpeed),
      phase: 'fly',
      ref: null,
      offset: null,
      stuckAge: 0,
      age: 0,
      check: 0,
      blink: -1,
    };
    live.push(g);
    setLook(g, false);
    return g;
  }

  /** Fly one step: stick to whatever it touches. */
  function fly(g, dt) {
    const S = g.stats;
    g.vel[1] -= S.gravity * dt;
    const step = g.vel.map((v) => v * dt);
    const len = Math.hypot(...step);
    if (len < 1e-9) return;
    const dir = step.map((v) => v / len);
    const wall = wallHit(g.pos, dir, len + S.size / 2);
    const reach = wall ? Math.max(0, wall.t - S.size / 2) : len;
    const to = g.pos.map((p, k) => p + dir[k] * reach);
    const body = bodyHit(g.pos, to, S.size / 2);
    if (body) {
      g.phase = 'stuck';
      g.ref = body.ref;
      g.pos = [...body.point];
      g.offset = body.point.map((v, k) => v - body.ref.pos[k]);
      g.stuckAge = 0;
      place(g);
      return;
    }
    if (wall) {
      if (wall.box?.moves) {
        // A door or secret wall: no sticking. It slides off and falls.
        g.pos = g.pos.map((p, k) => p + dir[k] * Math.max(0, wall.t - S.size / 2 - 0.02));
        g.vel = [0, Math.min(0, g.vel[1]), 0];
        place(g);
        return;
      }
      g.phase = 'stuck';
      // Kept a little out from the surface, so its blast starts in the open.
      const n = wall.normal ?? dir.map((v) => -v);
      g.pos = g.pos.map((p, k) => p + dir[k] * wall.t + n[k] * 0.15);
      g.stuckAge = 0;
      place(g);
      return;
    }
    g.pos = to;
    place(g);
  }

  /** Pop it: the others close by fizzle (no stacking), then the blast. */
  function pop(g) {
    remove(g);
    const R = g.stats.clearRadius;
    for (let i = live.length - 1; i >= 0; i--) {
      const o = live[i];
      if (Math.hypot(o.pos[0] - g.pos[0], o.pos[1] - g.pos[1], o.pos[2] - g.pos[2]) <= R) remove(o);
    }
    onPop([...g.pos], g.stats);
  }

  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const g = live[i];
      if (!live.includes(g)) continue; // fizzled by another one's pop this step
      const S = g.stats;
      g.age += dt;
      if (g.age >= S.lifetime) {
        remove(g);
        continue;
      }
      if (g.phase === 'fly') {
        fly(g, dt);
        continue;
      }
      if (g.ref && !alive(g.ref)) {
        // Its enemy died: it drops to the floor and becomes a normal mine.
        g.ref = null;
        g.phase = 'fly';
        g.vel = [0, 0, 0];
        g.blink = -1;
        setLook(g, false);
        continue;
      }
      if (g.ref) {
        g.pos = g.ref.pos.map((v, k) => v + g.offset[k]);
        place(g);
      }
      g.stuckAge += dt;
      if (g.stuckAge >= S.armTime) setLook(g, true);
      if (g.blink < 0 && g.stuckAge >= S.armTime) {
        if (g.ref) g.blink = S.blinkTime - (g.stuckAge - S.armTime);
        else {
          g.check -= dt;
          if (g.check <= 0) {
            g.check = S.checkEvery;
            if (triggered(g.pos, S.triggerRadius)) g.blink = S.blinkTime;
          }
        }
      }
      if (g.blink >= 0) {
        g.blink -= dt;
        if (g.blink <= 1e-9) {
          pop(g);
          continue;
        }
        g.mesh.setEnabled(Math.floor(g.blink / 0.05) % 2 === 0); // blinking
      } else if (g.lit) {
        g.mesh.scaling.setAll(1 + 0.12 * Math.sin(g.age * 8)); // armed: a slow glow pulse
      }
    }
  }

  function clear() {
    while (live.length) remove(live[live.length - 1]);
  }

  return { live, throwOne, tick, clear };
}
