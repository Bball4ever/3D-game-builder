import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';
import { overlapsAny } from '../physics/collision.js';

const C = CONFIG.crumb;

/**
 * Crumb Spitter crumbs (and a Popcorn Kernel's hot kernels): slow, visible,
 * fly straight. Meshes are pooled so spitting doesn't create new objects, and
 * at most `maxLive` fly at once (the oldest goes first).
 */
export function createCrumbs(scene) {
  let colliders = [];
  const mat = new StandardMaterial('crumbMat', scene);
  mat.diffuseColor = new Color3(0.55, 0.32, 0.12);
  mat.emissiveColor = new Color3(0.35, 0.18, 0.05); // stays visible in shade
  const kernelMat = new StandardMaterial('kernelMat', scene);
  kernelMat.diffuseColor = new Color3(1, 0.95, 0.75);
  kernelMat.emissiveColor = new Color3(0.8, 0.55, 0.15); // hot
  const pool = [];
  const live = [];
  const half = [C.radius, C.radius, C.radius];

  /** Fire one. Options for hot kernels: { damage, speed, lifetime, kernel: true }. */
  function spawn(origin, dir, { damage = C.damage, speed = C.speed, lifetime = C.lifetime, kernel = false } = {}) {
    if (live.length >= C.maxLive) free(0);
    const mesh =
      pool.pop() ?? MeshBuilder.CreateSphere('crumb', { diameter: C.radius * 2, segments: 6 }, scene);
    mesh.material = kernel ? kernelMat : mat;
    mesh.isPickable = false;
    mesh.setEnabled(true);
    mesh.position.set(...origin);
    live.push({
      mesh,
      pos: [...origin],
      vel: dir.map((d) => d * speed),
      age: 0,
      damage,
      lifetime,
    });
  }

  function free(i) {
    const [c] = live.splice(i, 1);
    c.mesh.setEnabled(false);
    pool.push(c.mesh);
  }

  /**
   * Move crumbs. Returns the hits on the player this step:
   * [{ damage, from }] where `from` is a point back along the crumb's path.
   */
  function tick(dt, playerPos, playerHalf) {
    const hits = [];
    for (let i = live.length - 1; i >= 0; i--) {
      const c = live[i];
      c.age += dt;
      for (let k = 0; k < 3; k++) c.pos[k] += c.vel[k] * dt;
      c.mesh.position.set(...c.pos);
      const hitsPlayer = [0, 1, 2].every((k) => Math.abs(c.pos[k] - playerPos[k]) < playerHalf[k] + C.radius);
      if (hitsPlayer) {
        const speed = Math.hypot(...c.vel) || 1;
        hits.push({ damage: c.damage, from: c.pos.map((v, k) => v - (c.vel[k] / speed) * 3) });
        free(i);
      } else if (c.age > c.lifetime || overlapsAny(c.pos, half, colliders)) {
        free(i);
      }
    }
    return hits;
  }

  function clear() {
    while (live.length) free(live.length - 1);
  }

  return {
    live,
    spawn,
    tick,
    clear,
    setColliders(c) {
      colliders = c;
    },
  };
}
