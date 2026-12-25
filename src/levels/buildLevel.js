import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { cutterMaterial, makeCutter } from '../game/cutters.js';
import { CONFIG, NAV_OPTIONS } from '../config.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { makeBox, makeWedge } from '../physics/collision.js';
import { createNav } from './navigation.js';
import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
import { getGraphics, onChange as onSettingsChange } from '../input/settings.js';
import { partMesh } from '../game/looks/build.js';
import { kitchenTextures, worldUV, releaseTextures } from './textures.js';
import { buildDecorations, releaseDecorations } from './decorations.js';

const L = CONFIG.level;
const HZ = CONFIG.hazards;
const CS = L.cellSize;

// Materials are shared by every level and created once per scene (the game
// and the Level Builder's 3D view each have their own scene).
// Each theme gets its own set, made the first time a level with it is built.
const materialsByScene = new WeakMap(); // scene -> Map(theme (+ ':models') -> materials)
/** Which kitchen materials get which texture in the Models look (tinted by their own color). */
const TEXTURED = {
  wood: ['wall', 'cabinet', 'cabinetDoor', 'shelfWood', 'board', 'island', 'butcherBlock', 'spoon', 'wallTrim', 'counter', 'shelf'],
  steel: ['stoveFront', 'stoveTop', 'sinkMetal', 'fridge', 'oven', 'ovenFront', 'steel', 'mixerBody', 'cooker', 'toaster', 'ventGrate', 'handle'],
  speckle: ['stone', 'counterTop', 'backsplash'],
  frost: ['frost', 'fridgeInside'],
};
function getMaterials(scene, theme = 'kitchen', models = false) {
  if (models) return modelMaterials(scene, theme);
  let byTheme = materialsByScene.get(scene);
  if (!byTheme) {
    byTheme = new Map();
    materialsByScene.set(scene, byTheme);
    scene.onDisposeObservable.addOnce(() => materialsByScene.delete(scene));
  }
  const cached = byTheme.get(theme);
  if (cached) return cached;
  const look = CONFIG.themes[theme] ?? CONFIG.themes.kitchen;
  const mat = (name, color, emissive) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = new Color3(...color);
    m.specularColor = new Color3(0.05, 0.05, 0.05);
    if (emissive) m.emissiveColor = new Color3(...emissive);
    return m;
  };
  const materials = {
    scene,
    floor: mat('floorMat', [0.66, 0.53, 0.4]),
    wall: mat('wallMat', [0.93, 0.86, 0.74]),
    wallTrim: mat('wallTrimMat', [0.62, 0.42, 0.28]),
    counter: mat('counterMat', [0.55, 0.36, 0.22]),
    counterTop: mat('counterTopMat', [0.92, 0.9, 0.86]),
    flour: mat('flourMat', [0.95, 0.93, 0.86]),
    oven: mat('ovenMat', [0.25, 0.24, 0.26]),
    ovenDoor: mat('ovenDoorMat', [0.9, 0.45, 0.15], [0.7, 0.3, 0.05]),
    shelf: mat('shelfMat', [0.5, 0.32, 0.18]),
    jar: mat('jarMat', [0.85, 0.7, 0.4]),
    doorClosed: mat('doorClosedMat', [0.35, 0.2, 0.12]),
    doorOpen: mat('doorOpenMat', [0.5, 1, 0.6], [0.35, 0.9, 0.45]),
    checkpoint: mat('checkpointMat', [0.55, 0.55, 0.6]),
    checkpointOn: mat('checkpointOnMat', [0.4, 0.8, 1], [0.25, 0.6, 0.9]),
    recipe: mat('recipeMat', [1, 0.95, 0.75], [0.8, 0.7, 0.35]),
    dome: mat('recipeDomeMat', [0.75, 0.9, 1], [0.15, 0.2, 0.25]),
    recipeInk: mat('recipeInkMat', [0.5, 0.2, 0.1], [0.3, 0.1, 0.05]),
    recipeStand: mat('recipeStandMat', [0.7, 0.48, 0.28], [0.3, 0.18, 0.08]), // Models: the card's wooden stand
    recipeTool: mat('recipeToolMat', [0.85, 0.87, 0.9], [0.35, 0.35, 0.38]), // Models: the whisk and spoon beside it
    // Giant kitchen (you're bread roll sized).
    cabinet: mat('cabinetMat', [0.62, 0.42, 0.26]),
    cabinetDoor: mat('cabinetDoorMat', [0.7, 0.5, 0.32]),
    handle: mat('handleMat', [0.78, 0.78, 0.8]),
    stone: mat('stoneMat', [0.86, 0.85, 0.82]),
    backsplash: mat('backsplashMat', [0.9, 0.95, 0.96]),
    island: mat('islandMat', [0.42, 0.55, 0.62]),
    butcherBlock: mat('butcherBlockMat', [0.85, 0.66, 0.42]),
    stoveTop: mat('stoveTopMat', [0.12, 0.12, 0.14]),
    stoveFront: mat('stoveFrontMat', [0.78, 0.78, 0.8]),
    burner: mat('burnerMat', [0.45, 0.18, 0.08], [0.25, 0.06, 0.02]), // cold burner ring
    burnerWarn: mat('burnerWarnMat', [1, 0.45, 0.1], [1, 0.4, 0.05]),
    flame: mat('flameMat', [1, 0.5, 0.1], [1, 0.45, 0.08]),
    ovenFront: mat('ovenFrontMat', [0.2, 0.2, 0.22]),
    ovenWindow: mat('ovenWindowMat', [1, 0.5, 0.15], [0.95, 0.4, 0.08]),
    frost: mat('frostMat', [0.75, 0.88, 1], [0.25, 0.32, 0.4]),
    fridgeInside: mat('fridgeInsideMat', [0.85, 0.93, 1], [0.35, 0.4, 0.45]),
    grease: mat('greaseMat', [0.95, 0.8, 0.25]),
    mixerBody: mat('mixerBodyMat', [0.85, 0.2, 0.22]),
    steel: mat('steelMat', [0.8, 0.82, 0.86]),
    cooker: mat('cookerMat', [0.7, 0.72, 0.76]),
    cookerLid: mat('cookerLidMat', [0.18, 0.18, 0.2]),
    sinkMetal: mat('sinkMetalMat', [0.72, 0.74, 0.78]),
    sinkBasin: mat('sinkBasinMat', [0.35, 0.38, 0.42]),
    fridge: mat('fridgeMat', [0.95, 0.96, 0.97]),
    shelfWood: mat('shelfWoodMat', [0.72, 0.52, 0.32]),
    box: mat('boxMat', [0.78, 0.6, 0.38]),
    tape: mat('tapeMat', [0.88, 0.8, 0.6]),
    butter: mat('butterMat', [1, 0.9, 0.45]),
    wrapper: mat('wrapperMat', [0.95, 0.95, 0.92]),
    paperBag: mat('paperBagMat', [0.82, 0.7, 0.52]),
    tin: mat('tinMat', [0.75, 0.76, 0.8]),
    tinLabel: mat('tinLabelMat', [0.85, 0.25, 0.15]),
    cereal: mat('cerealMat', [0.95, 0.75, 0.15]),
    cerealLogo: mat('cerealLogoMat', [0.85, 0.2, 0.2]),
    ceiling: mat('ceilingMat', [0.96, 0.94, 0.9], [0.62, 0.6, 0.56]),
    ceilingLight: mat('ceilingLightMat', [1, 0.98, 0.9], [1, 0.95, 0.8]),
    spoon: mat('spoonMat', [0.76, 0.56, 0.34]),
    tile: tileMaterial(scene, look.tiles),
    board: mat('boardMat', [0.82, 0.62, 0.38]),
    books: [mat('bookRedMat', [0.72, 0.18, 0.16]), mat('bookBlueMat', [0.2, 0.35, 0.7]), mat('bookGreenMat', [0.25, 0.55, 0.3])],
    ladder: mat('ladderMat', [0.6, 0.6, 0.64]),
    toaster: mat('toasterMat', [0.75, 0.76, 0.8]),
    toasterGlow: mat('toasterGlowMat', [1, 0.4, 0.1], [0.9, 0.3, 0.05]),
  };
  materials.flame.alpha = 0.8;
  materials.grease.alpha = 0.75;
  materials.dome.alpha = 0.3;
  materials.grease.specularColor = new Color3(1, 1, 0.8);
  materials.grease.specularPower = 64;
  for (const [name, color] of Object.entries(look.colors ?? {})) materials[name].diffuseColor = new Color3(...color);
  for (const [name, color] of Object.entries(look.emissive ?? {})) materials[name].emissiveColor = new Color3(...color);
  (look.books ?? []).forEach((color, k) => materials.books[k] && (materials.books[k].diffuseColor = new Color3(...color)));
  // Freezer hazards (made for every theme; custom kitchen levels can use them too).
  materials.ice = mat('iceMat', [0.45, 0.75, 0.98], [0.18, 0.32, 0.45]);
  materials.ice.alpha = 0.8;
  materials.ice.specularColor = new Color3(1, 1, 1);
  materials.ice.specularPower = 96;
  materials.ventGrate = mat('ventGrateMat', [0.5, 0.56, 0.62]);
  materials.ventMist = mat('ventMistMat', [0.9, 0.97, 1], [0.6, 0.75, 0.85]);
  materials.ventMist.alpha = 0.55;
  materials.icicle = mat('icicleMat', [0.8, 0.94, 1], [0.35, 0.5, 0.6]);
  materials.icicle.alpha = 0.9;
  materials.icicleShadow = mat('icicleShadowMat', [0.1, 0.15, 0.25]);
  materials.icicleShadow.alpha = 0.5;
  byTheme.set(theme, materials);
  return materials;
}

/**
 * The Models look's kitchen materials: a copy of the theme's set with the
 * kitchen textures on the big surfaces. Each textured material remembers its
 * repeat size, and the level gives those surfaces world texture coordinates.
 */
function modelMaterials(scene, theme) {
  const byTheme = materialsByScene.get(scene) ?? (getMaterials(scene, theme), materialsByScene.get(scene));
  const key = `${theme}:models`;
  if (byTheme.has(key)) return byTheme.get(key);
  const plain = getMaterials(scene, theme);
  const tex = kitchenTextures(scene, theme);
  const R = CONFIG.level.textureRepeat;
  const out = { ...plain };
  for (const [kind, names] of Object.entries(TEXTURED)) {
    for (const name of names) {
      if (!plain[name]) continue;
      const m = plain[name].clone(`${plain[name].name}_models`);
      m.diffuseTexture = tex[kind];
      m.metadata = { worldUV: R[kind] };
      out[name] = m;
    }
  }
  const tile = new StandardMaterial(`tileMat_models_${theme}`, scene);
  tile.diffuseTexture = tex.tile;
  tile.specularColor = new Color3(0.15, 0.15, 0.15);
  tile.metadata = { worldUV: R.tile };
  out.tile = tile;
  out.models = true;
  byTheme.set(key, out);
  return out;
}

/**
 * Throw away the materials and textures of skinned themes (Santa's Toy Shop)
 * other than `keep`: a skin you left is cleared (Chromebook speed). The
 * kitchen and freezer sets stay, as before.
 */
function releaseOtherSkins(scene, keep) {
  const byTheme = materialsByScene.get(scene);
  if (!byTheme) return;
  for (const key of [...byTheme.keys()]) {
    const base = key.split(':')[0];
    if (base === keep || !CONFIG.themes[base]?.skinned) continue;
    const mats = new Set();
    for (const v of Object.values(byTheme.get(key))) for (const m of Array.isArray(v) ? v : [v]) if (m instanceof StandardMaterial) mats.add(m);
    for (const m of mats) m.dispose(false, true); // (with their textures: the tile pattern too)
    byTheme.delete(key);
    releaseTextures(scene, base);
  }
}

/** The sky color and light tint for a theme (lights named 'hemi' and 'sun'). */
function applyTheme(scene, theme) {
  const look = CONFIG.themes[theme] ?? CONFIG.themes.kitchen;
  scene.clearColor.set(...look.sky, 1);
  const hemi = scene.getLightByName('hemi');
  if (hemi) hemi.groundColor = new Color3(...look.hemiGround);
  const sun = scene.getLightByName('sun');
  if (sun) sun.diffuse = new Color3(...look.sun);
}

