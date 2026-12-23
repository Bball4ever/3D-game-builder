import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { raycast } from '../physics/collision.js';

const BLAST_TIME = 0.3;

/**
 * Baguette Launcher shots: a baguette that flies straight and explodes on the
 * first wall, floor, obstacle or enemy it touches (or when its time runs out).
 * Baguettes and blast flashes are pooled. `onExplode(point, stats)` does the
 * splash damage (see game.js).
 */
export function createRockets(scene, { onExplode }) {
  let colliders = [];
  const crust = new StandardMaterial('baguetteMat', scene);
  crust.diffuseColor = new Color3(0.82, 0.55, 0.22);
  crust.emissiveColor = new Color3(0.25, 0.12, 0.02);
  const fire = new StandardMaterial('blastMat', scene); // a flour cloud
  fire.emissiveColor = new Color3(0.98, 0.95, 0.88);
  fire.disableLighting = true;

  const pool = [];
  const blastPool = [];
  const live = [];
  const blasts = [];

  function spawn(origin, dir, stats) {
    let mesh = pool.pop();
    if (!mesh) {
      mesh = MeshBuilder.CreateCapsule('baguette', { radius: 0.09, height: 0.7, tessellation: 8 }, scene);
      mesh.rotation.x = Math.PI / 2; // point it along +Z
      mesh.bakeCurrentTransformIntoVertices();
      mesh.material = crust;
      mesh.isPickable = false;
    }
    mesh.setEnabled(true);
    mesh.position.set(...origin);
    mesh.rotation.set(-Math.asin(dir[1]), Math.atan2(dir[0], dir[2]), 0);
    live.push({ mesh, pos: [...origin], dir: [...dir], stats, time: 0 });
  }

  function showBlast(point, radius) {
    let mesh = blastPool.pop();
    if (!mesh) {
      mesh = MeshBuilder.CreateSphere('blast', { diameter: 2, segments: 10 }, scene);
      mesh.material = fire;
      mesh.isPickable = false;
    }
    mesh.setEnabled(true);
    mesh.position.set(...point);
    blasts.push({ mesh, radius, time: 0 });
  }

  function free(i) {
    const [r] = live.splice(i, 1);
    r.mesh.setEnabled(false);
    pool.push(r.mesh);
  }

  /** Move baguettes; `hitEnemy(origin, dir)` returns the nearest enemy hit distance (or Infinity). */
  function tick(dt, hitEnemy) {
    for (let i = live.length - 1; i >= 0; i--) {
      const r = live[i];
      const step = r.stats.projectileSpeed * dt;
      const t = Math.min(raycast(r.pos, r.dir, colliders), hitEnemy(r.pos, r.dir));
      r.time += dt;
      if (t <= step || r.time >= r.stats.lifetime) {
        // Back off a little so the blast point is in the open, not inside the wall.
        const at = Math.max(0, Math.min(t, step) - 0.1);
        const point = r.pos.map((p, k) => p + r.dir[k] * at);
        const { stats } = r;
        free(i);
        showBlast(point, stats.splashRadius);
        onExplode(point, stats);
        continue;
      }
      for (let k = 0; k < 3; k++) r.pos[k] += r.dir[k] * step;
      r.mesh.position.set(...r.pos);
    }
  }

  /** Animate blast flashes (every frame, also while paused it just holds). */
  function animate(dt) {
    for (let i = blasts.length - 1; i >= 0; i--) {
      const b = blasts[i];
      b.time += dt;
      const k = Math.min(1, b.time / BLAST_TIME);
      b.mesh.scaling.setAll(b.radius * (0.3 + 0.7 * k));
      b.mesh.visibility = 0.85 * (1 - k);
      if (k >= 1) {
        b.mesh.setEnabled(false);
        blastPool.push(b.mesh);
        blasts.splice(i, 1);
      }
    }
  }

  function clear() {
    while (live.length) free(live.length - 1);
  }

  return {
    live,
    spawn,
    tick,
    animate,
    /** A blast flash at `point` (for the Gumdrop and Mortar too). */
    flash: showBlast,
    clear,
    setColliders(c) {
      colliders = c;
    },
  };
}
