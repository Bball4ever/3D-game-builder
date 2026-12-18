import { CONFIG } from '../config.js';
import { raycastHit } from '../physics/collision.js';
import { randomSprinkle } from './effectLooks.js';

const FX = CONFIG.effects;

/** Which look a gun's shot uses. */
function shotLook(gunId) {
  if (gunId === 'shotgun') return `shot_${randomSprinkle()}`;
  return `shot_${gunId}`;
}

/**
 * Flying shots for the pistol, shotgun and Whisk Blaster. Each shot flies in a
 * straight line from your eye along the aim (so aiming is exact) but is drawn
 * starting at the gun's muzzle, sliding onto the aim line over the first
 * meters. Every step it is ray-tested against the level and enemies over the
 * distance it flies.
 *
 * Callbacks: onHitEnemy(shot, enemy, point), onHitSurface(shot, point, normal).
 */
export function createShots(looks, { onHitEnemy, onHitSurface }) {
  let colliders = [];
  const live = [];
  let droppedAtCap = 0; // shots removed early because of the cap (should stay 0)

  /** Fire one shot. `muzzle` is where it's drawn from at first. */
  function spawn(origin, dir, stats, muzzle) {
    if (live.length >= FX.maxShots) {
      free(0);
      droppedAtCap++;
    }
    const look = shotLook(stats.id);
    const mesh = looks[look].take();
    mesh.rotation.set(-Math.asin(dir[1]), Math.atan2(dir[0], dir[2]), 0);
    const shot = {
      look,
      mesh,
      stats,
      pos: [...origin],
      dir: [...dir],
      traveled: 0,
      offset: muzzle.map((m, i) => m - origin[i]),
    };
    live.push(shot);
    place(shot);
  }

  function place(s) {
    const k = Math.max(0, 1 - s.traveled / FX.muzzleBlend);
    s.mesh.position.set(s.pos[0] + s.offset[0] * k, s.pos[1] + s.offset[1] * k, s.pos[2] + s.offset[2] * k);
  }

  function free(i) {
    const [s] = live.splice(i, 1);
    looks[s.look].give(s.mesh);
  }

  /** Move every shot one step. `hitEnemy(origin, dir)` → { enemy, t } or null. */
  function tick(dt, hitEnemy) {
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i];
      const step = Math.min(s.stats.projectileSpeed * dt, s.stats.range - s.traveled);
      const wall = raycastHit(s.pos, s.dir, colliders);
      const enemy = hitEnemy(s.pos, s.dir);
      const wallT = wall?.t ?? Infinity;
      const enemyT = enemy?.t ?? Infinity;
      if (enemyT <= step && enemyT <= wallT) {
        const point = s.pos.map((p, k) => p + s.dir[k] * enemyT);
        s.traveled += enemyT;
        free(i);
        onHitEnemy(s, enemy.enemy, point);
        continue;
      }
      if (wallT <= step) {
        const point = s.pos.map((p, k) => p + s.dir[k] * wallT);
        s.traveled += wallT;
        free(i);
        onHitSurface(s, point, wall.normal);
        continue;
      }
      for (let k = 0; k < 3; k++) s.pos[k] += s.dir[k] * step;
      s.traveled += step;
      if (s.traveled >= s.stats.range - 1e-6) {
        free(i);
        continue;
      }
      place(s);
    }
  }

  function clear() {
    while (live.length) free(live.length - 1);
  }

  return {
    live,
    spawn,
    tick,
    clear,
    get droppedAtCap() {
      return droppedAtCap;
    },
    setColliders(c) {
      colliders = c;
    },
  };
}
