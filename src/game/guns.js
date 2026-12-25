import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { CONFIG } from '../config.js';
import { gunStats } from './shop.js';
import { getGraphics, onChange as onSettingsChange } from '../input/settings.js';
import { lookMaterial } from './looks/build.js';
import { buildBossModel as buildMerged } from './bosses/bossModel.js';
import { GUN_RECIPES, GUN_COLORS, mittRecipe, PIN_RECIPE } from './looks/gunRecipes.js';
import { COLORS, customGunStats } from './gunRecipe.js';
import { XMAS_BASE, XMAS_GUN_COLORS, XMAS_MITT_COLORS, XMAS_PIN_COLORS, XMAS_SIMPLE_COLORS } from './looks/xmasGunRecipes.js';
import { skinOf, gunNameIn } from './skins.js';

const G = CONFIG.guns;
const REST = new Vector3(0.2, -0.19, 0.5); // view-model position relative to the camera
const SCOPED = new Vector3(...CONFIG.scope.center); // where it moves while scoped
const IMPACT_TIME = 0.08;
const LK = CONFIG.looks;
/** Guns held with both hands in the Models look (a left oven mitt holds the front). */
const TWO_HANDED = new Set(['shotgun', 'baguette', 'sniper', 'mortar', 'zapper', 'gumdrop']);

function material(scene, name, color, emissive = false) {
  const mat = new StandardMaterial(name, scene);
  if (emissive) {
    mat.emissiveColor = new Color3(...color);
    mat.disableLighting = true;
  } else {
    mat.diffuseColor = new Color3(...color);
  }
  return mat;
}

/**
 * View models for every gun, built from simple shapes. Each part is
 * [shape, options, position, material, rotation?]. `muzzle` is where the flash
 * goes, relative to the model.
 */
