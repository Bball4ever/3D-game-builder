import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';
import { moveAxis } from '../physics/collision.js';

const B = CONFIG.bomb;
const HALF = [B.size / 2, B.size / 2, B.size / 2];

/**
 * Thrown Cherry Bombs: a glazed cherry that flies in an arc, bounces, and
 * pops `B.fuse` seconds after it leaves your hand, landed or not (its stem sparks the whole time).
 * Meshes are pooled. `touches(pos)` says if a spot is inside an enemy or the
 * boss (a bomb that hits one drops there); `onPop(point)` does the blast.
 */
export function createBombs(scene, { onPop, touches = () => false, onFuseTick = () => {} }) {
  // (Step 30: onFuseTick(pos) is the fuse's ticking sound, faster as it runs down.)
  let colliders = [];
  const glaze = new StandardMaterial('cherryMat', scene);
  glaze.diffuseColor = new Color3(0.78, 0.05, 0.1);
  glaze.emissiveColor = new Color3(0.25, 0.01, 0.03);
  glaze.specularColor = new Color3(1, 0.85, 0.85);
  glaze.specularPower = 48;
  const stemMat = new StandardMaterial('cherryStemMat', scene);
  stemMat.diffuseColor = new Color3(0.35, 0.45, 0.15);
  stemMat.emissiveColor = new Color3(0.08, 0.12, 0.02);
  const sparkMat = new StandardMaterial('cherrySparkMat', scene);
  sparkMat.emissiveColor = new Color3(1, 0.85, 0.3);
  sparkMat.disableLighting = true;

  const pool = [];
  const live = [];

  /** A cherry mesh with its stem and spark (the spark only shows once lit). */
  function makeCherry() {
    const body = MeshBuilder.CreateSphere('cherryBomb', { diameter: B.size, segments: 10 }, scene);
    body.material = glaze;
    body.isPickable = false;
    const stem = MeshBuilder.CreateCylinder('cherryStem', { diameter: B.size * 0.09, height: B.size * 0.75, tessellation: 6 }, scene);
    stem.position.set(B.size * 0.08, B.size * 0.75, 0);
    stem.rotation.z = -0.35;
    stem.material = stemMat;
    stem.parent = body;
    stem.isPickable = false;
    const spark = MeshBuilder.CreateSphere('cherrySpark', { diameter: B.size * 0.3, segments: 4 }, scene);
    spark.position.set(B.size * 0.22, B.size * 1.12, 0);
    spark.material = sparkMat;
    spark.parent = body;
    spark.isPickable = false;
    return { body, spark };
  }

  /** Throw a bomb from `origin` with velocity `vel`. */
  function spawn(origin, vel) {
    const mesh = pool.pop() ?? makeCherry();
    mesh.body.setEnabled(true);
    mesh.spark.setEnabled(true); // lit as it leaves your hand
    mesh.body.position.set(...origin);
    live.push({ mesh, pos: [...origin], vel: [...vel], fuse: B.fuse, landed: false, time: 0, bounces: 0, tickIn: 0 });
  }

  function free(i) {
    const [b] = live.splice(i, 1);
    b.mesh.body.setEnabled(false);
    pool.push(b.mesh);
  }

  /** It has touched something (the fuse doesn't care; this only stops it rolling forever). */
  function land(b) {
    b.landed = true;
  }

  function tick(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i];
      b.time += dt;
      b.vel[1] -= B.gravity * dt;
      // Walls: bounce back off them, softly.
      if (moveAxis(b.pos, HALF, 0, b.vel[0] * dt, colliders)) {
        b.vel[0] *= -B.bounce;
        land(b);
      }
      if (moveAxis(b.pos, HALF, 2, b.vel[2] * dt, colliders)) {
        b.vel[2] *= -B.bounce;
        land(b);
      }
      if (moveAxis(b.pos, HALF, 1, b.vel[1] * dt, colliders)) {
        if (b.vel[1] < 0) {
          // Hit the floor: bounce a little, lose sideways speed.
          land(b);
          if (Math.abs(b.vel[1]) > 2.5) b.bounces++;
          b.vel[1] = Math.abs(b.vel[1]) > 2.5 ? -b.vel[1] * B.bounce : 0;
          b.vel[0] *= B.friction;
          b.vel[2] *= B.friction;
        } else {
          b.vel[1] = 0; // hit a ceiling
        }
      }
      // An enemy or the boss in the way: it drops right there.
      if (!b.landed && touches(b.pos)) {
        b.vel[0] = 0;
        b.vel[2] = 0;
        land(b);
      }
      // Rolling to a stop.
      if (b.landed && b.vel[1] === 0 && Math.hypot(b.vel[0], b.vel[2]) < 0.3) {
        b.vel[0] = 0;
        b.vel[2] = 0;
      }
      b.mesh.body.position.set(...b.pos);
      if (b.vel[0] || b.vel[2]) b.mesh.body.rotation.y += dt * 8;
      b.fuse -= dt;
      // The spark flickers faster as the fuse runs down.
      const k = 1 - Math.max(0, b.fuse) / B.fuse;
      b.mesh.spark.scaling.setAll(0.7 + 0.5 * Math.abs(Math.sin(b.time * (12 + 30 * k))));
      b.tickIn -= dt;
      if (b.tickIn <= 0 && b.fuse > 0) {
        b.tickIn = 0.45 - 0.33 * k; // ticks every 0.45 s at first, every 0.12 s at the end
        onFuseTick(b.pos);
      }
      if (b.fuse <= 0) {
        const point = [b.pos[0], b.pos[1] + HALF[1], b.pos[2]];
        free(i);
        onPop(point);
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
    clear,
    setColliders(c) {
      colliders = c;
    },
  };
}
