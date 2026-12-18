import { CONFIG } from '../config.js';

const FX = CONFIG.effects;
const GRAVITY = 14;

/**
 * Short-lived burst bits (sprinkles, flour puffs, crumbs) that fly out, fall
 * and shrink away. Instances from `looks`; at most FX.maxParticles at once.
 */
export function createParticles(looks) {
  const live = [];

  function spawn(look, pos, vel, { size = 1, life = FX.particleLife, gravity = GRAVITY, spin = 8 } = {}) {
    if (live.length >= FX.maxParticles) free(0); // reuse the oldest
    const mesh = looks[look].take();
    mesh.position.set(...pos);
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    mesh.scaling.setAll(size);
    live.push({ look, mesh, pos: [...pos], vel: [...vel], size, life, age: 0, gravity, spin });
  }

  /** Throw `count` bits of `look` (or a function returning a look) out from `pos`. */
  function burst(look, pos, count, { speed = 5, up = 3, ...opts } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const vel = [Math.sin(a) * s, up * (0.5 + Math.random()), Math.cos(a) * s];
      spawn(typeof look === 'function' ? look() : look, pos, vel, opts);
    }
  }

  function free(i) {
    const [p] = live.splice(i, 1);
    looks[p.look].give(p.mesh);
  }

  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      p.age += dt;
      if (p.age >= p.life) {
        free(i);
        continue;
      }
      p.vel[1] -= p.gravity * dt;
      for (let k = 0; k < 3; k++) p.pos[k] += p.vel[k] * dt;
      if (p.pos[1] < 0.05) {
        p.pos[1] = 0.05;
        p.vel[0] *= 0.6;
        p.vel[2] *= 0.6;
        p.vel[1] = 0;
      }
      p.mesh.position.set(...p.pos);
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.scaling.setAll(p.size * (1 - (p.age / p.life) ** 2)); // shrink away
    }
  }

  function clear() {
    while (live.length) free(live.length - 1);
  }

  return { live, spawn, burst, tick, clear };
}