function gunModels(scene, keep = {}) {
  const m = {
    metal: material(scene, 'gunMetal', [0.22, 0.22, 0.25]),
    grip: material(scene, 'gunGrip', [0.45, 0.28, 0.16]),
    pink: material(scene, 'gunPink', [0.95, 0.55, 0.7]),
    cream: material(scene, 'gunCream', [0.98, 0.93, 0.82]),
    wire: material(scene, 'gunWire', [0.78, 0.8, 0.84]),
    crust: material(scene, 'gunCrust', [0.78, 0.5, 0.2]),
    crumb: material(scene, 'gunCrumb', [0.96, 0.85, 0.6]),
    frost: material(scene, 'gunFrost', [0.55, 0.8, 1]),
    cookie: material(scene, 'gunCookie', [0.86, 0.6, 0.3]),
    chrome: material(scene, 'gunChrome', [0.82, 0.84, 0.88]),
    toast: material(scene, 'gunToast', [0.8, 0.55, 0.25]),
    zap: material(scene, 'gunZap', [1, 0.95, 0.5], true),
    chili: material(scene, 'gunChili', [0.85, 0.12, 0.08]),
    stem: material(scene, 'gunStem', [0.25, 0.6, 0.2]),
    flake: material(scene, 'gunFlake', [1, 0.8, 0.3], true),
    croissant: material(scene, 'gunCroissant', [0.9, 0.6, 0.25]),
    gumGreen: material(scene, 'gunGumGreen', [0.25, 0.7, 0.3]),
    gumRed: material(scene, 'gunGumRed', [0.95, 0.2, 0.25], true),
    gumYellow: material(scene, 'gunGumYellow', [1, 0.85, 0.2], true),
    sugar: material(scene, 'gunSugar', [1, 1, 1], true),
    marsh: material(scene, 'gunMarsh', [1, 0.97, 0.94]),
    sprinkles: [
      material(scene, 'sprinkleBlue', [0.3, 0.6, 1], true),
      material(scene, 'sprinkleYellow', [1, 0.85, 0.2], true),
      material(scene, 'sprinkleGreen', [0.4, 0.9, 0.4], true),
    ],
  };
  for (const v of Object.values(m).flat()) keep[v.name] = v; // by material name (the Toy Shop skin recolors them)
  const box = (width, height, depth) => ['box', { width, height, depth }];
  const cyl = (diameter, height) => ['cyl', { diameter, height, tessellation: 12 }];
  // A cone along the barrel: `front` is the diameter at the muzzle end.
  const cone = (back, front, height) => ['cyl', { diameterBottom: back, diameterTop: front, height, tessellation: 12 }];
  const X = [Math.PI / 2, 0, 0]; // lay a cylinder along the barrel

  const sprinkleDots = [];
  for (let i = 0; i < 9; i++) {
    sprinkleDots.push([
      box(0.012, 0.012, 0.03),
      [(i % 3) * 0.025 - 0.025, 0.045, 0.1 - Math.floor(i / 3) * 0.06],
      m.sprinkles[i % 3],
      [0, i * 0.7, 0],
    ]);
  }
  const whiskLoops = [];
  for (let i = 0; i < 4; i++) {
    whiskLoops.push([
      ['torus', { diameter: 0.1, thickness: 0.006, tessellation: 16 }],
      [0, 0.005, 0.2],
      m.wire,
      [0, (i * Math.PI) / 4, Math.PI / 2],
    ]);
  }

  return {
    pistol: {
      muzzle: [0, 0.003, 0.24],
      parts: [
        [box(0.055, 0.06, 0.24), [0, 0, 0.04], m.metal],
        [box(0.05, 0.11, 0.065), [0, -0.075, -0.045], m.grip],
        [box(0.03, 0.03, 0.05), [0, 0.003, 0.18], m.metal],
      ],
    },
    shotgun: {
      muzzle: [0, 0.01, 0.34],
      parts: [
        [box(0.09, 0.08, 0.36), [0, 0, 0.08], m.pink],
        [cyl(0.05, 0.1), [0, 0.01, 0.28], m.cream, X],
        [box(0.06, 0.12, 0.07), [0, -0.09, -0.06], m.grip],
        [box(0.07, 0.04, 0.1), [0, -0.05, 0.12], m.cream], // pump
        ...sprinkleDots,
      ],
    },
    whisk: {
      muzzle: [0, 0.005, 0.32],
      parts: [
        [cyl(0.04, 0.2), [0, 0, 0], m.grip, X],
        [cyl(0.025, 0.06), [0, 0, 0.12], m.wire, X],
        ...whiskLoops,
        [box(0.05, 0.1, 0.05), [0, -0.07, -0.04], m.grip],
      ],
    },
    baguette: {
      muzzle: [0, 0.01, 0.42],
      parts: [
        [['capsule', { radius: 0.05, height: 0.5, tessellation: 10 }], [0, 0.01, 0.15], m.crust, X],
        [cyl(0.075, 0.03), [0, 0.01, 0.39], m.crumb, X], // open end
        [box(0.05, 0.11, 0.06), [0, -0.08, -0.02], m.grip],
        [box(0.02, 0.02, 0.2), [0, 0.065, 0.1], m.metal], // sight rail
      ],
    },
    frosting: {
      muzzle: [0, 0.01, 0.29],
      parts: [
        [cyl(0.09, 0.24), [0, 0.01, 0.04], m.frost, X], // frosting tank
        [cyl(0.095, 0.025), [0, 0.01, -0.02], m.cream, X],
        [cyl(0.095, 0.025), [0, 0.01, 0.1], m.cream, X],
        [cone(0.035, 0.08, 0.12), [0, 0.01, 0.22], m.metal, X], // wide nozzle
        [box(0.05, 0.11, 0.06), [0, -0.09, -0.03], m.grip],
      ],
    },
    sniper: {
      muzzle: [0, 0, 0.47],
      parts: [
        [cone(0.085, 0.03, 0.5), [0, 0, 0.15], m.cream, X], // piping bag
        [cyl(0.09, 0.03), [0, 0, -0.06], m.pink, X], // twist tie
        [cone(0.035, 0.012, 0.08), [0, 0, 0.42], m.metal, X], // metal tip
        [cyl(0.035, 0.18), [0, 0.07, 0.1], m.metal, X], // scope
        [cyl(0.045, 0.02), [0, 0.07, 0.19], m.metal, X],
        [box(0.05, 0.11, 0.06), [0, -0.09, -0.04], m.grip],
      ],
    },
    cutter: {
      muzzle: [0, 0.03, 0.3],
      parts: [
        [cyl(0.1, 0.34), [0, 0, 0.08], m.pink, X], // launcher tube
        [cyl(0.105, 0.03), [0, 0, 0.22], m.cream, X],
        [['cyl', { diameter: 0.17, height: 0.02, tessellation: 3 }], [0, 0.06, 0.25], m.cookie], // star cookie, loaded
        [['cyl', { diameter: 0.17, height: 0.02, tessellation: 3 }], [0, 0.06, 0.25], m.cookie, [0, Math.PI / 3, 0]],
        [box(0.06, 0.12, 0.07), [0, -0.09, -0.05], m.grip],
      ],
    },
    zapper: {
      muzzle: [0, 0.02, 0.36],
      parts: [
        [box(0.13, 0.11, 0.2), [0, 0.01, 0.06], m.chrome], // the toaster
        [box(0.02, 0.012, 0.15), [-0.03, 0.066, 0.06], m.metal], // its two slots
        [box(0.02, 0.012, 0.15), [0.03, 0.066, 0.06], m.metal],
        [box(0.016, 0.02, 0.12), [-0.03, 0.07, 0.06], m.toast], // toast peeking out
        [box(0.016, 0.02, 0.12), [0.03, 0.07, 0.06], m.toast],
        [box(0.02, 0.05, 0.02), [0.075, 0.03, 0.02], m.metal], // the lever
        [box(0.012, 0.012, 0.12), [0, 0.02, 0.22], m.wire], // the fork sticking out
        [box(0.05, 0.008, 0.02), [0, 0.02, 0.28], m.wire],
        [box(0.008, 0.008, 0.06), [-0.02, 0.02, 0.31], m.wire],
        [box(0.008, 0.008, 0.06), [0, 0.02, 0.31], m.wire],
        [box(0.008, 0.008, 0.06), [0.02, 0.02, 0.31], m.wire],
        [['sphere', { diameter: 0.035, segments: 6 }], [0, 0.02, 0.35], m.zap], // spark on the tines
        [box(0.05, 0.11, 0.06), [0, -0.09, -0.02], m.grip],
      ],
    },
    chili: {
      muzzle: [0, 0.01, 0.37],
      parts: [
        [cone(0.11, 0.03, 0.34), [0, 0.01, 0.17], m.chili, X], // the pepper
        [cyl(0.07, 0.04), [0, 0.01, -0.02], m.stem, X], // stem cap
        [cyl(0.015, 0.07), [0, 0.04, -0.06], m.stem, [0.6, 0, 0]],
        [['sphere', { diameter: 0.025, segments: 6 }], [0.03, 0.05, 0.12], m.flake],
        [['sphere', { diameter: 0.02, segments: 6 }], [-0.03, 0.045, 0.2], m.flake],
        [box(0.05, 0.11, 0.06), [0, -0.08, -0.03], m.grip],
      ],
    },
    croissant: {
      muzzle: [0, 0.02, 0.2],
      parts: [
        [['capsule', { radius: 0.045, height: 0.16, tessellation: 10 }], [0, 0, 0.12], m.croissant, [0, 0, Math.PI / 2]], // middle
        [['capsule', { radius: 0.032, height: 0.12, tessellation: 10 }], [-0.085, 0, 0.09], m.croissant, [0, 0.9, Math.PI / 2]], // horns
        [['capsule', { radius: 0.032, height: 0.12, tessellation: 10 }], [0.085, 0, 0.09], m.croissant, [0, -0.9, Math.PI / 2]],
        [cyl(0.095, 0.012), [0, 0, 0.12], m.toast, [0, 0, Math.PI / 2]], // a darker fold
      ],
    },
    gumdrop: {
      muzzle: [0, 0.01, 0.3],
      parts: [
        [cyl(0.1, 0.3), [0, 0.01, 0.1], m.gumGreen, X], // the launcher tube
        [cyl(0.105, 0.03), [0, 0.01, 0.25], m.cream, X],
        [['sphere', { diameter: 0.07, segments: 8 }], [0, 0.01, 0.27], m.gumRed], // a gumdrop, loaded
        [['sphere', { diameter: 0.022, segments: 5 }], [0.045, 0.05, 0.05], m.sugar], // sugar dots
        [['sphere', { diameter: 0.022, segments: 5 }], [-0.04, 0.05, 0.12], m.sugar],
        [['sphere', { diameter: 0.022, segments: 5 }], [0.02, 0.06, 0.18], m.gumYellow],
        [box(0.05, 0.11, 0.06), [0, -0.09, -0.02], m.grip],
      ],
    },
    mortar: {
      muzzle: [0, 0.05, 0.22],
      parts: [
        [cyl(0.15, 0.2), [0, 0.03, 0.08], m.pink, [1.1, 0, 0]], // a stubby tube, tipped up
        [cyl(0.16, 0.04), [0, 0.07, 0.15], m.marsh, [1.1, 0, 0]], // white rim
        [cyl(0.16, 0.04), [0, 0, 0.02], m.marsh, [1.1, 0, 0]],
        [['sphere', { diameter: 0.1, segments: 8 }], [0, 0.08, 0.17], m.marsh], // a marshmallow, loaded
        [box(0.06, 0.11, 0.07), [0, -0.09, -0.04], m.grip],
      ],
    },
  };
}

