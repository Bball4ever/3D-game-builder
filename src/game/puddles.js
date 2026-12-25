// Ice Cream Scoop puddles: slippery melted patches on the floor that make you
// slide like a grease spill for a few seconds. Only the player slides.
// Every puddle is an instance of one shared disc, and there are at most
// `maxPuddles` at once (a new one replaces the oldest).
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';

export function createPuddles(scene) {
  const C = CONFIG.iceCreamScoop;
  const mat = new StandardMaterial('puddleMat', scene);
  mat.diffuseColor = new Color3(1, 0.45, 0.68);
  mat.emissiveColor = new Color3(0.75, 0.3, 0.5);
  mat.specularColor = new Color3(0.6, 0.6, 0.6);
  mat.alpha = 0.85;
  mat.backFaceCulling = false;
  const src = MeshBuilder.CreateDisc('puddleSrc', { radius: 1, tessellation: 20 }, scene);
  src.rotation.x = Math.PI / 2;
  src.bakeCurrentTransformIntoVertices();
  src.material = mat;
  src.isVisible = false;
  src.isPickable = false;
  const live = []; // { mesh, pos, radius, left }
  /** A world skin's puddle color (Santa's Toy Shop: hot cocoa), or the pink melt. */
  function setTheme(theme) {
    const [d, e] = (CONFIG.themes[theme]?.skinned && CONFIG.themes[theme].puddle) || [[1, 0.45, 0.68], [0.75, 0.3, 0.5]];
    mat.diffuseColor.set(...d);
    mat.emissiveColor.set(...e);
  }

  function remove(i) {
    live[i].mesh.dispose();
    live.splice(i, 1);
  }

  /** A puddle on the floor at `pos` ([x, floorY, z]). */
  function spawn(pos, radius = C.puddleRadius, time = C.puddleTime) {
    while (live.length >= C.maxPuddles) remove(0);
    const mesh = src.createInstance('puddle');
    mesh.isPickable = false;
    // Each new one sits a hair higher, so overlapping puddles don't flicker.
    mesh.position.set(pos[0], pos[1] + 0.03 + live.length * 0.002, pos[2]);
    mesh.scaling.set(radius, 1, radius);
    live.push({ mesh, pos: [...pos], radius, left: time });
  }

  /**
   * Age the puddles and say whether you're standing in one: inside its radius
   * with your feet at its height (one on the floor doesn't reach you up on a
   * shelf above it).
   */
  function tick(dt, player) {
    const p = player.state.position;
    const feet = player.feetY;
    let inside = false;
    for (let i = live.length - 1; i >= 0; i--) {
      const u = live[i];
      u.left -= dt;
      if (u.left <= 0) {
        remove(i);
        continue;
      }
      // Fades out over its last second.
      u.mesh.scaling.set(u.radius * Math.min(1, 0.4 + u.left), 1, u.radius * Math.min(1, 0.4 + u.left));
      if (player.state.grounded && Math.abs(feet - u.pos[1]) < 0.3 && Math.hypot(p[0] - u.pos[0], p[2] - u.pos[2]) <= u.radius) inside = true;
    }
    return inside;
  }

  function clear() {
    while (live.length) remove(live.length - 1);
  }

  return { spawn, tick, clear, live, setTheme };
}
