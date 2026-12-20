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
 * Cookie Cutter discs (`stats.bounces`) bounce off surfaces instead of ending,
 * and break after `stats.lifetime`. Shots only ever test the level and targets
 * (enemies, the boss, cookers), never you, so your own discs can't hit you.
 *
 * Callbacks: onHitEnemy(shot, enemy, point), onHitSurface(shot, point, normal),
 * onBounce(shot, point, normal), onExpire(shot) (ran out of range or time).
 */
export function createShots(looks, { onHitEnemy, onHitSurface, onBounce = () => {}, onExpire = () => {} }) {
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
    const shot = {
      look,
      mesh,
      stats,
      pos: [...origin],
      dir: [...dir],
      traveled: 0,
      age: 0,
      spin: 0,
      bouncesLeft: stats.bounces ?? 0,
      offset: muzzle.map((m, i) => m - origin[i]),
    };
    live.push(shot);
    place(shot);
  }

  function place(s) {
    const k = Math.max(0, 1 - s.traveled / FX.muzzleBlend);
    s.mesh.position.set(s.pos[0] + s.offset[0] * k, s.pos[1] + s.offset[1] * k, s.pos[2] + s.offset[2] * k);
    s.mesh.rotation.set(-Math.asin(Math.max(-1, Math.min(1, s.dir[1]))), Math.atan2(s.dir[0], s.dir[2]), s.spin);
  }

  function free(i) {
    const [s] = live.splice(i, 1);
    looks[s.look].give(s.mesh);
  }

  /** Move every shot one step. `hitEnemy(origin, dir)` → { enemy, t } or null. */
  function tick(dt, hitEnemy) {
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i];
      s.age += dt;
      s.spin += (s.stats.spinSpeed ?? 0) * dt;
      if (s.stats.lifetime && s.age >= s.stats.lifetime) {
        free(i);
        onExpire(s);
        continue;
      }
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
        if (s.bouncesLeft > 0) {
          // Bounce: mirror the direction off the surface and keep flying.
          s.bouncesLeft--;
          const n = wall.normal;
          const dot = s.dir[0] * n[0] + s.dir[1] * n[1] + s.dir[2] * n[2];
          for (let k = 0; k < 3; k++) {
            s.dir[k] -= 2 * dot * n[k];
            s.pos[k] = point[k] + n[k] * 0.05;
          }
          s.offset = [0, 0, 0];
          place(s);
          onBounce(s, point, n);
          continue;
        }
        free(i);
        onHitSurface(s, point, wall.normal);
        continue;
      }
      for (let k = 0; k < 3; k++) s.pos[k] += s.dir[k] * step;
      s.traveled += step;
      if (s.traveled >= s.stats.range - 1e-6) {
        free(i);
        onExpire(s);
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