function makeShape(scene, [shape, opts]) {
  if (shape === 'box') return MeshBuilder.CreateBox('gunPart', opts, scene);
  if (shape === 'cyl') return MeshBuilder.CreateCylinder('gunPart', opts, scene);
  if (shape === 'torus') return MeshBuilder.CreateTorus('gunPart', opts, scene);
  if (shape === 'sphere') return MeshBuilder.CreateSphere('gunPart', opts, scene);
  return MeshBuilder.CreateCapsule('gunPart', opts, scene);
}

/**
 * The guns you carry: your 2 picks (slot 1 and slot 2), or just the pistol.
 * Handles view models, fire timing, magazines and reloading, switching, the muzzle flash, the
 * impact spark and the rolling pin's swing (the smack itself is worked out by the game). What a shot hits is worked out by the game (see game.js).
 * Every mesh and the one flash light are created once and reused.
 */
export function createGuns(scene, camera) {
  // Each gun has one root (`gun_<id>`) that moves and shows or hides it, with
  // its Simple look and (for the guns you carry, in Models) its Models look
  // under it; only one of the two shows.
  const models = {};
  const simpleMats = {};
  const defs = gunModels(scene, simpleMats);
  /** A gun's root with its Simple look (custom guns: all in their color). */
  function makeModel(id, def, mat = null) {
    const root = new TransformNode(`gun_${id}`, scene);
    root.parent = camera;
    root.position.copyFrom(REST);
    const simple = new TransformNode(`gun_${id}_simple`, scene);
    simple.parent = root;
    const tint = mat;
    for (const [shape, pos, partMat, rot] of def.parts) {
      const mesh = makeShape(scene, shape);
      mesh.parent = simple;
      mesh.position.set(...pos);
      if (rot) mesh.rotation.set(...rot);
      mesh.material = tint ?? partMat;
      mesh.renderingGroupId = 1; // drawn over the world so it never clips into walls
      mesh.isPickable = false;
    }
    root.setEnabled(false);
    return { root, simple, simpleMuzzle: def.muzzle, muzzle: def.muzzle, look: null };
  }
  for (const [id, def] of Object.entries(defs)) models[id] = makeModel(id, def);

  // --- Custom guns (Step 23 part 2): a base gun with its own numbers and color ---
  // Their roots are made when you carry one and freed when you don't.
  let resolveCustom = () => null; // id -> recipe { name, base, color, values } (set by the game)
  const tints = new Map(); // 'simple:red' / 'look:red' -> material (shared by guns of that color)
  function tintMat(kind, color) {
    const key = `${kind}:${color}`;
    if (!tints.has(key)) {
      const m = new StandardMaterial(`gunTint_${key}`, scene);
      const c = Color3.FromHexString(COLORS[color] ?? COLORS.red);
      // Simple: the color itself. Models: a tint over the model's own colors.
      m.diffuseColor = kind === 'simple' ? c : Color3.Lerp(Color3.White(), c, 0.65);
      m.specularColor = new Color3(0.08, 0.08, 0.08);
      tints.set(key, m);
    }
    return tints.get(key);
  }
  function ensureCustomModel(id, recipe) {
    const old = models[id];
    if (old && old.base === recipe.base && old.color === recipe.color) return old;
    if (old) {
      old.root.dispose(); // its color (or base) changed in the workshop: build it again
      delete models[id];
    }
    const model = makeModel(id, defs[recipe.base], tintMat('simple', recipe.color));
    Object.assign(model, { custom: true, base: recipe.base, color: recipe.color });
    models[id] = model;
    return model;
  }
  /** Free custom guns you no longer carry, and colors no gun uses. */
  function dropUnusedCustom() {
    const ids = new Set(carried.map((g) => g.id));
    for (const [id, model] of Object.entries(models)) {
      if (!model.custom || ids.has(id)) continue;
      model.root.dispose();
      delete models[id];
    }
    const used = new Set(Object.values(models).filter((m) => m.custom).flatMap((m) => [`simple:${m.color}`, `look:${m.color}`]));
    for (const [key, m] of tints) {
      if (used.has(key)) continue;
      m.dispose();
      tints.delete(key);
    }
  }
  /** A gun's numbers: a shop gun (with or without upgrades), or a custom gun (never upgraded). */
  // (stats.id is always the base gun, so a custom gun plays exactly like it; stats.key is the carried id.)
  function statsFor(id, upgrades) {
    if (G[id]?.name) return { ...gunStats(id, { upgrades }), key: id };
    const recipe = resolveCustom(id);
    if (!recipe || !G[recipe.base]?.name) return null;
    ensureCustomModel(id, recipe);
    return { ...customGunStats(recipe, gunStats(recipe.base, { upgrades: false })), key: id };
  }

  // --- The Models look (Step 22 part 2): guns, oven mitts, the rolling pin ---
  const lookMat = lookMaterial(scene);
  const failed = new Set(); // guns (or 'mitt', 'pin') whose model wouldn't build: Simple
  const forceFail = new Set(); // (tests: make a model fail to build)
  const wantModels = () => getGraphics() === 'models';
  const frontLayer = (made) => {
    for (const m of made.meshes) {
      m.renderingGroupId = 1; // drawn over the world so it never clips into walls
      m.isPickable = false;
    }
    return made;
  };
  /** Build one model from a recipe under a new node (throws if it fails). */
  function buildLook(name, recipe, parent, mat = lookMat, skinColors = {}) {
    if (forceFail.has(name)) throw new Error('forced to fail (test)');
    const node = new TransformNode(`${name}_models`, scene);
    node.parent = parent;
    try {
      const colors = { ...GUN_COLORS, ...(skin ? XMAS_BASE : {}), ...recipe.colors, ...skinColors };
      const made = frontLayer(buildMerged(scene, name, { ...recipe, colors }, node, { look: mat }));
      return { node, ...made };
    } catch (err) {
      node.dispose();
      throw err;
    }
  }
  function tryBuild(key, make) {
    if (failed.has(key)) return null;
    try {
      return make();
    } catch (err) {
      failed.add(key);
      console.warn(`Doughm: the ${key} model didn't build, so it uses the simple look.`, err);
      return null;
    }
  }
  /** A gun's Models look, built if it isn't yet. */
  function ensureGun(id) {
    const model = models[id];
    if (model.look) return model.look;
    const base = model.base ?? id; // a custom gun wears its base's model, in its color
    const r = GUN_RECIPES[base];
    const look = r && tryBuild(base, () => buildLook(`gun_${id}`, r, model.root, model.custom ? tintMat('look', model.color) : lookMat, skin ? XMAS_GUN_COLORS[base] : {}));
    if (!look) return null;
    look.muzzle = r.muzzle;
    look.grip = r.grip;
    look.front = TWO_HANDED.has(base) ? r.front : null;
    model.look = look;
    return look;
  }
  function dropGun(id) {
    const model = models[id];
    if (!model.look) return;
    model.look.node.dispose();
    model.look = null;
  }
  // The oven mitts sit on a "hand" node that copies the gun's pose, so they
  // stay when the gun hides (every croissant is out: an empty mitt).
  const hand = new TransformNode('mitts', scene);
  hand.parent = camera;
  let mitts = null; // { right, left } looks
  function ensureMitts() {
    if (mitts) return mitts;
    const mittColors = skin ? XMAS_MITT_COLORS : {};
    const r = tryBuild('mitt', () => buildLook('mittRight', mittRecipe(1), hand, lookMat, mittColors));
    const l = r && tryBuild('mitt', () => buildLook('mittLeft', mittRecipe(-1), hand, lookMat, mittColors));
    if (!r || !l) {
      r?.node.dispose();
      return null;
    }
    mitts = { right: r, left: l };
    return mitts;
  }
  function dropMitts() {
    if (!mitts) return;
    mitts.right.node.dispose();
    mitts.left.node.dispose();
    mitts = null;
  }
  let fireMotion = 0; // seconds of "firing" left, for the whisk spin and the frosting squeeze

  // Muzzle flash: one glowing shape and one light, moved to the gun in hand.
  const flash = MeshBuilder.CreateSphere('muzzleFlash', { diameter: 0.08, segments: 6 }, scene);
  flash.scaling.set(1, 1, 1.6);
  flash.material = material(scene, 'flashMat', [1, 0.85, 0.4], true);
  flash.renderingGroupId = 1;
  flash.isPickable = false;
  flash.isVisible = false;
  const light = new PointLight('muzzleLight', Vector3.Zero(), scene);
  light.parent = flash;
  light.diffuse = new Color3(1, 0.75, 0.35);
  light.specular = Color3.Black();
  light.range = 12;
  light.intensity = 0; // stays in the scene; only its brightness changes

  // Spark where a shot lands.
  const impact = MeshBuilder.CreateSphere('impact', { diameter: 0.18, segments: 6 }, scene);
  impact.material = material(scene, 'impactMat', [1, 0.95, 0.7], true);
  impact.isPickable = false;
  impact.isVisible = false;

  let carried = []; // [{ id, stats, mag, reserve, reloadLeft, catching }] (reserve null = unlimited)
  let activeIndex = 0;
  let visible = true;
  let cooldown = 0;
  let shotBuffer = 0;
  let switchTimer = 0;
  let emptyTimer = 0;
  let flashTimer = 0;
  let impactTimer = 0;
  let recoil = 0;
  let scopeK = 0; // 0 = hip, 1 = fully scoped
  let swingLeft = 0; // seconds left in a rolling pin swing (no firing meanwhile)

  // The rolling pin: a wooden roller with a handle each side, swung in from the lower right.
  const pin = new TransformNode('rollingPin', scene);
  pin.parent = camera;
  const pinSimple = new TransformNode('rollingPin_simple', scene);
  pinSimple.parent = pin;
  let pinLook = null;
  const wood = material(scene, 'pinWood', [0.86, 0.66, 0.42]);
  const dark = material(scene, 'pinHandle', [0.55, 0.35, 0.2]);
  simpleMats.pinWood = wood;
  simpleMats.pinHandle = dark;
  // Step 25: Santa's Toy Shop skin. Same shapes, sizes and muzzles; only colors
  // (and names) change. Leaving rebuilds the kitchen looks.
  let skin = null;
  const simpleBase = Object.fromEntries(Object.keys(XMAS_SIMPLE_COLORS).map((k) => [k, simpleMats[k].diffuseColor.asArray()]));
  const shownName = (gun) => gunNameIn(gun.id, skin) ?? gun.stats.name;
  function setTheme(theme) {
    const next = skinOf(theme) ? theme : null;
    if (next === skin) return;
    skin = next;
    for (const k of Object.keys(XMAS_SIMPLE_COLORS)) simpleMats[k].diffuseColor = new Color3(...(skin ? XMAS_SIMPLE_COLORS[k] : simpleBase[k]));
    for (const id of Object.keys(models)) dropGun(id);
    dropMitts();
    pinLook?.node.dispose();
    pinLook = null;
    applyLooks();
  }
  for (const [d, h, y, mat] of [
    [0.09, 0.32, 0, wood],
    [0.035, 0.1, 0.21, dark],
    [0.035, 0.1, -0.21, dark],
  ]) {
    const part = MeshBuilder.CreateCylinder('pinPart', { diameter: d, height: h, tessellation: 12 }, scene);
    part.parent = pinSimple;
    part.position.y = y;
    part.material = mat;
    part.renderingGroupId = 1;
    part.isPickable = false;
  }
  pin.setEnabled(false);
  const SW = CONFIG.smack;
  /** Place the pin along its swing: from up right, down across the middle. */
  function posePin() {
    const on = swingLeft > 0 && visible;
    pin.setEnabled(on);
    if (!on) return;
    const t = 1 - swingLeft / SW.swingTime; // 0..1
    pin.position.set(0.35 - t * 0.45, 0.05 - t * 0.25, 0.55);
    pin.rotation.set(0.3, 0, -0.6 + t * 1.6);
  }

  /** Use the current Graphics look: build what Models needs for the guns you carry, free the rest. */
  function applyLooks() {
    const on = wantModels();
    const ids = new Set(carried.map((g) => g.id));
    for (const id of Object.keys(models)) {
      const look = on && ids.has(id) ? ensureGun(id) : (dropGun(id), null);
      const model = models[id];
      model.simple.setEnabled(!look);
      model.muzzle = look ? look.muzzle : model.simpleMuzzle;
    }
    if (on) {
      ensureMitts();
      pinLook ??= tryBuild('pin', () => buildLook('rollingPin', PIN_RECIPE, pin, lookMat, skin ? XMAS_PIN_COLORS : {}));
    } else {
      dropMitts();
      pinLook?.node.dispose();
      pinLook = null;
    }
    pinSimple.setEnabled(!pinLook);
    showActive();
    pose();
    posePin();
  }
  let lastGraphics = getGraphics();
  onSettingsChange(() => {
    if (getGraphics() === lastGraphics) return;
    lastGraphics = getGraphics();
    applyLooks();
  });

  /** Where the mitts go this frame: on the gun in hand (the right one moves to the rolling pin during a smack). */
  function poseMitts() {
    if (!mitts) return;
    const model = models[carried[activeIndex]?.id];
    const look = model?.look;
    const on = !!look && visible && !hiddenByScope();
    const pinHeld = swingLeft > 0 && visible && !!pinLook;
    // Right mitt: on the pin's handle while swinging, else on the gun's grip.
    const R = mitts.right.node;
    if (pinHeld) {
      if (R.parent !== pin) R.parent = pin;
      R.position.set(...PIN_RECIPE.grip);
      R.rotation.set(-Math.PI / 2, 0, 0);
      R.setEnabled(true);
    } else {
      if (R.parent !== hand) R.parent = hand;
      R.setEnabled(on);
      if (on) {
        R.position.set(...look.grip);
        R.rotation.set(0, 0, 0);
      }
    }
    const L = mitts.left.node;
    L.setEnabled(on && !!look.front && !pinHeld);
    if (L.isEnabled()) L.position.set(...look.front);
    if (model) {
      hand.position.copyFrom(model.root.position);
      hand.rotation.copyFrom(model.root.rotation);
    }
  }

  /** The whisk spins and the frosting bag squeezes while you fire. */
  function fireMotions(dt) {
    fireMotion = Math.max(0, fireMotion - dt);
    const look = models[carried[activeIndex]?.id]?.look;
    if (!look) return;
    const on = fireMotion > 0;
    if (look.nodes.spin && on) look.nodes.spin.rotation.z += LK.whiskSpin * dt;
    if (look.nodes.bag) {
      const k = on ? LK.frostingSqueeze : 0;
      look.nodes.bag.scaling.set(1 + k / 2, 1 + k / 2, 1 - k);
    }
  }

  /** Scope guns with an overlay hide their model once mostly scoped in. */
  const hiddenByScope = () => !!carried[activeIndex]?.stats.scopeOverlay && scopeK > 0.6;

  function showActive() {
    for (const [id, model] of Object.entries(models)) {
      model.root.setEnabled(visible && id === carried[activeIndex]?.id && !hiddenByScope() && !emptyHand());
    }
    const model = models[carried[activeIndex]?.id];
    if (model) {
      flash.parent = model.root;
      flash.position.set(...model.muzzle);
    }
  }

  /** A thrown gun with none in hand (every Croissant is out): the hand is empty. */
  const emptyHand = () => !!carried[activeIndex]?.stats.returns && carried[activeIndex].mag === 0;

  /** Can this gun reload: a magazine that isn't full and some reserve left? (Thrown guns never reload: they come back.) */
  const canReload = (gun) => !gun.stats.returns && gun.mag < gun.stats.mag && (gun.reserve === null || gun.reserve > 0);

  function startReload(gun) {
    gun.reloadLeft = gun.stats.reloadTime;
  }

  /** Reload done: fill the magazine from the reserve. */
  function finishReload(gun) {
    gun.reloadLeft = 0;
    const want = gun.stats.mag - gun.mag;
    const take = gun.reserve === null ? want : Math.min(want, gun.reserve);
    gun.mag += take;
    if (gun.reserve !== null) gun.reserve -= take;
  }

  /** Can this gun still shoot (or soon): ammo, unlimited ammo (the pistol) or a croissant? */
  const hasAmmo = (g) => !!g && (g.mag > 0 || g.reserve === null || g.reserve > 0 || !!g.stats.returns);

  /** Can an ammo pickup add to this gun: limited spare ammo that isn't full? (Not the pistol or the Croissant.) */
  const takesAmmo = (g) => !!g && !g.stats.returns && g.reserve !== null && g.reserve < g.stats.reserve;

  /** Slots in the order an ammo pickup tries them: the gun in hand, then the other. */
  const ammoOrder = () => [activeIndex, 1 - activeIndex].filter((i) => carried[i]);

  /** Switch to slot `index` (0 = slot 1). Switching cancels a reload. */
  function select(index) {
    if (index === activeIndex || !carried[index]) return;
    if (carried[activeIndex]) carried[activeIndex].reloadLeft = 0;
    activeIndex = index;
    switchTimer = G.switchTime;
    shotBuffer = 0;
    emptyTimer = 0;
    showActive();
  }

  /** Place the gun in hand: recoil kick, dip while switching or reloading, slide while scoped. */
  function pose() {
    const gun = carried[activeIndex];
    const root = models[gun?.id]?.root;
    if (!root) return;
    // Reloading: the gun dips down and tilts, then comes back up.
    const r = gun.reloadLeft > 0 ? Math.sin(Math.PI * (1 - gun.reloadLeft / gun.stats.reloadTime)) : 0;
    const swing = swingLeft > 0 ? Math.sin(Math.PI * (1 - swingLeft / SW.swingTime)) * 0.3 : 0; // dips for the rolling pin
    const dip = (switchTimer > 0 ? (switchTimer / G.switchTime) * 0.25 : 0) + r * G.reloadDip + swing;
    root.rotation.z = r * 0.5;
    const kick = gun.stats.recoilKick ?? 0.06;
    const bx = REST.x + (SCOPED.x - REST.x) * scopeK;
    const by = REST.y + (SCOPED.y - REST.y) * scopeK;
    const bz = REST.z + (SCOPED.z - REST.z) * scopeK;
    root.position.set(bx, by + recoil * 0.02 - dip, bz - recoil * kick);
    root.rotation.x = -recoil * 0.15 + dip;
  }

  function reset() {
    cooldown = shotBuffer = switchTimer = emptyTimer = flashTimer = impactTimer = recoil = swingLeft = 0;
    pin.setEnabled(false);
    flash.isVisible = impact.isVisible = false;
    light.intensity = 0;
  }

  let withUpgrades = true;
  return {
    setTheme,
    /** The skin the guns wear (null: the kitchen). */
    get skin() {
      return skin;
    },
    /**
     * Start a life with these guns (slot 1 first), all with full ammo. A single
     * gun id is short for [pistol, that gun] (tests and tools use it).
     */
    equip(list, { upgrades = true } = {}) {
      if (typeof list === 'string') list = list === 'pistol' ? ['pistol'] : ['pistol', list];
      withUpgrades = upgrades; // the Sandbox carries guns with no upgrades
      const make = (id) => {
        const stats = statsFor(id, upgrades);
        return stats && { id, stats, mag: stats.mag, reserve: stats.reserve, reloadLeft: 0, catching: [] };
      };
      carried = (list?.length ? list : ['pistol']).slice(0, 2).map(make).filter(Boolean);
      if (!carried.length) carried = [make('pistol')];
      dropUnusedCustom();
      activeIndex = 0;
      reset();
      applyLooks();
    },
    /** After a free upgrade mid-level: new numbers for the guns you carry (a bigger magazine tops up by the difference). */
    refreshStats() {
      for (const g of carried) {
        const stats = statsFor(g.id, withUpgrades);
        if (!stats) continue;
        g.mag += Math.max(0, stats.mag - g.stats.mag);
        g.stats = stats;
      }
      showActive();
    },
    select,
    /** Where custom gun ids get their recipes: fn(id) -> { name, base, color, values } or null. */
    setCustomGuns(fn) {
      resolveCustom = fn;
    },
    /** Next (+1) or previous (-1) carried gun. */
    cycle(step) {
      if (carried.length > 1) select((activeIndex + step + carried.length) % carried.length);
    },
    /**
     * Advance timers. `pressed`: Shoot went down this step; `held`: it's held;
     * `reloadPressed`: Reload went down this step.
     * Returns the stats of the gun that fired this step, or null.
     */
    tick(dt, pressed, held, reloadPressed = false) {
      cooldown = Math.max(0, cooldown - dt);
      // Caught croissants are ready again after their catch time, in hand or not.
      for (const g of carried) {
        if (!g.catching.length) continue;
        for (let i = g.catching.length - 1; i >= 0; i--) {
          g.catching[i] -= dt;
          if (g.catching[i] <= 0) {
            g.catching.splice(i, 1);
            g.mag = Math.min(g.stats.mag, g.mag + 1);
            showActive();
          }
        }
      }
      if (pressed) shotBuffer = G.shotBuffer;
      const gun = carried[activeIndex];
      let fired = null;
      swingLeft = Math.max(0, swingLeft - dt);
      if (switchTimer > 0) {
        switchTimer = Math.max(0, switchTimer - dt);
      } else if (gun) {
        const wants = swingLeft === 0 && (shotBuffer > 0 || (gun.stats.auto && held));
        if (gun.reloadLeft > 0) {
          gun.reloadLeft -= dt;
          if (gun.reloadLeft <= 0) finishReload(gun);
        } else if (reloadPressed && canReload(gun)) {
          startReload(gun);
        } else if (wants && cooldown === 0 && gun.mag > 0) {
          fired = gun.stats;
          gun.mag--;
          shotBuffer = 0;
          cooldown = gun.stats.fireInterval;
          flashTimer = G.flashTime;
          fireMotion = LK.fireMotionTime;
          recoil = 1;
          // The last shot in the magazine starts a reload on its own.
          if (gun.mag === 0 && canReload(gun)) startReload(gun);
          if (gun.stats.returns) showActive(); // the last croissant left your hand
        } else if (pressed && gun.mag === 0 && canReload(gun)) {
          // Shoot on an empty magazine (after a cancelled reload, say) reloads.
          shotBuffer = 0;
          startReload(gun);
        }
        // Magazine and reserve both empty: switch to the other gun after a moment, if it has anything left.
        const other = carried[1 - activeIndex];
        if (gun.mag === 0 && gun.reserve === 0 && hasAmmo(other)) {
          emptyTimer += dt;
          if (emptyTimer >= G.emptySwitchDelay) select(1 - activeIndex);
        } else emptyTimer = 0;
      }
      shotBuffer = Math.max(0, shotBuffer - dt);

      flashTimer = Math.max(0, flashTimer - dt);
      flash.isVisible = flashTimer > 0;
      light.intensity = flashTimer > 0 ? G.flashIntensity * (flashTimer / G.flashTime) : 0;
      impactTimer = Math.max(0, impactTimer - dt);
      impact.isVisible = impactTimer > 0;

      recoil = Math.max(0, recoil - dt * 8);
      pose();
      posePin();
      fireMotions(dt);
      poseMitts();
      return fired;
    },
    /** How far scoped in (0..1): the gun slides to the middle of the view. */
    setScope(k) {
      const wasHidden = hiddenByScope();
      scopeK = k;
      if (hiddenByScope() !== wasHidden) showActive();
      pose();
    },
    /**
     * The gun in hand: { id, name, mag, magSize, reserve (null = unlimited),
     * maxReserve, reload (0..1 while reloading, else null), slot }.
     */
    get active() {
      const gun = carried[activeIndex];
      const catchLeft = gun.catching.length ? Math.min(...gun.catching) : 0;
      return {
        id: gun.id,
        name: shownName(gun),
        mag: gun.mag,
        magSize: gun.stats.mag,
        reserve: gun.reserve,
        maxReserve: gun.stats.reserve,
        reload: gun.reloadLeft > 0 ? 1 - gun.reloadLeft / gun.stats.reloadTime : catchLeft > 0 ? 1 - catchLeft / gun.stats.reloadTime : null,
        returns: !!gun.stats.returns,
        slot: activeIndex,
      };
    },
    get carried() {
      return carried;
    },
    /**
     * A thrown croissant came back to you (caught, or popped back when stuck):
     * one more is ready after the catch time.
     */
    caught(gunId) {
      const gun = carried.find((g) => g.id === gunId);
      if (!gun || gun.mag + gun.catching.length >= gun.stats.mag) return;
      gun.catching.push(gun.stats.reloadTime);
    },
    /** Can an ammo pickup be used: the gun in hand or the other one takes ammo and isn't full? */
    canTakeAmmo() {
      return ammoOrder().some((i) => takesAmmo(carried[i]));
    },
    /**
     * Add a share of a gun's full reserve to its reserve: the gun in hand if it
     * takes ammo, else the other. Returns { name, added } (added 0: neither could).
     */
    addAmmo(share) {
      const i = ammoOrder().find((k) => takesAmmo(carried[k]));
      if (i === undefined) return { name: '', added: 0 };
      const gun = carried[i];
      const before = gun.reserve;
      gun.reserve = Math.min(gun.stats.reserve, gun.reserve + Math.ceil(gun.stats.reserve * share));
      if (i === activeIndex) emptyTimer = 0;
      return { name: shownName(gun), added: gun.reserve - before };
    },
    /** Can Secret Stash ammo be used: a gun with limited ammo that isn't completely full? */
    canFillAll() {
      return carried.some((g) => !g.stats.returns && g.reserve !== null && (g.reserve < g.stats.reserve || g.mag < g.stats.mag));
    },
    /** Secret Stash ammo: fill every gun with limited ammo (magazine and reserve); a reload in progress ends. */
    fillAll() {
      for (const g of carried) {
        if (g.stats.returns || g.reserve === null) continue;
        g.mag = g.stats.mag;
        g.reserve = g.stats.reserve;
        g.reloadLeft = 0;
      }
      emptyTimer = 0;
      showActive();
    },
    /** Swinging the rolling pin? (Not while switching.) Starts the swing; returns false if it can't. */
    swing() {
      if (switchTimer > 0 || swingLeft > 0) return false;
      swingLeft = SW.swingTime;
      shotBuffer = 0;
      posePin();
      return true;
    },
    get swinging() {
      return swingLeft > 0;
    },
    /** World position of the gun-in-hand's muzzle (where shots are drawn from). */
    muzzleWorld() {
      camera.computeWorldMatrix(true);
      flash.parent?.computeWorldMatrix(true);
      return flash.computeWorldMatrix(true).getTranslation().asArray();
    },
    /** Show the spark at a world point. */
    showImpact([x, y, z]) {
      impact.position.set(x, y, z);
      impactTimer = IMPACT_TIME;
      impact.isVisible = true;
    },
    reset,
    setVisible(v) {
      visible = v;
      showActive();
      posePin();
      poseMitts();
    },
    /** The Models look's parts (for tests): each gun's look, the mitts, the pin, and making builds fail. */
    looks: {
      models,
      get mitts() {
        return mitts;
      },
      get pin() {
        return pinLook;
      },
      hand,
      pinNode: pin,
      forceFail,
      failed,
      twoHanded: TWO_HANDED,
      apply: applyLooks,
      /** Where a world point lands on screen, 0..1 across and down. */
      toScreen([x, y, z]) {
        const w = scene.getEngine().getRenderWidth();
        const h = scene.getEngine().getRenderHeight();
        const v = Vector3.Project(new Vector3(x, y, z), Matrix.Identity(), scene.getTransformMatrix(), camera.viewport.toGlobal(w, h));
        return [v.x / w, v.y / h];
      },
    },
  };
}
