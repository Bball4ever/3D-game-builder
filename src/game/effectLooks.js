import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { createInstancePool } from './instancePool.js';
import { CONFIG } from '../config.js';

// Colors shared by shots, splats and bursts.
export const SPRINKLE_COLORS = ['sprinkleBlue', 'sprinkleYellow', 'sprinkleGreen', 'sprinklePink'];
export const GUM_COLORS = ['gumRed', 'gumGreen', 'gumYellow'];
const CONFIG_GUM_SIZE = CONFIG.guns.gumdrop.size;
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
  spark: [1, 0.95, 0.55], // Toaster Zapper
  zap: [0.15, 0.5, 1], // its crackle lines: electric blue, so they show on light floors
  scorch: [0.12, 0.1, 0.08],
  chili: [0.85, 0.12, 0.08], // Chili Pepper Popper
  flame: [1, 0.5, 0.1],
  char: [0.2, 0.08, 0.04],
  croissant: [0.9, 0.6, 0.25], // Croissant Boomerang
  butter: [0.98, 0.84, 0.42],
  gumRed: [0.95, 0.15, 0.2], // Gumdrop Mine Layer
  gumGreen: [0.2, 0.8, 0.3],
  gumYellow: [1, 0.85, 0.15],
  gumRedLit: [1, 0.3, 0.35], // an armed gumdrop glows
  gumGreenLit: [0.4, 1, 0.5],
  gumYellowLit: [1, 0.95, 0.4],
  sugar: [1, 1, 1],
  marsh: [1, 0.97, 0.93], // Marshmallow Mortar
  ring: [1, 1, 1],
};
// Looks that glow brighter than the rest (sparks and flames).
const GLOW = { spark: 1, zap: 1, flame: 0.9, gumRedLit: 1, gumGreenLit: 1, gumYellowLit: 1, sugar: 0.8, ring: 1 };

function mat(scene, name, color, glow = 0.35) {
  const m = new StandardMaterial(`fx_${name}`, scene);
  tint(m, color, glow);
  m.specularColor = new Color3(0.1, 0.1, 0.1);
  m.zOffset = -2; // draw splats over the surface they lie on
  return m;
}

/** Color a look's material (its glow follows its color). */
function tint(m, color, glow = 0.35) {
  m.diffuseColor = new Color3(...color);
  m.emissiveColor = new Color3(...color.map((c) => c * glow));
}

/**
 * One hidden source mesh (and instance pool) per look. Every shot, splat and
 * burst bit is an instance of one of these, so each look is a single draw call.
 */