/** Checkered kitchen tiles: one small generated texture, repeated. */
function tileMaterial(scene, [light, dark] = ['#f2ece0', '#4a5a6a']) {
  const tex = new DynamicTexture('tileTex', { width: 64, height: 64 }, scene, false);
  const ctx = tex.getContext();
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillRect(32, 32, 32, 32);
  tex.update();
  tex.wrapU = tex.wrapV = 1; // wrap
  const m = new StandardMaterial('tileMat', scene);
  m.diffuseTexture = tex;
  m.specularColor = new Color3(0.15, 0.15, 0.15);
  return m;
}

/** World position of a cell's center at floor height: [x, 0, z]. Map top is +Z. */
export function cellCenter(col, row) {
  return [(col + 0.5) * CS, 0, -(row + 0.5) * CS];
}

/** Grid cell containing a world position. */
export function cellOf(x, z) {
  return [Math.floor(x / CS), Math.floor(-z / CS)];
}

/**
 * A solid wedge mesh: the box from min to max with its top sloping from y0 to
 * y1 along `axis`, rising toward +axis (sign 1) or -axis (sign -1).
 */
function wedgeMesh(scene, min, max, axis, sign, y0, y1) {
  // Corners on the low side (a) and high side (b), each at both sides across.
  const lowAt = sign > 0 ? min[axis] : max[axis];
  const highAt = sign > 0 ? max[axis] : min[axis];
  const other = axis === 0 ? 2 : 0;
  const P = (along, acrossV, y) => {
    const p = [0, y, 0];
    p[axis] = along;
    p[other] = acrossV;
    return p;
  };
  const a0 = P(lowAt, min[other], 0), a1 = P(lowAt, max[other], 0);
  const b0 = P(highAt, min[other], 0), b1 = P(highAt, max[other], 0);
  const at0 = P(lowAt, min[other], y0), at1 = P(lowAt, max[other], y0);
  const bt0 = P(highAt, min[other], y1), bt1 = P(highAt, max[other], y1);
  const quads = [
    [at0, at1, bt1, bt0], // sloped top
    [a0, b0, b1, a1], // bottom
    [a0, a1, at1, at0], // low end
    [b0, bt0, bt1, b1], // high end
    [a0, at0, bt0, b0], // side
    [a1, b1, bt1, at1], // other side
  ];
  const positions = [];
  const indices = [];
  for (const q of quads) {
    const i = positions.length / 3;
    for (const p of q) positions.push(...p);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // Wind every face outward (from the wedge's middle).
  const mid = [(min[0] + max[0]) / 2, Math.max(y0, y1) / 3, (min[2] + max[2]) / 2];
  for (let f = 0; f < indices.length; f += 3) {
    const [i, j, k] = [indices[f], indices[f + 1], indices[f + 2]].map((v) => v * 3);
    const u = [0, 1, 2].map((d) => positions[j + d] - positions[i + d]);
    const v = [0, 1, 2].map((d) => positions[k + d] - positions[i + d]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = [0, 1, 2].map((d) => positions[i + d] - mid[d]);
    // Babylon is left-handed: front faces wind clockwise, so flip when the cross product points out.
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0) [indices[f + 1], indices[f + 2]] = [indices[f + 2], indices[f + 1]];
  }
  const normals = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const mesh = new Mesh('rampBody', scene);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = normals;
  data.uvs = new Array((positions.length / 3) * 2).fill(0); // so it merges with boxes
  data.applyToMesh(mesh);
  return mesh;
}

/**
 * Build a parsed level into the scene. Returns the colliders plus handles
 * for the exit, recipe and checkpoints. Everything hangs off one root node,
 * so dispose() removes the whole level.
 * `preview: true` (the Level Builder's 3D view) leaves out the ceiling and its
 * lights so you can see in from above.
 */
export function buildLevel(scene, level, { preview = false } = {}) {
  const theme = level.theme ?? 'kitchen';
  // A skinned theme (Santa's Toy Shop) swaps the shapes of pieces that say
  // "kitchen" too: same sizes and colliders, so nothing plays differently.
  const skinned = !!CONFIG.themes[theme]?.skinned;
  if (!preview) {
    releaseOtherSkins(scene, theme);
    if (!CONFIG.themes[theme]?.decorations) releaseDecorations(scene);
  }
  // The kitchen's look is picked when the level is built: changing Graphics
  // mid-level changes it on the next level load (rebuilding would reset
  // doors, secrets and hazards).
  let models = getGraphics() === 'models';
  let M;
  try {
    M = getMaterials(scene, theme, models);
  } catch (err) {
    // The Models kitchen couldn't be made: build this level in the simple look.
    console.warn("Doughm: the kitchen's Models look didn't build, so this level uses the simple look.", err);
    models = false;
    M = getMaterials(scene, theme);
  }
  applyTheme(scene, theme);
  const root = new TransformNode(`level:${level.name}`, scene);
  const colliders = [];
  const toMerge = new Map(); // material -> meshes to merge into one draw call

  const addBox = (name, size, pos, material, { collide = true, merge = true } = {}) => {
    const mesh = MeshBuilder.CreateBox(name, size, scene);
    mesh.position.set(...pos);
    mesh.material = material;
    if (merge) {
      if (!toMerge.has(material)) toMerge.set(material, []);
      toMerge.get(material).push(mesh);
    } else {
      mesh.parent = root;
    }
    if (collide) {
      const h = [size.width / 2, size.height / 2, size.depth / 2];
      colliders.push(makeBox([pos[0] - h[0], pos[1] - h[1], pos[2] - h[2]], [pos[0] + h[0], pos[1] + h[1], pos[2] + h[2]]));
    }
    return mesh;
  };

  // Floor: one plane under the whole map, with a thick collider.
  const W = level.width * CS;
  const D = level.height * CS;
  const merge = (mesh, material) => {
    mesh.material = material;
    if (!toMerge.has(material)) toMerge.set(material, []);
    toMerge.get(material).push(mesh);
    return mesh;
  };

  // Floor: checkered tiles, 4 m squares (one texture repeat = 2 × 2 tiles).
  const floor = MeshBuilder.CreateGround('floor', { width: W, height: D }, scene);
  floor.position.set(W / 2, 0, -D / 2);
  floor.material = M.tile;
  if (!models) {
    M.tile.diffuseTexture.uScale = W / 8;
    M.tile.diffuseTexture.vScale = D / 8;
  }
  floor.parent = root;
  colliders.push(makeBox([0, -1, -D], [W, 0, 0]));

  // Floating shelves: the map is spot grid 0, and each 'layer:' block is
  // grid k (its spot rows are k * height + row; see navigation.js).
  const layers = level.layers ?? [];
  const grids = [{ k: 0, cells: level.cells, heights: level.heights }, ...layers.map((l, i) => ({ k: i + 1, cells: l.cells, heights: l.heights }))];
  /** Floor height of a cell (on floating shelf layer `layer`, its shelf's top). */
  const cellHeight = (col, row, layer = 0) =>
    col >= 0 && row >= 0 && col < level.width && row < level.height ? grids[layer]?.heights[row][col] ?? 0 : 0;
  const rawLook = (col, row) => level.looks?.[row]?.[col] ?? 'counter';
  /** The look of a cell on a layer (on a floating shelf: its own looks grid, or null). */
  const lookOn = (col, row, layer = 0) => (layer ? layers[layer - 1].looks?.[row]?.[col] ?? null : rawLook(col, row));
  const FLOOR_LOOKS = ['cold', 'grease', 'ice'];
  /** What a raised block looks like (fridge floors and grease take the block's look from a neighbor). */
  const lookAt = (col, row) => {
    const look = rawLook(col, row);
    if (!FLOOR_LOOKS.includes(look)) return look;
    for (let d = 1; d < 6; d++) {
      for (const [dc, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const c = col + dc * d;
        const r = row + dr * d;
        if (cellHeight(c, r) !== cellHeight(col, row) || !level.cells[r]) continue;
        const n = rawLook(c, r);
        if (!FLOOR_LOOKS.includes(n) && level.cells[r][c] !== 'wall') return n;
      }
    }
    return 'counter';
  };
  // The highest spot on any layer: the floor or a floating shelf.
  let maxFloor = 0;
  for (const g of grids) for (const r of g.heights) for (const h of r) maxFloor = Math.max(maxFloor, h);
  // Walls are always taller than anything you can reach, even with a toaster
  // pad on the highest floor or shelf and an upward dash at the top of the launch.
  const wallHeight = Math.max(L.wallHeight, maxFloor + L.toasterHeight + CONFIG.move.dash.lift + L.wallMargin);

  // Ceiling with a few big glowing light panels.
  if (!preview) {
    const ceiling = MeshBuilder.CreateGround('ceiling', { width: W, height: D }, scene);
    ceiling.rotation.x = Math.PI; // face down
    ceiling.position.set(W / 2, wallHeight, -D / 2);
    ceiling.material = M.ceiling;
    ceiling.parent = root;
    for (let x = 16; x < W - 4; x += 24) {
      for (let z = 12; z < D - 4; z += 20) {
        addBox('ceilingLight', { width: 6, height: 0.2, depth: 3 }, [x, wallHeight - 0.1, -z], M.ceilingLight, { collide: false });
      }
    }
  }

  /** Neighbor cell's floor height, or Infinity for walls/outside (no face to decorate). */
  const sideHeight = (col, row) => {
    if (col < 0 || row < 0 || col >= level.width || row >= level.height) return Infinity;
    return level.cells[row][col] === 'wall' || level.cells[row][col] === 'void' ? Infinity : cellHeight(col, row);
  };
  /** The same, for a cell on floating shelf layer `layer` (its neighbors on that layer). */
  const sideHeightOn = (col, row, layer) => {
    if (!layer) return sideHeight(col, row);
    if (col < 0 || row < 0 || col >= level.width || row >= level.height) return Infinity;
    const cell = layers[layer - 1].cells[row][col];
    return cell === 'wall' || cell === 'void' ? Infinity : cellHeight(col, row, layer);
  };
  const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // [dCol, dRow]
  /** A thin panel on the face of cell (col,row) facing (dc,dr), from y0 to y1. */
  const facePanel = (col, row, dc, dr, y0, y1, material, { width = CS * 0.86, out = 0.04, along = 0 } = {}) => {
    const [x, , z] = cellCenter(col, row);
    const ux = dc;
    const uz = -dr;
    const px = x + ux * (CS / 2 + out / 2) + (uz !== 0 ? along : 0);
    const pz = z + uz * (CS / 2 + out / 2) + (ux !== 0 ? along : 0);
    const size = ux !== 0 ? { width: out, height: y1 - y0, depth: width } : { width, height: y1 - y0, depth: out };
    return addBox('panel', size, [px, (y0 + y1) / 2, pz], material, { collide: false });
  };

  /** Models: a rounded edge (a cylinder lying along a face), `d` thick, centered at height y. Looks only. */
  const roundEdge = (col, row, dc, dr, y, d, material) => {
    const [x, , z] = cellCenter(col, row);
    const ux = dc;
    const uz = -dr;
    const edge = MeshBuilder.CreateCylinder('roundEdge', { diameter: d, height: CS, tessellation: 10 }, scene);
    edge.rotation.set(ux !== 0 ? Math.PI / 2 : 0, 0, uz !== 0 ? Math.PI / 2 : 0);
    edge.position.set(x + ux * (CS / 2), y, z + uz * (CS / 2));
    edge.bakeCurrentTransformIntoVertices();
    return merge(edge, material);
  };
  /**
   * Models: the trim every cabinet wall face gets (a toe kick under the lower
   * doors, crown trim on top of the upper ones). Secret walls call it with
   * their own panel maker, so a shut one matches the walls around it.
   */
  const wallTrim = (panel, lowFloor, upperTop) => {
    if (!models) return;
    if (lowFloor !== null) panel(lowFloor, lowFloor + 0.25, M.wallTrim, { width: CS, out: 0.02 });
    if (upperTop !== null) panel(upperTop, upperTop + 0.3, M.wallTrim, { width: CS, out: 0.3 });
  };

  const burners = []; // { col, row, pos: [x, top, z] } one per stove cell
  const ovens = []; // { pos: heat source in front of the oven door, floor }

  // Raised floor: merge runs of cells with the same height and look in each row.
  const TOPS = { counter: M.stone, island: M.butcherBlock, stove: M.stoveTop, sink: M.sinkMetal, fridge: M.fridge, shelf: M.shelfWood, box: M.box };
  const BODIES = { counter: M.cabinet, island: M.island, stove: M.stoveFront, sink: M.cabinet, fridge: M.fridge, shelf: M.shelfWood, box: M.box };
  const raised = (col, row) =>
    cellHeight(col, row) > 0 && !['wall', 'void', 'ramp', 'stairs'].includes(level.cells[row][col]);
  for (let row = 0; row < level.height; row++) {
    let col = 0;
    while (col < level.width) {
      if (!raised(col, row)) {
        col++;
        continue;
      }
      const h = cellHeight(col, row);
      const look = lookAt(col, row);
      const start = col;
      while (col < level.width && raised(col, row) && cellHeight(col, row) === h && lookAt(col, row) === look) col++;
      const len = col - start;
      const [x0, , z] = cellCenter(start, row);
      const x = x0 + ((len - 1) * CS) / 2;
      const topT = look === 'fridge' ? 0.05 : 0.25;
      addBox('raised', { width: len * CS, height: h - topT, depth: CS }, [x, (h - topT) / 2, z], BODIES[look], { collide: false });
      addBox('raisedTop', { width: len * CS, height: topT, depth: CS }, [x, h - topT / 2, z], TOPS[look], { collide: false });
      colliders.push(makeBox([x - (len * CS) / 2, 0, z - CS / 2], [x + (len * CS) / 2, h, z + CS / 2]));
    }
  }

  // Details on raised blocks: doors on faces you can see, burners, sinks, shelves.
  for (let row = 0; row < level.height; row++) {
    for (let col = 0; col < level.width; col++) {
      if (!raised(col, row)) continue;
      const h = cellHeight(col, row);
      const look = lookAt(col, row);
      const [x, , z] = cellCenter(col, row);
      for (const [dc, dr] of SIDES) {
        const nh = sideHeight(col + dc, row + dr);
        if (nh >= h - 1) continue; // hidden or nearly flush
        const y0 = Math.max(nh, 0) + 0.3;
        const y1 = h - 0.5;
        if (look === 'counter' || look === 'sink' || look === 'island') {
          facePanel(col, row, dc, dr, y0, y1, M.cabinetDoor);
          facePanel(col, row, dc, dr, y1 - 1, y1 - 0.4, M.handle, { width: 0.8, out: 0.14 });
          if (models) {
            // A rounded countertop edge, and a dark toe kick under the doors (looks only).
            roundEdge(col, row, dc, dr, h - 0.125, 0.25, TOPS[look]);
            facePanel(col, row, dc, dr, Math.max(nh, 0), Math.max(nh, 0) + 0.25, M.wallTrim, { width: CS, out: 0.02 });
          }
        } else if (look === 'stove') {
          // An oven under the stove top, facing out over the lower floor. It's hot.
          const nb = Math.max(nh, 0);
          const doorTop = Math.min(y1, nb + 4);
          facePanel(col, row, dc, dr, nb + 0.3, doorTop, M.ovenFront, { width: CS * 0.9 });
          facePanel(col, row, dc, dr, nb + 1, doorTop - 1, M.ovenWindow, { width: CS * 0.6, out: 0.07 });
          facePanel(col, row, dc, dr, doorTop - 0.7, doorTop - 0.45, M.handle, { width: 1.4, out: 0.18 });
          if (models) {
            // A steel frame around the oven window, and 3 knobs under the stove top (looks only).
            facePanel(col, row, dc, dr, nb + 0.85, doorTop - 0.85, M.handle, { width: CS * 0.68, out: 0.055 });
            for (const a of [-0.9, 0, 0.9]) facePanel(col, row, dc, dr, y1 + 0.05, y1 + 0.35, M.cookerLid, { width: 0.3, out: 0.16, along: a });
          }
          const ox = x + dc * (CS / 2 + 0.3);
          const oz = z - dr * (CS / 2 + 0.3);
          ovens.push({ pos: [ox, nb + 1.2, oz], floor: nb });
        } else if (look === 'fridge') {
          facePanel(col, row, dc, dr, y0 + 1, y1 - 1, M.handle, { width: 0.18, out: 0.2, along: 0.7 });
          if (models) {
            // The freezer seam across the door, a third of the way down (looks only).
            const seam = y1 - (y1 - y0) / 3;
            facePanel(col, row, dc, dr, seam - 0.05, seam + 0.05, M.cookerLid, { width: CS * 0.96, out: 0.03 });
          }
        } else if (look === 'shelf') {
          for (let y = Math.max(nh, 0) + 2.5; y < h - 0.5; y += 2.5) {
            facePanel(col, row, dc, dr, y - 0.15, y, M.cabinet, { width: CS, out: 0.3 });
            // Jars sitting on the shelf
            facePanel(col, row, dc, dr, y, y + 1.4, M.jar, { width: 0.7, out: 0.6, along: (col + row) % 2 ? 0.4 : -0.4 });
          }
        } else if (look === 'box') {
          facePanel(col, row, dc, dr, y1 - 0.2, y1 + 0.3, M.tape, { width: CS, out: 0.03 });
        }
      }
      if (look === 'stove') {
        // One big burner ring per cell. It flares up on a timer (see game/hazards.js).
        burners.push({ col, row, pos: [x, h, z] });
        const ring = MeshBuilder.CreateTorus('burner', { diameter: 1.4, thickness: 0.16, tessellation: 20 }, scene);
        ring.position.set(x, h + 0.04, z);
        merge(ring, M.burner);
        const inner = MeshBuilder.CreateTorus('burner', { diameter: 0.7, thickness: 0.12, tessellation: 16 }, scene);
        inner.position.set(x, h + 0.04, z);
        merge(inner, M.burner);
      } else if (look === 'sink') {
        addBox('basin', { width: CS * 0.8, height: 0.04, depth: CS * 0.8 }, [x, h + 0.02, z], M.sinkBasin, { collide: false });
        const first = lookAt(col - 1, row) !== 'sink' && lookAt(col, row - 1) !== 'sink';
        if (first) {
          // A tap at the back corner of the sink.
          addBox('tap', { width: 0.3, height: 1.8, depth: 0.3 }, [x - 0.6, h + 0.9, z + 0.6], M.handle, { collide: false });
          addBox('tap', { width: 0.25, height: 0.25, depth: 1.1 }, [x - 0.6, h + 1.7, z + 0.15], M.handle, { collide: false });
        }
      } else if (look === 'box') {
        addBox('tape', { width: CS, height: 0.02, depth: 0.4 }, [x, h + 0.01, z], M.tape, { collide: false });
      }
    }
  }

  // Stoves on floating shelves: burners on the board, but no oven (a thin
  // shelf has no front for an oven door; ovens stay on solid counters).
  for (const g of grids.slice(1)) {
    for (let row = 0; row < level.height; row++) {
      for (let col = 0; col < level.width; col++) {
        if (lookOn(col, row, g.k) !== 'stove' || !['floor', 'toaster', 'ladder'].includes(g.cells[row][col])) continue;
        const [x, , z] = cellCenter(col, row);
        const h = g.heights[row][col];
        burners.push({ col, row, layer: g.k, pos: [x, h, z] });
        addBox('stoveTop', { width: CS, height: 0.04, depth: CS }, [x, h + 0.02, z], M.stoveTop, { collide: false });
        const ring = MeshBuilder.CreateTorus('burner', { diameter: 1.4, thickness: 0.16, tessellation: 20 }, scene);
        ring.position.set(x, h + 0.06, z);
        merge(ring, M.burner);
        const inner = MeshBuilder.CreateTorus('burner', { diameter: 0.7, thickness: 0.12, tessellation: 16 }, scene);
        inner.position.set(x, h + 0.06, z);
        merge(inner, M.burner);
      }
    }
  }

  // Burner flames and warning glows: one hidden source mesh each, one instance per burner.
  if (burners.length) {
    const flameSrc = MeshBuilder.CreateCylinder('flame', { diameterTop: 0.5, diameterBottom: 1.5, height: 1, tessellation: 12, cap: Mesh.NO_CAP }, scene);
    flameSrc.material = M.flame;
    flameSrc.parent = root;
    flameSrc.isVisible = false;
    flameSrc.isPickable = false;
    const glowSrc = MeshBuilder.CreateCylinder('burnerGlow', { diameter: 1.5, height: 0.06, tessellation: 16 }, scene);
    glowSrc.material = M.burnerWarn;
    glowSrc.parent = root;
    glowSrc.isVisible = false;
    glowSrc.isPickable = false;
    for (const b of burners) {
      b.flame = flameSrc.createInstance('flame');
      b.flame.parent = root;
      b.flame.position.set(b.pos[0], b.pos[1] + HZ.burner.flameHeight / 2, b.pos[2]);
      b.flame.scaling.y = HZ.burner.flameHeight;
      b.flame.setEnabled(false);
      b.glow = glowSrc.createInstance('burnerGlow');
      b.glow.parent = root;
      b.glow.position.set(b.pos[0], b.pos[1] + 0.05, b.pos[2]);
      b.glow.setEnabled(false);
    }
  }

  // Frost vents: a floor grate with a mist column that puffs on a timer.
  const vents = level.things
    .filter((t) => t.type === 'vent')
    .map((t) => {
      const [x, , z] = cellCenter(t.col, t.row);
      return { col: t.col, row: t.row, layer: t.layer ?? 0, pos: [x, cellHeight(t.col, t.row, t.layer), z] };
    });
  if (vents.length) {
    const mistSrc = MeshBuilder.CreateCylinder('ventMist', { diameterTop: HZ.vent.radius * 2.2, diameterBottom: 1.1, height: 1, tessellation: 12, cap: Mesh.NO_CAP }, scene);
    mistSrc.material = M.ventMist;
    mistSrc.parent = root;
    mistSrc.isVisible = false;
    mistSrc.isPickable = false;
    for (const v of vents) {
      const [x, y, z] = v.pos;
      addBox('ventFrame', { width: 1.5, height: 0.06, depth: 1.5 }, [x, y + 0.03, z], M.handle, { collide: false });
      for (let i = -2; i <= 2; i++) addBox('ventSlat', { width: 1.2, height: 0.08, depth: 0.1 }, [x, y + 0.05, z + i * 0.24], M.ventGrate, { collide: false });
      v.mist = mistSrc.createInstance('ventMist');
      v.mist.parent = root;
      v.mist.position.set(x, y, z);
      v.mist.setEnabled(false);
      v.setPuff = (k, warning) => {
        // k: 0 (off) to 1 (full puff). The warning is a short, thin wisp.
        if (k <= 0) return v.mist.setEnabled(false);
        v.mist.setEnabled(true);
        const h = warning ? 0.5 * k : HZ.vent.height * k;
        const w = warning ? 0.5 : 0.6 + 0.4 * k;
        v.mist.scaling.set(w, h, w);
        v.mist.position.y = y + h / 2;
      };
    }
  }

  // Icicles: hang from the ceiling over their cell, with a shadow disc on the floor.
  const icicles = level.things
    .filter((t) => t.type === 'icicle')
    .map((t) => {
      const [x, , z] = cellCenter(t.col, t.row);
      const y = cellHeight(t.col, t.row, t.layer);
      // Inside a walk-in fridge it hangs from the fridge's own lower ceiling.
      const top = lookOn(t.col, t.row, t.layer ?? 0) === 'cold' ? y + HZ.fridge.ceilingHeight : wallHeight;
      return { col: t.col, row: t.row, layer: t.layer ?? 0, pos: [x, y, z], top };
    });
  if (icicles.length) {
    const len = HZ.icicle.length;
    const iceSrc = MeshBuilder.CreateCylinder('icicle', { diameterTop: HZ.icicle.width, diameterBottom: 0, height: len, tessellation: 8 }, scene);
    iceSrc.material = M.icicle;
    iceSrc.parent = root;
    iceSrc.isVisible = false;
    iceSrc.isPickable = false;
    const shadowSrc = MeshBuilder.CreateCylinder('icicleShadow', { diameter: HZ.icicle.hitRadius * 2, height: 0.02, tessellation: 16 }, scene);
    shadowSrc.material = M.icicleShadow;
    shadowSrc.parent = root;
    shadowSrc.isVisible = false;
    shadowSrc.isPickable = false;
    for (const ic of icicles) {
      const [x, y, z] = ic.pos;
      ic.hangY = ic.top - len / 2; // middle of the icicle while hanging
      ic.mesh = iceSrc.createInstance('icicle');
      ic.mesh.parent = root;
      ic.mesh.position.set(x, ic.hangY, z);
      ic.shadow = shadowSrc.createInstance('icicleShadow');
      ic.shadow.parent = root;
      ic.shadow.position.set(x, y + 0.03, z);
      ic.shadow.setEnabled(false);
      // A frosty patch on the ceiling with small icicles around it, so you can see where they grow.
      addBox('icicleStub', { width: 1.6, height: 0.2, depth: 1.6 }, [x, ic.top - 0.1, z], M.icicle, { collide: false });
      for (const [dx, dz, k] of [[0.55, 0.3, 0.45], [-0.5, 0.45, 0.35], [-0.35, -0.55, 0.5], [0.45, -0.45, 0.3]]) {
        const small = MeshBuilder.CreateCylinder('icicleSmall', { diameterTop: HZ.icicle.width * k, diameterBottom: 0, height: len * k, tessellation: 6 }, scene);
        small.position.set(x + dx, ic.top - (len * k) / 2, z + dz);
        merge(small, M.icicle);
      }
    }
  }

  const isFridgeWall = (col, row) => level.cells[row][col] === 'wall' && level.looks?.[row]?.[col] === 'fridge';
  /** A fridge wall cell beside a doorway (cold floor in the wall line) gets the big handle. */
  const nextToDoor = (col, row) =>
    SIDES.some(
      ([dc, dr]) =>
        rawLook(col + dc, row + dr) === 'cold' &&
        level.cells[row + dr]?.[col + dc] !== 'wall' &&
        level.cells[row + 2 * dr]?.[col + 2 * dc] === 'wall' && // the doorway sits in the wall line
        isFridgeWall(col + 2 * dc, row + 2 * dr),
    );

  // Walls: giant cabinets. One box per row run, plus cabinet doors, a counter
  // top band and upper cabinets on faces that look into the level.
  for (let row = 0; row < level.height; row++) {
    let col = 0;
    while (col < level.width) {
      if (level.cells[row][col] !== 'wall') {
        col++;
        continue;
      }
      const start = col;
      const fridgeWall = isFridgeWall(col, row);
      while (col < level.width && level.cells[row][col] === 'wall' && isFridgeWall(col, row) === fridgeWall) col++;
      const len = col - start;
      const [x0, , z] = cellCenter(start, row);
      const x = x0 + ((len - 1) * CS) / 2;
      addBox('wall', { width: len * CS, height: wallHeight, depth: CS }, [x, wallHeight / 2, z], fridgeWall ? M.fridge : M.wall);
    }
  }
  const counterTopY = 3 * L.heightUnit; // the cabinets' own counter top line, like the counters (digit 3)
  for (let row = 0; row < level.height; row++) {
    for (let col = 0; col < level.width; col++) {
      if (level.cells[row][col] !== 'wall') continue;
      if (isFridgeWall(col, row)) {
        // Walk-in fridge walls: frosty inside, a big handle outside.
        for (const [dc, dr] of SIDES) {
          const nh = sideHeight(col + dc, row + dr);
          if (nh === Infinity) continue;
          const inside = rawLook(col + dc, row + dr) === 'cold';
          if (inside) facePanel(col, row, dc, dr, nh, nh + HZ.fridge.ceilingHeight, M.fridgeInside, { width: CS, out: 0.02 });
          else if (nextToDoor(col, row)) facePanel(col, row, dc, dr, nh + 1.5, nh + 4.5, M.handle, { width: 0.25, out: 0.25 });
        }
        continue;
      }
      for (const [dc, dr] of SIDES) {
        const nh = sideHeight(col + dc, row + dr);
        if (nh === Infinity) continue;
        const exitHere = level.exit.col === col + dc && level.exit.row === row + dr;
        if (exitHere) continue;
        if (nh < counterTopY - 1) {
          facePanel(col, row, dc, dr, nh + 0.3, counterTopY - 0.4, M.cabinetDoor);
          facePanel(col, row, dc, dr, counterTopY - 1.2, counterTopY - 0.7, M.handle, { width: 0.8, out: 0.14 });
          facePanel(col, row, dc, dr, counterTopY - 0.3, counterTopY, M.stone, { width: CS, out: 0.6 });
        }
        const upper0 = Math.max(nh, counterTopY) + 3.5;
        facePanel(col, row, dc, dr, Math.max(nh, counterTopY), upper0, M.backsplash, { width: CS, out: 0.02 });
        if (upper0 + 2 < wallHeight) facePanel(col, row, dc, dr, upper0 + 0.2, Math.min(upper0 + 7, wallHeight - 0.3), M.cabinetDoor);
        wallTrim((a, b, m, o) => facePanel(col, row, dc, dr, a, b, m, o), nh < counterTopY - 1 ? nh : null, upper0 + 2 < wallHeight ? Math.min(upper0 + 7, wallHeight - 0.3) : null);
      }
    }
  }

  // Walls on floating shelves: cabinets from the shelf top up to the ceiling,
  // with cabinet doors on the faces that look onto the shelf.
  for (const g of grids.slice(1)) {
    for (let row = 0; row < level.height; row++) {
      let col = 0;
      while (col < level.width) {
        if (g.cells[row][col] !== 'wall') {
          col++;
          continue;
        }
        const h = g.heights[row][col];
        const start = col;
        while (col < level.width && g.cells[row][col] === 'wall' && g.heights[row][col] === h) col++;
        const len = col - start;
        const [x0, , z] = cellCenter(start, row);
        const x = x0 + ((len - 1) * CS) / 2;
        addBox('wall', { width: len * CS, height: wallHeight - h, depth: CS }, [x, (h + wallHeight) / 2, z], M.wall);
      }
    }
    for (let row = 0; row < level.height; row++) {
      for (let col = 0; col < level.width; col++) {
        if (g.cells[row][col] !== 'wall') continue;
        for (const [dc, dr] of SIDES) {
          const nh = sideHeightOn(col + dc, row + dr, g.k);
          if (nh === Infinity) continue;
          const exitHere = level.exit.layer === g.k && level.exit.col === col + dc && level.exit.row === row + dr;
          if (exitHere) continue;
          facePanel(col, row, dc, dr, nh + 0.3, nh + counterTopY - 0.4, M.cabinetDoor);
          facePanel(col, row, dc, dr, nh + counterTopY - 1.2, nh + counterTopY - 0.7, M.handle, { width: 0.8, out: 0.14 });
          facePanel(col, row, dc, dr, nh + counterTopY - 0.3, nh + counterTopY, M.stone, { width: CS, out: 0.6 });
          const upper0 = nh + counterTopY + 3.5;
          facePanel(col, row, dc, dr, nh + counterTopY, upper0, M.backsplash, { width: CS, out: 0.02 });
          if (upper0 + 2 < wallHeight) facePanel(col, row, dc, dr, upper0 + 0.2, Math.min(upper0 + 7, wallHeight - 0.3), M.cabinetDoor);
          wallTrim((a, b, m, o) => facePanel(col, row, dc, dr, a, b, m, o), nh, upper0 + 2 < wallHeight ? Math.min(upper0 + 7, wallHeight - 0.3) : null);
        }
      }
    }
  }

  const mixers = []; // { pos, spinner }
  const cookers = []; // { pos, center, half, box, node, lid }

  // Walk-in fridge floors (frosty, with the fridge's own ceiling) and grease
  // spills, on the floor and on floating shelves.
  for (const g of grids) for (let row = 0; row < level.height; row++) {
    for (let col = 0; col < level.width; col++) {
      const look = lookOn(col, row, g.k);
      if (!FLOOR_LOOKS.includes(look) || g.cells[row][col] === 'wall') continue;
      const [x, , z] = cellCenter(col, row);
      const y = cellHeight(col, row, g.k);
      if (look === 'cold') {
        addBox('frost', { width: CS, height: 0.03, depth: CS }, [x, y + 0.015, z], M.frost, { collide: false });
        // (A fridge door's doorway has the wall strip above its door instead.)
        if (g.cells[row][col] !== 'door') addBox('fridgeCeiling', { width: CS, height: 0.3, depth: CS }, [x, y + HZ.fridge.ceilingHeight + 0.15, z], M.fridgeInside);
      } else if (look === 'ice') {
        // A glassy sheet of ice, a little wider than the cell so patches join up.
        addBox('ice', { width: CS * 1.02, height: 0.04, depth: CS * 1.02 }, [x, y + 0.02, z], M.ice, { collide: false });
      } else {
        const spill = MeshBuilder.CreateCylinder('grease', { diameter: CS * 1.05, height: 0.03, tessellation: 10 }, scene);
        spill.scaling.set(1, 1, 0.8 + ((col * 7 + row * 3) % 4) * 0.08);
        spill.rotation.y = (col * 1.3 + row * 0.7) % Math.PI;
        spill.position.set(x, y + 0.02, z);
        merge(spill, M.grease);
      }
    }
  }

  // Clutter at your scale (same sizes as before, so they play the same), on
  // the floor and on floating shelves.
  for (const g of grids) for (let row = 0; row < level.height; row++) {
    for (let col = 0; col < level.width; col++) {
      const cell = g.cells[row][col];
      const [x, , z] = cellCenter(col, row);
      const y = g.heights[row][col];
      if (cell === 'counter' && skinned) {
        // Christmas: a wrapping table, wrapped in red with a gold ribbon cross and a paper roll on top.
        const h = L.counterHeight;
        addBox('wrapTable', { width: CS, height: h, depth: CS * 0.9 }, [x, y + h / 2, z], M.butter, { collide: false });
        addBox('wrapRibbon', { width: 0.24, height: h + 0.02, depth: CS * 0.92 }, [x, y + h / 2, z], M.wrapper, { collide: false });
        addBox('wrapRibbon', { width: CS + 0.02, height: h + 0.02, depth: 0.24 }, [x, y + h / 2, z], M.wrapper, { collide: false });
        const roll = MeshBuilder.CreateCylinder('paperRoll', { diameter: 0.3, height: CS * 0.8, tessellation: 10 }, scene);
        roll.rotation.z = Math.PI / 2;
        roll.position.set(x, y + h + 0.15, z + CS * 0.2);
        merge(roll, M.backsplash);
        colliders.push(makeBox([x - CS / 2, y, z - CS * 0.45], [x + CS / 2, y + h, z + CS * 0.45]));
      } else if (cell === 'counter') {
        // Butter block, half unwrapped.
        const h = L.counterHeight;
        addBox('butter', { width: CS, height: h, depth: CS * 0.9 }, [x, y + h / 2, z], M.butter, { collide: false });
        addBox('wrapper', { width: CS + 0.02, height: h * 0.45, depth: CS * 0.92 }, [x, y + h * 0.225, z], M.wrapper, { collide: false });
        colliders.push(makeBox([x - CS / 2, y, z - CS * 0.45], [x + CS / 2, y + h, z + CS * 0.45]));
      } else if (cell === 'flour' && skinned) {
        // Christmas: a snow pile with a few lumps (the same size as the flour bag).
        const h = L.flourHeight;
        const pile = MeshBuilder.CreateSphere('snowPile', { diameter: 1, segments: 10 }, scene);
        pile.scaling.set(1.7, h * 1.6, 1.6);
        pile.position.set(x, y + h * 0.2, z);
        merge(pile, M.paperBag);
        for (const [dx, dz, s] of [[0.45, 0.3, 0.7], [-0.4, -0.25, 0.6], [0.1, -0.45, 0.5]]) {
          const lump = MeshBuilder.CreateSphere('snowLump', { diameter: s, segments: 6 }, scene);
          lump.position.set(x + dx, y + h * 0.55, z + dz);
          merge(lump, M.paperBag);
        }
        colliders.push(makeBox([x - 0.85, y, z - 0.8], [x + 0.85, y + h, z + 0.8]));
      } else if (cell === 'flour') {
        // A slumped paper flour bag.
        const h = L.flourHeight;
        const bag = MeshBuilder.CreateSphere('flourBag', { diameter: 1, segments: 8 }, scene);
        bag.scaling.set(1.7, h * 1.15, 1.5);
        bag.position.set(x, y + h * 0.5, z);
        merge(bag, M.paperBag);
        colliders.push(makeBox([x - 0.85, y, z - 0.8], [x + 0.85, y + h, z + 0.8]));
      } else if (cell === 'oven') {
        // A giant tin can with a label.
        const h = L.ovenHeight;
        const can = MeshBuilder.CreateCylinder('tin', { diameter: CS * 0.9, height: h, tessellation: 20 }, scene);
        can.position.set(x, y + h / 2, z);
        merge(can, M.tin);
        const label = MeshBuilder.CreateCylinder('tinLabel', { diameter: CS * 0.92, height: h * 0.55, tessellation: 20 }, scene);
        label.position.set(x, y + h * 0.5, z);
        merge(label, M.tinLabel);
        if (skinned) {
          // Christmas: a toy drum, with gold rims and two drumsticks on top.
          for (const ry of [0.08, h - 0.08]) {
            const rim = MeshBuilder.CreateTorus('drumRim', { diameter: CS * 0.92, thickness: 0.16, tessellation: 20 }, scene);
            rim.position.set(x, y + ry, z);
            merge(rim, M.handle);
          }
          for (const side of [-1, 1]) {
            const stick = MeshBuilder.CreateCylinder('drumStick', { diameter: 0.1, height: 1.3, tessellation: 6 }, scene);
            stick.rotation.set(Math.PI / 2 - 0.15, side * 0.5, 0);
            stick.position.set(x + side * 0.2, y + h + 0.1, z);
            merge(stick, M.board);
          }
        } else if (models) {
          // Rolled rims at the top and bottom of the tin (looks only).
          for (const ry of [0.06, h - 0.06]) {
            const rim = MeshBuilder.CreateTorus('tinRim', { diameter: CS * 0.9, thickness: 0.12, tessellation: 20 }, scene);
            rim.position.set(x, y + ry, z);
            merge(rim, M.tin);
          }
        }
        colliders.push(makeBox([x - CS * 0.45, y, z - CS * 0.45], [x + CS * 0.45, y + h, z + CS * 0.45]));
      } else if (cell === 'mixer') {
        // A stand mixer with long beater blades sweeping around it at knee height.
        // (Christmas: a toy carousel, with a gold pole, a striped canopy on top and gold arms.)
        addBox('mixerFoot', { width: 1.4, height: 0.35, depth: 1.4 }, [x, y + 0.175, z], M.mixerBody, { collide: false });
        addBox('mixerPost', { width: 0.6, height: 2.4, depth: 0.6 }, [x, y + 1.4, z], skinned ? M.handle : M.mixerBody, { collide: false });
        if (skinned) {
          const canopy = MeshBuilder.CreateCylinder('carouselTop', { diameterTop: 0, diameterBottom: 2.2, height: 0.9, tessellation: 12 }, scene);
          canopy.position.set(x, y + 3, z);
          merge(canopy, M.mixerBody);
          const band = MeshBuilder.CreateCylinder('carouselBand', { diameter: 2.22, height: 0.18, tessellation: 12 }, scene);
          band.position.set(x, y + 2.6, z);
          merge(band, M.tinLabel);
        } else addBox('mixerHead', { width: 1.6, height: 0.7, depth: 0.8 }, [x, y + 2.7, z], M.mixerBody, { collide: false });
        colliders.push(makeBox([x - 0.5, y, z - 0.5], [x + 0.5, y + 3, z + 0.5]));
        const spinner = new TransformNode('mixerBlades', scene);
        spinner.parent = root;
        spinner.position.set(x, y, z);
        const bladeH = HZ.mixer.bladeTop - 0.3;
        for (const side of [-1, 1]) {
          const blade = MeshBuilder.CreateBox('mixerBlade', { width: HZ.mixer.reach - 0.3, height: bladeH, depth: 0.12 }, scene);
          blade.position.set(side * (0.3 + (HZ.mixer.reach - 0.3) / 2), 0.3 + bladeH / 2, 0);
          blade.material = skinned ? M.handle : M.steel;
          blade.parent = spinner;
        }
        const hub = MeshBuilder.CreateCylinder('mixerHub', { diameter: 0.8, height: 0.3, tessellation: 12 }, scene);
        hub.position.y = 0.6;
        hub.material = skinned ? M.handle : M.steel;
        hub.parent = spinner;
        if (models && !skinned) {
          // A mixing bowl on the post, above the blades so they and their reach stay in sight (looks only).
          const bowl = MeshBuilder.CreateCylinder('mixerBowl', { diameterTop: 1.5, diameterBottom: 0.9, height: 0.6, tessellation: 16 }, scene);
          bowl.position.set(x, y + HZ.mixer.bladeTop + 0.35, z);
          merge(bowl, M.steel);
          const nose = MeshBuilder.CreateSphere('mixerNose', { diameter: 0.7, segments: 8 }, scene);
          nose.position.set(x + 0.8, y + 2.7, z);
          merge(nose, M.mixerBody);
        }
        mixers.push({ pos: [x, y, z], spinner });
      } else if (cell === 'cooker') {
        // A pressure cooker. Shoot it and it blows up.
        const h = HZ.cooker.height;
        const node = new TransformNode('cooker', scene);
        node.parent = root;
        node.position.set(x, y, z);
        // (Christmas: a firework crate with a lit fuse, the same size.)
        const pot = skinned
          ? MeshBuilder.CreateBox('fireworkCrate', { width: 1.4, height: h, depth: 1.4 }, scene)
          : MeshBuilder.CreateCylinder('cookerPot', { diameter: 1.4, height: h, tessellation: 16 }, scene);
        pot.position.y = h / 2;
        pot.material = M.cooker;
        pot.parent = node;
        const lid = skinned
          ? MeshBuilder.CreateBox('crateLid', { width: 1.5, height: 0.2, depth: 1.5 }, scene)
          : MeshBuilder.CreateCylinder('cookerLid', { diameter: 1.5, height: 0.2, tessellation: 16 }, scene);
        lid.position.y = h + 0.1;
        lid.material = M.cookerLid;
        lid.parent = node;
        const valve = MeshBuilder.CreateCylinder('cookerValve', { diameter: 0.25, height: 0.35, tessellation: 8 }, scene);
        valve.position.y = h + 0.35;
        valve.material = M.toasterGlow;
        valve.parent = lid;
        for (const side of [-1, 1]) {
          const handle = MeshBuilder.CreateBox('cookerHandle', { width: 0.5, height: 0.12, depth: 0.25 }, scene);
          handle.position.set(side * 0.9, h - 0.2, 0);
          handle.material = M.cookerLid;
          handle.parent = node;
        }
        if (skinned) {
          // Rockets poking out of the crate (looks only).
          for (const [dx, dz] of [[-0.35, -0.3], [0.35, -0.3], [0, 0.35]]) {
            const rocket = MeshBuilder.CreateCylinder('crateRocket', { diameterTop: 0, diameterBottom: 0.22, height: 0.5, tessellation: 8 }, scene);
            rocket.position.set(dx, 0.35, dz);
            rocket.material = M.mixerBody;
            rocket.parent = lid;
          }
        } else if (models) {
          // Locking clamps on the lid (they rattle with it) and a pressure gauge (looks only).
          for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
            const clamp = MeshBuilder.CreateBox('cookerClamp', { width: 0.18, height: 0.3, depth: 0.14 }, scene);
            clamp.position.set(Math.cos(a) * 0.76, -0.05, Math.sin(a) * 0.76);
            clamp.rotation.y = -a;
            clamp.material = M.handle;
            clamp.parent = lid;
          }
          const gauge = MeshBuilder.CreateCylinder('cookerGauge', { diameter: 0.32, height: 0.08, tessellation: 12 }, scene);
          gauge.rotation.x = Math.PI / 2;
          gauge.position.set(0, h - 0.45, -0.72);
          gauge.material = M.handle;
          gauge.parent = node;
        }
        const box = makeBox([x - 0.7, y, z - 0.7], [x + 0.7, y + h + 0.3, z + 0.7]);
        colliders.push(box);
        cookers.push({ pos: [x, y, z], center: [x, y + h / 2, z], half: [0.7, h / 2 + 0.15, 0.7], box, node, lid });
      } else if (cell === 'shelf') {
        // A tall cereal box (too tall to jump).
        const h = L.shelfHeight;
        // (Christmas: a tall green toy box with a gold ribbon and a star.)
        addBox('cereal', { width: CS * 0.9, height: h, depth: CS * 0.6 }, [x, y + h / 2, z], M.cereal, { collide: false });
        if (skinned) {
          addBox('toyBoxRibbon', { width: 0.22, height: h + 0.02, depth: CS * 0.62 }, [x, y + h / 2, z], M.cerealLogo, { collide: false });
          const star = MeshBuilder.CreateDisc('toyBoxStar', { radius: 0.38, tessellation: 5 }, scene);
          star.position.set(x, y + h * 0.7, z - CS * 0.31);
          merge(star, M.cerealLogo);
        } else addBox('cerealLogo', { width: CS * 0.6, height: h * 0.35, depth: CS * 0.62 }, [x, y + h * 0.62, z], M.cerealLogo, { collide: false });
        colliders.push(makeBox([x - CS * 0.45, y, z - CS * 0.3], [x + CS * 0.45, y + h, z + CS * 0.3]));
      }
    }
  }

  // Ramps and stairs: one sloped collider per run, so you and enemies walk
  // smoothly up and down. Ramps are a long cutting board; stairs are stacked
  // cookbooks, one step (stairStep high) per book.
  for (const run of level.runs) {
    const ux = run.dc;
    const uz = -run.dr; // world direction of "up the run"
    const corners = run.cells.map(([c, r]) => cellCenter(c, r));
    const xs = corners.map((p) => p[0]);
    const zs = corners.map((p) => p[2]);
    // A run on a floating shelf is a sloped board; on the map it's solid down to the floor.
    const bottom = run.layer ? run.h0 - L.shelfThickness : 0;
    const min = [Math.min(...xs) - CS / 2, bottom, Math.min(...zs) - CS / 2];
    const max = [Math.max(...xs) + CS / 2, run.h1, Math.max(...zs) + CS / 2];
    const axis = ux !== 0 ? 0 : 2;
    const sign = ux !== 0 ? ux : uz;
    const most = run.kind === 'ramp' ? L.maxRampSlope : L.maxStairSlope;
    colliders.push(makeWedge(min, max, { axis, sign, y0: run.h0, y1: run.h1, walkable: run.angle <= most + 1e-6 }));
    const len = max[axis] - min[axis];
    const rise = run.h1 - run.h0;
    const cx = (min[0] + max[0]) / 2;
    const cz = (min[2] + max[2]) / 2;
    const across = (w) => (axis === 0 ? { width: len, depth: w } : { width: w, depth: len });
    // A raised run sits on a block up to its bottom height.
    if (run.h0 > 0 && !run.layer) {
      const [bc, br] = run.cells[0];
      const look = lookAt(bc - run.dc, br - run.dr);
      addBox('runBase', { ...across(CS), height: run.h0 }, [cx, run.h0 / 2, cz], BODIES[look] ?? M.box, { collide: false });
    }
    if (run.kind === 'ramp') {
      const body = wedgeMesh(scene, min, max, axis, sign, run.h0, run.h1);
      merge(body, M.board);
      // The cutting board's top edge, a little darker.
      const angle = Math.atan2(rise, len);
      const plank = addBox('rampTop', { ...across(CS * 0.96), height: 0.08 }, [cx, (run.h0 + run.h1) / 2 + 0.02, cz], M.butcherBlock, { collide: false });
      if (axis === 0) {
        plank.scaling.x = Math.hypot(len, rise) / len;
        plank.rotation.z = sign * angle;
      } else {
        plank.scaling.z = Math.hypot(len, rise) / len;
        plank.rotation.x = -sign * angle;
      }
    } else {
      const n = Math.max(1, Math.ceil(rise / L.stairStep - 1e-9));
      const t = rise / n;
      const tread = len / n;
      for (let k = 1; k <= n; k++) {
        // Book k: its front edge half a tread before where the slope reaches its top.
        const front = Math.min(len, (k - 0.5) * tread);
        const along = len - front;
        const mid = front + along / 2 - len / 2; // from the run's center, uphill
        const size = axis === 0 ? { width: along, height: t, depth: CS * 0.92 } : { width: CS * 0.92, height: t, depth: along };
        addBox('book', size, [cx + ux * mid, run.h0 + (k - 0.5) * t, cz + uz * mid], M.books[k % 3], { collide: false });
      }
    }
  }

  // Floating shelves: one board per run of shelf cells at the same height in
  // a row, floating with nothing under it, so you can walk underneath.
  const T = L.shelfThickness;
  for (const g of grids.slice(1)) {
    for (let row = 0; row < level.height; row++) {
      let col = 0;
      while (col < level.width) {
        const board = (c) => !['void', 'ramp', 'stairs'].includes(g.cells[row][c]); // (ramps and stairs are their own sloped boards)
        if (!board(col)) {
          col++;
          continue;
        }
        const h = g.heights[row][col];
        const start = col;
        while (col < level.width && board(col) && g.heights[row][col] === h) col++;
        const len = col - start;
        const [x0, , z] = cellCenter(start, row);
        const x = x0 + ((len - 1) * CS) / 2;
        addBox('floatingShelf', { width: len * CS, height: T, depth: CS }, [x, h - T / 2, z], M.shelfWood);
        // A darker lip along the board's front and back edges.
        for (const side of [-1, 1]) {
          addBox('shelfLip', { width: len * CS, height: T + 0.06, depth: 0.08 }, [x, h - T / 2, z + side * (CS / 2 - 0.04)], M.cabinet, { collide: false });
        }
        // Models: a bracket under each end of the board (at the very ends, out of the walkway).
        if (models) {
          for (const end of [-1, 1]) {
            const bx = x + end * ((len * CS) / 2 - 0.08);
            addBox('shelfBracket', { width: 0.1, height: 0.5, depth: 0.12 }, [bx, h - T - 0.25, z], M.handle, { collide: false });
            addBox('shelfBracket', { width: 0.1, height: 0.1, depth: CS * 0.7 }, [bx, h - T - 0.05, z], M.handle, { collide: false });
          }
        }
      }
    }
  }

  // Ladders and toaster pads, on the floor and on floating shelves. Their
  // `cell` is [col, spot row] (layer k's rows are k * height + row).
  const ladders = [];
  const toasters = [];
  for (const g of grids) for (let row = 0; row < level.height; row++) {
    for (let col = 0; col < level.width; col++) {
      const cell = g.cells[row][col];
      const [x, , z] = cellCenter(col, row);
      const base = g.heights[row][col];
      const vrow = g.k * level.height + row;
      const link = level.links.get(`${col},${vrow}`);
      if (cell === 'ladder') {
        // Rails and rungs on the face of the higher cell.
        const ux = link.dc;
        const uz = -link.dr;
        const fx = x + ux * (CS / 2 - 0.08); // just in front of the face
        const fz = z + uz * (CS / 2 - 0.08);
        const top = link.top;
        const railH = top - base + 1;
        for (const side of [-0.45, 0.45]) {
          const rx = fx + (uz !== 0 ? side : 0);
          const rz = fz + (ux !== 0 ? side : 0);
          // Wooden spoon handles for rails, with the spoon bowls on top.
          if (models) {
            const rail = MeshBuilder.CreateCylinder('ladderRail', { diameter: 0.15, height: railH, tessellation: 10 }, scene);
            rail.position.set(rx, base + railH / 2, rz);
            merge(rail, M.spoon);
          } else addBox('ladderRail', { width: 0.14, height: railH, depth: 0.14 }, [rx, base + railH / 2, rz], M.spoon, { collide: false });
          const bowl = MeshBuilder.CreateSphere('spoonBowl', { diameter: 1, segments: 8 }, scene);
          // (Christmas: peppermint rails topped with gold balls.)
          if (skinned) bowl.scaling.setAll(0.42);
          else bowl.scaling.set(uz !== 0 ? 0.5 : 0.2, 0.75, ux !== 0 ? 0.5 : 0.2);
          bowl.position.set(rx, base + railH + (skinned ? 0.2 : 0.3), rz);
          merge(bowl, skinned ? M.handle : M.spoon);
        }
        for (let y = base + 0.3; y < top + 0.95; y += 0.35) {
          if (models) {
            // Twine rungs, wrapped round, with a knot at each rail.
            const rung = MeshBuilder.CreateCylinder('ladderRung', { diameter: 0.06, height: 0.9, tessellation: 6 }, scene);
            rung.rotation.set(ux !== 0 ? Math.PI / 2 : 0, 0, uz !== 0 ? Math.PI / 2 : 0);
            rung.position.set(fx, y, fz);
            merge(rung, M.tape);
            for (const side of [-0.42, 0.42]) {
              const knot = MeshBuilder.CreateSphere('ladderKnot', { diameter: 0.11, segments: 4 }, scene);
              knot.position.set(fx + (uz !== 0 ? side : 0), y, fz + (ux !== 0 ? side : 0));
              merge(knot, M.tape);
            }
          } else addBox('ladderRung', { width: ux !== 0 ? 0.06 : 0.9, height: 0.05, depth: uz !== 0 ? 0.06 : 0.9 }, [fx, y, fz], M.tape, { collide: false }); // twine
        }
        // Where you can grab it: the half of the low cell next to the face.
        const faceX = x + ux * (CS / 2);
        const faceZ = z + uz * (CS / 2);
        const near = [faceX - ux * 0.9, faceZ - uz * 0.9];
        const far = [faceX + ux * 0.15, faceZ + uz * 0.15];
        const across = 0.7;
        ladders.push({
          min: [Math.min(near[0], far[0]) - (uz !== 0 ? across : 0), base, Math.min(near[1], far[1]) - (ux !== 0 ? across : 0)],
          max: [Math.max(near[0], far[0]) + (uz !== 0 ? across : 0), top + 0.3, Math.max(near[1], far[1]) + (ux !== 0 ? across : 0)],
          dir: [ux, 0, uz], // toward the face (the way you climb)
          base,
          top,
          cell: [col, vrow],
          face: [faceX, faceZ], // the middle of the face it leans on
        });
      } else if (cell === 'toaster') {
        const pad = new TransformNode('toasterPad', scene);
        pad.parent = root;
        pad.position.set(x, base, z);
        const body = MeshBuilder.CreateBox('toaster', { width: 1.5, height: 0.12, depth: 1.5 }, scene);
        body.position.y = 0.06;
        body.material = M.toaster;
        body.parent = pad;
        if (models) {
          // A chrome rim and a little lever at the side; it stays flat, so it's still a pad you walk onto (looks only).
          for (const [w, d, px, pz] of [[1.56, 0.06, 0, 0.75], [1.56, 0.06, 0, -0.75], [0.06, 1.56, 0.75, 0], [0.06, 1.56, -0.75, 0]]) {
            const rim = MeshBuilder.CreateBox('toasterRim', { width: w, height: 0.15, depth: d }, scene);
            rim.position.set(px, 0.075, pz);
            rim.material = M.handle;
            rim.parent = pad;
          }
          const lever = MeshBuilder.CreateBox('toasterLever', { width: 0.12, height: 0.14, depth: 0.3 }, scene);
          lever.position.set(0.68, 0.2, 0);
          lever.material = M.cookerLid;
          lever.parent = pad;
        }
        const plate = new TransformNode('toasterPlate', scene);
        plate.parent = pad;
        for (const dz of [-0.3, 0.3]) {
          const slot = MeshBuilder.CreateBox('toasterSlot', { width: 1.1, height: 0.04, depth: 0.22 }, scene);
          slot.position.set(0, 0.13, dz);
          slot.material = M.toasterGlow;
          slot.parent = plate;
        }
        const t = { pos: [x, base, z], popTime: 0, plate };
        toasters.push({
          pos: t.pos,
          cell: [col, vrow],
          pop() {
            t.popTime = 0.35;
          },
          _t: t,
        });
      }
    }
  }

  // Step 25: a theme's looks-only props (Santa's Toy Shop), merged with the rest.
  const decorations = (CONFIG.themes[theme] ?? {}).decorations && !preview ? buildDecorations(scene, level, { merge, cellHeight, cellSize: CS }) : [];

  // Merge static meshes that share a material: fewer draw calls on slow devices.
  for (const [material, meshes] of toMerge) {
    const merged = Mesh.MergeMeshes(meshes, true, true);
    merged.material = material;
    merged.parent = root;
    merged.isPickable = false;
    merged.freezeWorldMatrix();
  }

  // Exit door: a doorway frame with a panel on each side that faces a wall or
  // the outside. The panels always block (so you can't walk off the map); the
  // door glows once you have the recipe.
  const { exit } = level;
  const [ex, , ez] = cellCenter(exit.col, exit.row);
  const exitY = cellHeight(exit.col, exit.row, exit.layer);
  const exitCells = grids[exit.layer ?? 0].cells;
  const doorPanels = [];
  const sides = [
    [-1, 0, 0, 1], // [dRow, dCol, x dir, z dir]: north is +Z
    [1, 0, 0, -1],
    [0, -1, -1, 0],
    [0, 1, 1, 0],
  ];
  for (const [dr, dc, sx, sz] of sides) {
    const r = exit.row + dr;
    const c = exit.col + dc;
    const neighbor = r < 0 || c < 0 || r >= level.height || c >= level.width ? 'void' : exitCells[r][c];
    if (!['wall', 'void'].includes(neighbor)) continue;
    const px = ex + sx * (CS / 2 - 0.1);
    const pz = ez + sz * (CS / 2 - 0.1);
    const across = sx === 0 ? { width: CS, depth: 0.2 } : { width: 0.2, depth: CS };
    const panel = addBox('exitDoor', { ...across, height: 2.6 }, [px, exitY + 1.3, pz], M.doorClosed, { merge: false });
    doorPanels.push(panel);
    // Frame
    const fs = sx === 0 ? { width: 0.25, depth: 0.35 } : { width: 0.35, depth: 0.25 };
    for (const off of [-1, 1]) {
      const fx = px + (sx === 0 ? off * (CS / 2 - 0.12) : 0);
      const fz = pz + (sz === 0 ? off * (CS / 2 - 0.12) : 0);
      addBox('exitFrame', { ...fs, height: 2.9 }, [fx, exitY + 1.45, fz], M.wallTrim, { collide: false, merge: false });
    }
  }

  // Doors ('D'): a giant cabinet door that slides straight up into a strip
  // of wall above the doorway. The strip is always solid, so nothing gets
  // over a door. The door's collider moves with it, so a closed door blocks
  // movement, shots and sight, and an open one blocks nothing.
  const DR = CONFIG.doors;
  const passable = new Set(); // doors enemies can walk through right now (open ones)
  const doors = (level.doors ?? []).map(({ col, row, axis, lock = null, layer = 0 }) => {
    const [x, , z] = cellCenter(col, row);
    const y0 = cellHeight(col, row, layer);
    // A walk-in fridge's door is as tall as the fridge's own ceiling.
    const fridgeDoor = lookOn(col, row, layer) === 'cold';
    const h = Math.min(fridgeDoor ? HZ.fridge.ceilingHeight : DR.height, wallHeight - y0 - 1);
    const above = wallHeight - y0 - h;
    // (Built after the merge pass, so they hang off the level root: freed with the level.)
    addBox('doorLintel', { width: CS, height: above, depth: CS }, [x, y0 + h + above / 2, z], M.wall, { merge: false });
    addBox('doorTrim', { width: CS + 0.02, height: 0.4, depth: CS + 0.02 }, [x, y0 + h + 0.2, z], M.wallTrim, { collide: false, merge: false });
    const along = axis === 'x' ? { width: CS, depth: DR.thickness } : { width: DR.thickness, depth: CS };
    const node = new TransformNode(`door@${col},${row}`, scene);
    node.parent = root;
    node.position.set(x, y0 + h / 2, z);
    const part = (name, size, pos, material) => {
      const m = MeshBuilder.CreateBox(name, size, scene);
      m.material = material;
      m.parent = node;
      m.position.set(...pos);
      m.isPickable = false;
      return m;
    };
    part('doorPanel', { ...along, height: h }, [0, 0, 0], M.cabinetDoor);
    // Raised trim and a handle on both faces.
    const t = DR.thickness / 2 + 0.06;
    for (const s of [-1, 1]) {
      const off = axis === 'x' ? [0, 0, s * t] : [s * t, 0, 0];
      const flat = (w, d) => (axis === 'x' ? { width: w, depth: d } : { width: d, depth: w });
      // A locked door ('J' 'N' 'Q') has trim in its key's color and the key's cookie-cutter shape on it.
      const trim = lock ? cutterMaterial(scene, lock) : M.cabinet;
      part('doorTrim', { ...flat(CS - 0.3, 0.12), height: 0.25 }, [off[0], h / 2 - 0.4, off[2]], trim);
      part('doorTrim', { ...flat(CS - 0.3, 0.12), height: 0.25 }, [off[0], -h / 2 + 0.4, off[2]], trim);
      part('doorHandle', { ...flat(1.1, 0.2), height: 0.22 }, [off[0] * 1.5, -h / 2 + 1.3, off[2] * 1.5], M.handle);
      if (models) {
        // Raised side rails, so it reads as a framed cabinet door.
        for (const e of [-1, 1]) {
          const along2 = (CS / 2 - 0.25) * e;
          part('doorTrim', { ...flat(0.2, 0.12), height: h - 1 }, [off[0] + (axis === 'x' ? along2 : 0), 0, off[2] + (axis === 'z' ? along2 : 0)], trim);
        }
      }
      if (lock) {
        const stamp = makeCutter(scene, lock, `doorLock_${lock}`, { size: Math.min(CONFIG.keys.doorSize, CS - 0.4), strip: 0.14, depth: 0.12 });
        stamp.parent = node;
        stamp.position.set(off[0], -h / 2 + CONFIG.keys.doorStampHeight, off[2]); // about head height for a tiny you
        if (axis === 'z') stamp.rotation.y = Math.PI / 2;
      }
    }
    const half = [along.width / 2, h / 2, along.depth / 2];
    const box = makeBox([x - half[0], y0, z - half[2]], [x + half[0], y0 + h, z + half[2]]);
    box.moves = true; // doors slide: gumdrops don't stick to them
    colliders.push(box);
    // Fully open, the door's bottom reaches the top of the doorway (or as far
    // as the wall above it lets it).
    const slide = Math.min(h, wallHeight - y0 - h);
    let amount = 0;
    const key = (layer * level.height + row) * level.width + col; // (its spot, for pathfinding)
    return {
      col,
      row,
      layer,
      axis,
      lock,
      pos: [x, y0, z],
      floor: y0,
      height: h,
      /** The doorway's footprint, for "is anyone standing in it?". */
      min: [x - CS / 2, y0, z - CS / 2],
      max: [x + CS / 2, y0 + h, z + CS / 2],
      /** 0 = shut, 1 = all the way up. */
      get amount() {
        return amount;
      },
      setAmount(a) {
        amount = Math.min(1, Math.max(0, a));
        const dy = amount * slide;
        node.position.y = y0 + h / 2 + dy;
        box.min[1] = y0 + dy;
        box.max[1] = y0 + h + dy;
      },
      /** Whether enemy pathfinding may use this doorway. */
      setPassable(on) {
        if (on) passable.add(key);
        else passable.delete(key);
      },
    };
  });

  // Secret walls ('1'-'9'): a section of cabinet wall that sinks into the
  // floor when its secret opens. The hint: it's a shade off from the walls
  // around it and has a thin crack low down on each open face.
  const SE = CONFIG.secrets;
  // The same materials as the walls, so a shut secret wall can't be told apart.
  // Only the crack (hidden until the first shot) is its own.
  M.secretCrack ??= Object.assign(new StandardMaterial('secretCrackMat', scene), { diffuseColor: new Color3(...SE.crackColor), specularColor: new Color3(0, 0, 0) });
  const secretMats = { wall: M.wall, door: M.cabinetDoor, crack: M.secretCrack, stone: M.stone, backsplash: M.backsplash };
  const secrets = (level.secrets ?? []).map((sc) => {
    const cells = sc.cells.map(({ col, row, axis, layer = 0 }) => {
      const [x, , z] = cellCenter(col, row);
      const y0 = cellHeight(col, row, layer);
      const tall = wallHeight - y0;
      const node = new TransformNode(`secret${sc.n}@${col},${row}`, scene);
      node.parent = root; // (built at the origin, then merged and moved into place)
      const part = (size, pos, material, rotZ = 0) => {
        const m = MeshBuilder.CreateBox('secretPart', size, scene);
        m.material = material;
        m.parent = node;
        m.position.set(...pos);
        m.rotation.z = rotZ;
        m.isPickable = false;
        return m;
      };
      part({ width: CS, height: tall, depth: CS }, [0, tall / 2, 0], secretMats.wall);
      // Its two open faces get the same cabinets as the walls around it (in its own shade),
      // so the only hints are the shade and a crack low down.
      const faces = axis === 'x' ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
      for (const [dc, dr] of faces) {
        const ux = dc;
        const uz = -dr;
        const panel = (ya, yb, material, { width = CS * 0.86, out = 0.04, along = 0 } = {}) => {
          const size = ux !== 0 ? { width: out, height: yb - ya, depth: width } : { width, height: yb - ya, depth: out };
          const px = ux * (CS / 2 + out / 2) + (uz !== 0 ? along : 0);
          const pz = uz * (CS / 2 + out / 2) + (ux !== 0 ? along : 0);
          return part(size, [px, (ya + yb) / 2 - y0, pz], material);
        };
        const nh = sideHeightOn(col + dc, row + dr, layer);
        if (nh === Infinity) continue;
        if (layer) {
          // On a shelf: the same cabinets as the shelf walls (see above).
          panel(nh + 0.3, nh + counterTopY - 0.4, secretMats.door);
          panel(nh + counterTopY - 1.2, nh + counterTopY - 0.7, M.handle, { width: 0.8, out: 0.14 });
          panel(nh + counterTopY - 0.3, nh + counterTopY, secretMats.stone, { width: CS, out: 0.6 });
          const up0 = nh + counterTopY + 3.5;
          panel(nh + counterTopY, up0, secretMats.backsplash, { width: CS, out: 0.02 });
          if (up0 + 2 < wallHeight) panel(up0 + 0.2, Math.min(up0 + 7, wallHeight - 0.3), secretMats.door);
          wallTrim(panel, nh, up0 + 2 < wallHeight ? Math.min(up0 + 7, wallHeight - 0.3) : null);
        } else if (nh < counterTopY - 1) {
          panel(nh + 0.3, counterTopY - 0.4, secretMats.door);
          panel(counterTopY - 1.2, counterTopY - 0.7, M.handle, { width: 0.8, out: 0.14 });
          panel(counterTopY - 0.3, counterTopY, secretMats.stone, { width: CS, out: 0.6 });
        }
        if (!layer) {
          const upper0 = Math.max(nh, counterTopY) + 3.5;
          panel(Math.max(nh, counterTopY), upper0, secretMats.backsplash, { width: CS, out: 0.02 });
          if (upper0 + 2 < wallHeight) panel(upper0 + 0.2, Math.min(upper0 + 7, wallHeight - 0.3), secretMats.door);
          wallTrim(panel, nh < counterTopY - 1 ? nh : null, upper0 + 2 < wallHeight ? Math.min(upper0 + 7, wallHeight - 0.3) : null);
        }
        // The crack: three thin dark zigzag strokes near the floor, just proud of the face.
        const stroke = (a, y, len, tilt) => {
          const m = panel(nh + y - len / 2, nh + y + len / 2, secretMats.crack, { width: 0.05, out: 0.12, along: a });
          if (ux !== 0) m.rotation.x = tilt;
          else m.rotation.z = tilt;
        };
        stroke(-0.35, 0.75, 0.6, 0.5);
        stroke(-0.2, 1.25, 0.55, -0.45);
        stroke(-0.3, 1.7, 0.45, 0.35);
      }
      // One mesh per material, so a secret wall costs a handful of draw calls.
      const byMat = new Map();
      for (const m of node.getChildMeshes()) byMat.set(m.material, [...(byMat.get(m.material) ?? []), m]);
      let crack = null;
      for (const [material, group] of byMat) {
        const merged = group.length > 1 ? Mesh.MergeMeshes(group, true, true) : group[0];
        merged.parent = node;
        merged.isPickable = false;
        if (material === secretMats.crack) crack = merged;
      }
      crack?.setEnabled(false);
      node.position.set(x, y0, z);
      const box = makeBox([x - CS / 2, y0, z - CS / 2], [x + CS / 2, wallHeight, z + CS / 2]);
      box.moves = true; // secret walls sink: gumdrops don't stick to them
      colliders.push(box);
      return { col, row, layer, node, box, y0, tall, crack, pos: [x, y0, z] };
    });
    // The switch: a bottle cap set into the floor that sinks when you step on it.
    let sw = null;
    if (sc.switch) {
      const [x, , z] = cellCenter(sc.switch.col, sc.switch.row);
      const y = cellHeight(sc.switch.col, sc.switch.row, sc.switch.layer);
      M.bottleCap ??= Object.assign(new StandardMaterial('bottleCapMat', scene), { diffuseColor: new Color3(...SE.capColor), specularColor: new Color3(0.5, 0.5, 0.5) });
      const cap = MeshBuilder.CreateCylinder('secretSwitch', { diameter: SE.switchSize, height: 0.08, tessellation: 18 }, scene);
      cap.material = M.bottleCap;
      // The crimped rim: little teeth around the edge.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tooth = MeshBuilder.CreateBox('secretSwitchTooth', { width: 0.07, height: 0.1, depth: 0.07 }, scene);
        tooth.material = M.bottleCap;
        tooth.parent = cap;
        tooth.position.set(Math.cos(a) * SE.switchSize * 0.5, 0, Math.sin(a) * SE.switchSize * 0.5);
        tooth.rotation.y = -a;
        tooth.isPickable = false;
      }
      const capMesh = Mesh.MergeMeshes([cap, ...cap.getChildMeshes()], true, true);
      capMesh.parent = root;
      capMesh.position.set(x, y + 0.04, z);
      capMesh.isPickable = false;
      sw = {
        col: sc.switch.col,
        row: sc.switch.row,
        pos: [x, y, z],
        setPressed(on) {
          capMesh.position.y = y + (on ? -0.02 : 0.04);
        },
      };
    }
    let amount = 0;
    return {
      n: sc.n,
      ways: sc.ways,
      cells,
      switch: sw,
      /** Show (or hide) the crack, after the first shot. */
      setCracked(on) {
        for (const c of cells) c.crack?.setEnabled(on);
      },
      /** 0 = shut, 1 = sunk all the way into the floor. */
      get amount() {
        return amount;
      },
      setAmount(a) {
        amount = Math.min(1, Math.max(0, a));
        for (const c of cells) {
          c.node.setEnabled(amount < 1);
          if (c.layer) {
            // On a floating shelf it rises into the ceiling (there's no floor for it to sink into).
            c.node.position.y = c.y0 + amount * c.tall;
            c.box.min[1] = c.y0 + c.tall * amount;
          } else {
            c.node.position.y = c.y0 - amount * c.tall;
            c.box.max[1] = c.y0 + c.tall * (1 - amount);
          }
        }
      },
    };
  });

  // Recipe card: glowing, bobbing, spinning.
  const [rx, , rz] = cellCenter(level.recipe.col, level.recipe.row);
  const recipeY = cellHeight(level.recipe.col, level.recipe.row, level.recipe.layer);
  const recipe = new TransformNode('recipe', scene);
  recipe.parent = root;
  recipe.position.set(rx, recipeY + 1.2, rz);
  /** The simple card: a glowing card with ink lines. */
  function recipeSimple() {
    const card = MeshBuilder.CreateBox('recipeCard', { width: 0.6, height: 0.8, depth: 0.03 }, scene);
    card.material = M.recipe;
    card.parent = recipe;
    for (let i = 0; i < 4; i++) {
      const line = MeshBuilder.CreateBox('recipeLine', { width: 0.4 - (i % 2) * 0.1, height: 0.04, depth: 0.04 }, scene);
      line.position.set(-(i % 2) * 0.05, 0.22 - i * 0.14, 0);
      line.material = M.recipeInk;
      line.parent = recipe;
    }
  }
  /**
   * Models (Step 22 part 2b): the card on a little wooden stand, with a whisk
   * and a spoon beside it, all spinning together. Each glow material is one
   * merged mesh, so it glows the same as the simple card.
   */
  const PI2 = Math.PI / 2;
  const PI4 = Math.PI / 4;
  const onCard = (y) => -Math.sin(0.15) * y + 0.018; // just in front of the leaning card's face at height y
  const RECIPE_MODEL = [
    // The card, leaning back on its stand, with a folded corner, a title and ink lines.
    { shape: 'box', size: [0.6, 0.8, 0.03], rot: [-0.15, 0, 0], mat: 'recipe', name: 'recipeCard' },
    { shape: 'box', size: [0.12, 0.12, 0.031], rot: [-0.15, 0, PI4], pos: [0.27, 0.36, -0.055], mat: 'recipe' },
    { shape: 'box', size: [0.3, 0.06, 0.04], rot: [-0.15, 0, 0], pos: [0, 0.3, onCard(0.3)], mat: 'recipeInk' },
    ...[0, 1, 2, 3].map((i) => ({ shape: 'box', size: [0.4 - (i % 2) * 0.1, 0.03, 0.04], rot: [-0.15, 0, 0], pos: [-(i % 2) * 0.05, 0.17 - i * 0.12, onCard(0.17 - i * 0.12)], mat: 'recipeInk' })),
    // The stand: a base board and a back strut.
    { shape: 'box', size: [0.75, 0.06, 0.4], pos: [0, -0.46, -0.05], mat: 'recipeStand' },
    { shape: 'box', size: [0.06, 0.6, 0.04], rot: [0.3, 0, 0], pos: [0, -0.2, -0.15], mat: 'recipeStand' }, // (behind the card, holding it up)
    { shape: 'box', size: [0.7, 0.05, 0.05], pos: [0, -0.41, 0.06], mat: 'recipeStand' }, // the lip the card rests on
    // A whisk lying on the base, and a spoon.
    { shape: 'cylinder', size: [0.035, 0.18, 0.035], rot: [0, 0, PI2], pos: [-0.18, -0.4, 0.08], mat: 'recipeTool', tess: 8 },
    ...[0, 1, 2].map((i) => ({ shape: 'torus', size: [0.1, 0.008], rot: [i * 1.05, 0, PI2], scale: [1, 1.5, 1], pos: [-0.04, -0.4, 0.08], mat: 'recipeTool', tess: 10 })),
    { shape: 'cylinder', size: [0.02, 0.2, 0.02], rot: [0, 0.4, PI2], pos: [0.18, -0.42, 0.09], mat: 'recipeTool', tess: 6 },
    { shape: 'sphere', size: [0.08, 0.025, 0.06], rot: [0, 0.4, 0], pos: [0.3, -0.42, 0.04], mat: 'recipeTool', tess: 8 },
  ];
  // Santa's Toy Shop: Santa's list, a scroll rolled at both ends with names
  // and red ticks, a red bow, on a gold stand. Same card in the middle (the
  // same size, so it reads the same from far away).
  const LIST_MODEL = [
    { shape: 'box', size: [0.6, 0.8, 0.03], rot: [-0.15, 0, 0], mat: 'recipe', name: 'recipeCard' },
    ...[-1, 1].map((s) => ({ shape: 'cylinder', size: [0.08, 0.68, 0.08], rot: [0, 0, PI2], pos: [0, s * 0.395, -s * 0.06], mat: 'recipe', tess: 10 })),
    { shape: 'box', size: [0.34, 0.06, 0.04], rot: [-0.15, 0, 0], pos: [0, 0.27, onCard(0.27)], mat: 'recipeTool' }, // the title
    ...[0, 1, 2, 3, 4].map((i) => ({ shape: 'box', size: [0.3 - (i % 2) * 0.08, 0.025, 0.04], rot: [-0.15, 0, 0], pos: [0.04 - (i % 2) * 0.04, 0.16 - i * 0.09, onCard(0.16 - i * 0.09)], mat: 'recipeInk' })),
    ...[0, 1, 2, 3, 4].map((i) => ({ shape: 'box', size: [0.04, 0.04, 0.04], rot: [-0.15, 0, PI4], pos: [-0.2, 0.16 - i * 0.09, onCard(0.16 - i * 0.09)], mat: 'recipeTool' })), // ticks
    { shape: 'box', size: [0.75, 0.06, 0.4], pos: [0, -0.46, -0.05], mat: 'recipeStand' },
    { shape: 'box', size: [0.06, 0.6, 0.04], rot: [0.3, 0, 0], pos: [0, -0.2, -0.15], mat: 'recipeStand' },
    // A red bow on the bottom roll.
    ...[-1, 1].map((s) => ({ shape: 'torus', size: [0.11, 0.025], rot: [PI2, 0, s * 0.6], pos: [s * 0.06, -0.36, 0.11], mat: 'recipeTool', tess: 10 })),
    { shape: 'sphere', size: [0.05], pos: [0, -0.37, 0.12], mat: 'recipeTool', tess: 6 },
  ];
  function recipeModel() {
    const groups = new Map();
    try {
      for (const p of skinned ? LIST_MODEL : RECIPE_MODEL) {
        if (!groups.has(p.mat)) groups.set(p.mat, []);
        groups.get(p.mat).push(partMesh(scene, p));
      }
      for (const [mat, parts] of groups) {
        const m = Mesh.MergeMeshes(parts, true, true);
        m.name = mat === 'recipe' ? 'recipeCard' : `recipeModel_${mat}`;
        m.material = M[mat];
        m.isPickable = false;
        m.parent = recipe;
      }
    } catch (err) {
      for (const ps of groups.values()) for (const m of ps) if (!m.isDisposed()) m.dispose();
      throw err;
    }
  }
  let recipeLook = 'simple';
  let recipeFails = false; // its model wouldn't build: Simple from then on
  /** Build the card in the current Graphics look (Models falls back to Simple if it can't build). */
  function dressRecipe() {
    for (const c of recipe.getChildren()) c.dispose();
    if (getGraphics() === 'models' && !recipeFails) {
      try {
        recipeModel();
        recipeLook = 'models';
        return;
      } catch (err) {
        for (const c of recipe.getChildren()) c.dispose();
        recipeFails = true;
        console.warn("Doughm: the recipe card's model didn't build, so it uses the simple look.", err);
      }
    }
    recipeSimple();
    recipeLook = 'simple';
  }
  dressRecipe();
  let lastGraphics = getGraphics();
  const stopRecipeLook = onSettingsChange(() => {
    if (getGraphics() === lastGraphics) return;
    lastGraphics = getGraphics();
    dressRecipe();
  });

  // A glass dome over the recipe when a boss guards it: it lifts when the boss dies.
  let dome = null;
  let domeLift = 0;
  let domeOpen = true;
  if (level.things.some((t) => t.type === 'boss')) {
    dome = MeshBuilder.CreateSphere('recipeDome', { diameter: 2, segments: 16, slice: 0.5 }, scene);
    dome.material = M.dome;
    dome.parent = root;
    dome.position.set(rx, recipeY, rz);
    dome.isPickable = false;
    domeOpen = false;
  }

  // Checkpoints: flat pads that light up once used.
  const checkpoints = level.things
    .filter((t) => t.type === 'checkpoint')
    .map((t) => {
      const [x, , z] = cellCenter(t.col, t.row);
      const pad = MeshBuilder.CreateCylinder('checkpoint', { diameter: 1.6, height: 0.06, tessellation: 24 }, scene);
      const y = cellHeight(t.col, t.row, t.layer);
      pad.position.set(x, y + 0.03, z);
      pad.material = M.checkpoint;
      pad.parent = root;
      // Santa's Toy Shop: a star lamp on a thin gold post, lit when used (looks only: no collider).
      let star = null;
      if (skinned) {
        const post = MeshBuilder.CreateCylinder('starLampPost', { diameter: 0.08, height: 1.3, tessellation: 8 }, scene);
        post.position.set(x, y + 0.65, z);
        post.material = M.wallTrim; // (the merge pass has already run: parent it to the level)
        post.isPickable = false;
        post.parent = root;
        const tri = (a) => {
          const m = MeshBuilder.CreateCylinder('starLamp', { diameter: 0.55, height: 0.08, tessellation: 3 }, scene);
          m.rotation.set(Math.PI / 2, 0, a);
          m.bakeCurrentTransformIntoVertices();
          m.material = M.checkpoint; // (before merging, so no default material gets made)
          return m;
        };
        star = Mesh.MergeMeshes([tri(0), tri(Math.PI / 3)], true);
        star.name = 'starLamp';
        star.position.set(x, y + 1.45, z);
        star.material = M.checkpoint;
        star.isPickable = false;
        star.parent = root;
      }
      return {
        id: t.id,
        pos: [x, y, z],
        setActive(on) {
          pad.material = on ? M.checkpointOn : M.checkpoint;
          if (star) star.material = pad.material;
        },
      };
    });

  // Models: give every textured surface world texture coordinates, so the
  // textures repeat by size and line up across neighbors (a shut secret wall
  // matches the walls around it). Instances share their source's, so skip them.
  if (models) {
    for (const m of root.getChildMeshes(false)) {
      const size = m.material?.metadata?.worldUV;
      if (size && !m.sourceMesh && m.getTotalVertices() > 0) worldUV(m, size);
    }
  }

  // Who can move between which cells (enemy pathfinding uses this).
  // (The builder's 3D view has no enemies walking around, so it skips this.)
  // (Its own copy of the cells, so an opened secret wall can become floor for this run.)
  const navLevel = { ...level, cells: level.cells.map((r) => r.slice()), layers: layers.map((l) => ({ ...l, cells: l.cells.map((r) => r.slice()) })) };
  const nav = preview ? null : createNav(navLevel, { ...NAV_OPTIONS, doorOpen: (c, r) => passable.has(r * level.width + c) });

  // Start position and facing: look away from the exit.
  const [sx, , sz] = cellCenter(level.start.col, level.start.row);
  const startYaw = Math.atan2(sx - ex, sz - ez);

  let time = 0;
  return {
    level,
    /** Where the theme's looks-only props went: [{ col, row, kind, side }]. */
    decorations,
    /** The look the kitchen was built in ('models' or 'simple'): it changes on the next level load. */
    look: models ? 'models' : 'simple',
    /** The level's meshes that can get shadows: floors, shelves, counters and walls (never glows, flames or warnings). */
    shadowReceivers() {
      const glows = (m) => {
        const c = m.material?.emissiveColor;
        return !!c && c.r + c.g + c.b > 0.01;
      };
      return root.getChildMeshes(false).filter((m) => m.material && !glows(m) && !/warn|ring|flame|glow|mist|mark|lane/i.test(m.name));
    },
    colliders,
    nav,
    ladders,
    toasters,
    burners,
    ovens,
    mixers,
    cookers,
    doors,
    secrets,
    /** Enemies (and the flow field) can walk through secret `n` from now on. */
    openSecretForNav(n) {
      for (const c of secrets.find((s) => s.n === n)?.cells ?? []) (c.layer ? navLevel.layers[c.layer - 1].cells : navLevel.cells)[c.row][c.col] = 'floor';
    },
    vents,
    icicles,
    /** The looks name of the cell under (x, z) if it's a floor hazard ('cold', 'grease' or 'ice') at that height, else null. */
    floorLookAt(x, z, feet) {
      const [c, r] = cellOf(x, z);
      if (c < 0 || r < 0 || c >= level.width || r >= level.height) return null;
      // (On the map or the floating shelf you're standing on.)
      for (const g of grids) {
        if (g.k && g.cells[r][c] === 'void') continue;
        const look = lookOn(c, r, g.k);
        if (FLOOR_LOOKS.includes(look) && Math.abs(feet - cellHeight(c, r, g.k)) <= 0.5) return look;
      }
      return null;
    },
    wallHeight,
    cellHeight,
    /** Floor height of the cell under a world position (on the map, under any shelves). */
    heightAt(x, z) {
      const [c, r] = cellOf(x, z);
      return cellHeight(c, r);
    },
    start: { pos: [sx, cellHeight(level.start.col, level.start.row, level.start.layer), sz], yaw: startYaw },
    exit: {
      pos: [ex, exitY, ez],
      setOpen(open) {
        for (const p of doorPanels) p.material = open ? M.doorOpen : M.doorClosed;
      },
    },
    recipe: {
      pos: [rx, recipeY, rz],
      /** Which look the card is in ('models' or 'simple'), and its node (tests). */
      get look() {
        return recipeLook;
      },
      node: recipe,
      /** Rebuild the card's look (tests: `fail` makes its model fail to build). */
      restyle({ fail = false } = {}) {
        if (fail) recipeFails = true;
        const warn = console.warn;
        if (fail) console.warn = () => {};
        try {
          dressRecipe();
        } finally {
          console.warn = warn;
        }
      },
      setTaken(taken) {
        recipe.setEnabled(!taken);
      },
      /** Under its glass dome (while the boss lives) or free. */
      setLocked(locked) {
        domeOpen = !locked;
        if (!dome) return;
        domeLift = locked ? 0 : domeLift;
        dome.setEnabled(true);
        dome.position.y = recipeY;
      },
    },
    checkpoints,
    /** Per-frame animation. */
    animate(dt) {
      time += dt;
      recipe.rotation.y = time * 1.5;
      recipe.position.y = recipeY + 1.2 + Math.sin(time * 2.5) * 0.12;
      if (dome && domeOpen && dome.isEnabled()) {
        // The dome floats up and away.
        domeLift += dt;
        dome.position.y = recipeY + domeLift * 3;
        if (domeLift > 3) dome.setEnabled(false);
      }
      for (const { _t: t } of toasters) {
        // Pop: the glowing plate jumps up, then settles back.
        if (t.popTime > 0) t.popTime = Math.max(0, t.popTime - dt);
        const k = t.popTime / 0.35;
        t.plate.position.y = Math.sin(k * Math.PI) * 0.35;
      }
    },
    dispose() {
      stopRecipeLook();
      root.dispose(false, false); // keep shared materials
    },
  };
}
