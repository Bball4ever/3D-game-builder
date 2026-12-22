import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { createInstancePool } from './instancePool.js';

// Colors shared by shots, splats and bursts.
export const SPRINKLE_COLORS = ['sprinkleBlue', 'sprinkleYellow', 'sprinkleGreen', 'sprinklePink'];
const COLORS = {
  dough: [0.93, 0.82, 0.6],
  cream: [1, 0.98, 0.93],
  flour: [0.96, 0.95, 0.92],
  crumb: [0.66, 0.42, 0.18],
  sprinkleBlue: [0.3, 0.6, 1],
  sprinkleYellow: [1, 0.85, 0.2],
  sprinkleGreen: [0.4, 0.9, 0.4],
  sprinklePink: [1, 0.45, 0.7],
  icing: [1, 0.72, 0.84],
  frosting: [0.62, 0.86, 1],
  ice: [0.86, 0.96, 1],
  cookie: [0.86, 0.6, 0.3],
  jam: [0.72, 0.04, 0.1],
};

function mat(scene, name, color, glow = 0.35) {
  const m = new StandardMaterial(`fx_${name}`, scene);
  m.diffuseColor = new Color3(...color);
  m.emissiveColor = new Color3(...color.map((c) => c * glow));
  m.specularColor = new Color3(0.1, 0.1, 0.1);
  m.zOffset = -2; // draw splats over the surface they lie on
  return m;
}

/**
 * One hidden source mesh (and instance pool) per look. Every shot, splat and
 * burst bit is an instance of one of these, so each look is a single draw call.
 */
export function createLooks(scene) {
  const mats = {};
  const getMat = (color) => (mats[color] ??= mat(scene, color, COLORS[color]));
  const pools = {};
  const add = (name, mesh, color) => {
    mesh.name = `fx_${name}`;
    mesh.material = getMat(color);
    pools[name] = createInstancePool(mesh);
  };

  // Shots (pointing along +Z)
  add('shot_pistol', MeshBuilder.CreateSphere('s', { diameter: 0.18, segments: 6 }, scene), 'dough');
  const streak = MeshBuilder.CreateSphere('s', { diameter: 0.12, segments: 6 }, scene);
  streak.scaling.set(1, 1, 6);
  streak.bakeCurrentTransformIntoVertices();
  add('shot_whisk', streak, 'cream');
  for (const c of SPRINKLE_COLORS) {
    const stick = MeshBuilder.CreateBox('s', { width: 0.045, height: 0.045, depth: 0.22 }, scene);
    add(`shot_${c}`, stick, c);
  }
  const icingStreak = MeshBuilder.CreateSphere('s', { diameter: 0.07, segments: 6 }, scene);
  icingStreak.scaling.set(1, 1, 16);
  icingStreak.bakeCurrentTransformIntoVertices();
  add('shot_sniper', icingStreak, 'icing');
  add('shot_frosting', MeshBuilder.CreateSphere('s', { diameter: 0.22, segments: 5 }, scene), 'frosting');
  // A flat six-point star cookie (two triangles) facing along +Z, so you see
  // its face as it flies away from you; it spins around its flight line.
  const tri = (a) => {
    const t = MeshBuilder.CreateCylinder('s', { diameter: 0.5, height: 0.05, tessellation: 3 }, scene);
    t.rotation.y = a;
    t.bakeCurrentTransformIntoVertices();
    return t;
  };
  const star = Mesh.MergeMeshes([tri(0), tri(Math.PI / 3)], true);
  star.rotation.x = Math.PI / 2;
  star.bakeCurrentTransformIntoVertices();
  add('shot_cutter', star, 'cookie');

  // Splats (flat, facing +Y)
  const disc = (name, diameter, color, tessellation = 9) => {
    const d = MeshBuilder.CreateDisc('s', { radius: diameter / 2, tessellation }, scene);
    d.rotation.x = Math.PI / 2; // face up
    d.bakeCurrentTransformIntoVertices();
    add(name, d, color);
  };
  disc('splat_dough', 0.35, 'dough');
  disc('splat_cream', 0.45, 'cream');
  disc('splat_bigDough', 1.1, 'dough');
  disc('splat_bigCream', 1.4, 'cream', 11);
  disc('splat_flour', 1.8, 'flour', 12);
  disc('splat_jam', 0.7, 'jam', 10); // Cherry Bomb blasts
  for (const c of SPRINKLE_COLORS) {
    const stick = MeshBuilder.CreateBox('s', { width: 0.05, height: 0.03, depth: 0.2 }, scene);
    add(`splat_${c}`, stick, c);
  }
  const dollop = MeshBuilder.CreateSphere('s', { diameter: 0.28, segments: 6 }, scene);
  dollop.scaling.y = 0.55;
  dollop.bakeCurrentTransformIntoVertices();
  add('splat_dollop', dollop, 'cream'); // cream stuck on an enemy
  const crumb = MeshBuilder.CreateBox('s', { size: 0.12 }, scene);
  add('splat_crumb', crumb, 'crumb');
  disc('splat_icing', 0.5, 'icing');
  disc('splat_bigIcing', 1.3, 'icing', 11);
  disc('splat_frosting', 0.5, 'frosting');
  disc('splat_bigFrosting', 1.4, 'frosting', 11);
  add('splat_cookie', MeshBuilder.CreateBox('s', { width: 0.16, height: 0.05, depth: 0.12 }, scene), 'cookie');
  const frostDollop = MeshBuilder.CreateSphere('s', { diameter: 0.34, segments: 6 }, scene);
  frostDollop.scaling.y = 0.55;
  frostDollop.bakeCurrentTransformIntoVertices();
  add('splat_frostDollop', frostDollop, 'frosting'); // frosting on a slowed enemy

  // Burst bits
  add('bit_flour', MeshBuilder.CreateSphere('s', { diameter: 0.5, segments: 5 }, scene), 'flour');
  add('bit_crumb', MeshBuilder.CreateBox('s', { size: 0.14 }, scene), 'crumb');
  add('bit_icing', MeshBuilder.CreateSphere('s', { diameter: 0.16, segments: 5 }, scene), 'icing');
  add('bit_frosting', MeshBuilder.CreateSphere('s', { diameter: 0.18, segments: 5 }, scene), 'frosting');
  add('bit_ice', MeshBuilder.CreateBox('s', { width: 0.08, height: 0.2, depth: 0.08 }, scene), 'ice'); // icicle shards
  add('bit_jam', MeshBuilder.CreateSphere('s', { diameter: 0.16, segments: 5 }, scene), 'jam');
  add('bit_cookie', MeshBuilder.CreateBox('s', { width: 0.14, height: 0.05, depth: 0.1 }, scene), 'cookie');
  for (const c of SPRINKLE_COLORS) add(`bit_${c}`, MeshBuilder.CreateBox('s', { width: 0.05, height: 0.05, depth: 0.2 }, scene), c);

  return pools;
}

export const randomSprinkle = () => SPRINKLE_COLORS[Math.floor(Math.random() * SPRINKLE_COLORS.length)];