export function createLooks(scene) {
  const mats = {};
  const getMat = (color) => (mats[color] ??= mat(scene, color, COLORS[color], GLOW[color]));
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
  const bolt = MeshBuilder.CreateSphere('s', { diameter: 0.1, segments: 6 }, scene);
  bolt.scaling.set(1, 1, 10);
  bolt.bakeCurrentTransformIntoVertices();
  add('shot_zapper', bolt, 'spark');
  const pepper = MeshBuilder.CreateCylinder('s', { diameterBottom: 0.16, diameterTop: 0.03, height: 0.32, tessellation: 8 }, scene);
  pepper.rotation.x = Math.PI / 2;
  pepper.bakeCurrentTransformIntoVertices();
  add('shot_chili', pepper, 'chili');
  // A croissant: a fat middle and two bent horns, lying flat so it spins like a boomerang.
  const horn = (x, a, r) => {
    const c = MeshBuilder.CreateCapsule('s', { radius: r, height: 0.34, tessellation: 8 }, scene);
    c.rotation.set(0, a, Math.PI / 2);
    c.position.x = x;
    c.position.z = x === 0 ? 0 : -0.08;
    c.bakeCurrentTransformIntoVertices();
    return c;
  };
  add('shot_croissant', Mesh.MergeMeshes([horn(0, 0, 0.11), horn(-0.2, 0.8, 0.07), horn(0.2, -0.8, 0.07)], true), 'croissant');
  // Gumdrops: a rounded dome, in three colors, each with a glowing armed look.
  for (const c of GUM_COLORS) {
    for (const lit of ['', 'Lit']) {
      const g = MeshBuilder.CreateSphere('s', { diameter: CONFIG_GUM_SIZE, segments: 8 }, scene);
      g.scaling.y = 0.8;
      g.bakeCurrentTransformIntoVertices();
      add(`shot_${c}${lit}`, g, `${c}${lit}`);
    }
  }
  // A marshmallow: a short fat cylinder.
  add('shot_mortar', MeshBuilder.CreateCylinder('s', { diameter: 0.32, height: 0.28, tessellation: 12 }, scene), 'marsh');
  // The Mortar's landing ring, lying flat (1 m across, scaled to the blast).
  add('ring_mortar', MeshBuilder.CreateTorus('s', { diameter: 1, thickness: 0.04, tessellation: 24 }, scene), 'ring');
  // One piece of a zap's crackle line: 1 m long along +Z, stretched to fit.
  add('line_zap', MeshBuilder.CreateBox('s', { width: 0.16, height: 0.16, depth: 1 }, scene), 'zap');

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
  disc('splat_jam', 1, 'jam', 10); // Cherry Bomb blasts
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
  disc('splat_scorch', 0.45, 'scorch');
  disc('splat_bigScorch', 1.3, 'scorch', 11);
  disc('splat_chili', 0.4, 'chili');
  disc('splat_bigChar', 1.3, 'char', 11);
  disc('splat_butter', 0.45, 'butter');
  disc('splat_bigButter', 1.3, 'butter', 11);
  disc('splat_gum', 0.5, 'gumGreen');
  disc('splat_bigGum', 1.4, 'gumRed', 11);
  disc('splat_marsh', 1.2, 'marsh', 12);
  disc('splat_bigMarsh', 1.6, 'marsh', 12);

  // Burst bits
  add('bit_flour', MeshBuilder.CreateSphere('s', { diameter: 0.5, segments: 5 }, scene), 'flour');
  add('bit_crumb', MeshBuilder.CreateBox('s', { size: 0.14 }, scene), 'crumb');
  add('bit_icing', MeshBuilder.CreateSphere('s', { diameter: 0.16, segments: 5 }, scene), 'icing');
  add('bit_frosting', MeshBuilder.CreateSphere('s', { diameter: 0.18, segments: 5 }, scene), 'frosting');
  add('bit_ice', MeshBuilder.CreateBox('s', { width: 0.08, height: 0.2, depth: 0.08 }, scene), 'ice'); // icicle shards
  add('bit_jam', MeshBuilder.CreateSphere('s', { diameter: 0.16, segments: 5 }, scene), 'jam');
  add('bit_cookie', MeshBuilder.CreateBox('s', { width: 0.14, height: 0.05, depth: 0.1 }, scene), 'cookie');
  add('bit_spark', MeshBuilder.CreateBox('s', { width: 0.04, height: 0.04, depth: 0.18 }, scene), 'spark');
  add('bit_flame', MeshBuilder.CreateSphere('s', { diameter: 0.22, segments: 5 }, scene), 'flame');
  add('bit_sugar', MeshBuilder.CreateBox('s', { size: 0.07 }, scene), 'sugar'); // sugar crystals
  for (const c of GUM_COLORS) add(`bit_${c}`, MeshBuilder.CreateSphere('s', { diameter: 0.12, segments: 5 }, scene), c);
  add('bit_marsh', MeshBuilder.CreateSphere('s', { diameter: 0.3, segments: 5 }, scene), 'marsh');
  add('bit_butter', MeshBuilder.CreateBox('s', { width: 0.14, height: 0.05, depth: 0.1 }, scene), 'butter');
  for (const c of SPRINKLE_COLORS) add(`bit_${c}`, MeshBuilder.CreateBox('s', { width: 0.05, height: 0.05, depth: 0.2 }, scene), c);

  // A world skin recolors the looks (Santa's Toy Shop: snow puffs, pine
  // needles, glitter...): `fxColors` in the theme. Same shapes, so nothing
  // new is built. (Not enumerable: code walks the pools by name.)
  Object.defineProperty(pools, 'setSkin', {
    value(theme) {
      const colors = CONFIG.themes[theme]?.skinned ? CONFIG.themes[theme].fxColors ?? {} : {};
      for (const [name, m] of Object.entries(mats)) tint(m, colors[name] ?? COLORS[name], GLOW[name]);
    },
  });
  Object.defineProperty(pools, 'colorOf', { value: (name) => mats[name]?.diffuseColor.asArray() }); // (tests)

  return pools;
}

export const randomSprinkle = () => SPRINKLE_COLORS[Math.floor(Math.random() * SPRINKLE_COLORS.length)];
