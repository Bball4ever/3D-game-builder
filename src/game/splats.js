import { CONFIG } from '../config.js';
import { faceRotation } from './instancePool.js';

const FX = CONFIG.effects;
const LIFT = 0.015; // gap off the surface so splats don't flicker into it

/**
 * Marks left by shots and kills: lying on floors and walls, or stuck to an
 * enemy (they follow it and vanish when it dies). They shrink away after
 * FX.splatLife; at most FX.maxSplats at once (the oldest goes first).
 */
export function createSplats(looks, enemies) {
  const live = [];

  function add(look, pos, { rotation = [0, Math.random() * Math.PI * 2, 0], scale = [1, 1, 1], enemy = null, offset = null, life = FX.splatLife } = {}) {
    if (live.length >= FX.maxSplats) free(0);
    const mesh = looks[look].take();
    mesh.position.set(...pos);
    mesh.rotation.set(...rotation);
    mesh.scaling.set(...scale);
    live.push({ look, mesh, scale, age: 0, life, enemy, offset, yaw0: enemy?.yaw ?? 0 });
  }

  /** A splat on a surface at `point` facing `normal`. */
  function onSurface(look, point, normal, size = 1) {
    const pos = point.map((v, i) => v + normal[i] * LIFT);
    const stretch = 0.75 + Math.random() * 0.5; // a little uneven
    add(look, pos, { rotation: faceRotation(normal, Math.random() * Math.PI * 2), scale: [size * stretch, 1, size / stretch] });
  }

  /** A splat lying on the floor at height `y` (feet level). */
  function onFloor(look, [x, y, z], size = 1) {
    onSurface(look, [x, y, z], [0, 1, 0], size);
  }

  /** A dollop stuck to an enemy where it was hit; follows the enemy. `life`: seconds before it fades. */
  function onEnemy(look, enemy, point, life = FX.splatLife) {
    const offset = point.map((v, i) => v - enemy.pos[i]);
    add(look, point, { enemy, offset, life });
  }

  function free(i) {
    const [s] = live.splice(i, 1);
    looks[s.look].give(s.mesh);
  }

  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i];
      const fadeStart = s.life;
      s.age += dt;
      if (s.enemy) {
        if (!enemies.list.includes(s.enemy)) {
          free(i);
          continue;
        }
        // Turn the offset with the enemy so the dollop stays on the same side.
        const a = s.enemy.yaw - s.yaw0;
        const [ox, oy, oz] = s.offset;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        s.mesh.position.set(s.enemy.pos[0] + ox * c + oz * sn, s.enemy.pos[1] + oy, s.enemy.pos[2] - ox * sn + oz * c);
      }
      if (s.age >= fadeStart + FX.splatFade) {
        free(i);
        continue;
      }
      if (s.age > fadeStart) {
        const k = 1 - (s.age - fadeStart) / FX.splatFade;
        s.mesh.scaling.set(s.scale[0] * k, s.scale[1] * k, s.scale[2] * k);
      }
    }
  }

  function clear() {
    while (live.length) free(live.length - 1);
  }

  return { live, add, onSurface, onFloor, onEnemy, tick, clear };
}
