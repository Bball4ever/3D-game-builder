// Step 22: enemy models built in code. A recipe is a list of simple parts
// (spheres, boxes, cylinders, rings, capsules), each tagged with a color slot
// and the moving part ("node") it belongs to. The parts of each node are
// merged into ONE hidden template mesh with the colors baked in, and every
// enemy of the type is an instance of those templates: about one draw call
// per moving part, however many enemies there are.
//
// Parts whose color changes per enemy (a Yeast Bomb turning pink, a Pretzel
// glowing) go into an "own" template instead: each enemy gets a clone of it
// with its own material, like the simple look's e.ownMat.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/instancedMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';

const OWN = 'own'; // the color slot for parts that get the enemy's own material
const isOwn = (slot) => slot.startsWith(OWN); // 'own', or another own part like the cookie's 'ownCrack'
const GLASS = 'glass'; // see-through parts: their own template on the see-through material

/** One simple part as a mesh, placed and turned (its vertices baked). */
export function partMesh(scene, p) {
  const [a, b, c] = p.size;
  const t = p.tess ?? 10; // low detail: these are small and there can be dozens
  let m;
  switch (p.shape) {
    case 'sphere':
      m = MeshBuilder.CreateSphere('part', { diameterX: a, diameterY: b ?? a, diameterZ: c ?? a, segments: Math.max(4, Math.round(t / 2)) }, scene);
      break;
    case 'box':
      m = MeshBuilder.CreateBox('part', { width: a, height: b, depth: c }, scene);
      break;
    case 'cylinder': // size: [bottom diameter, height, top diameter]
      m = MeshBuilder.CreateCylinder('part', { diameterBottom: a, height: b, diameterTop: c ?? a, tessellation: t }, scene);
      break;
    case 'torus': // size: [diameter, thickness]
      m = MeshBuilder.CreateTorus('part', { diameter: a, thickness: b, tessellation: t }, scene);
      break;
    case 'capsule': // size: [radius, height]
      m = MeshBuilder.CreateCapsule('part', { radius: a, height: b, tessellation: t, capSubdivisions: 2 }, scene);
      break;
    default:
      throw new Error(`unknown part shape ${p.shape}`);
  }
  if (p.scale) m.scaling.set(...p.scale);
  if (p.rot) m.rotation.set(...p.rot);
  if (p.pos) m.position.set(...p.pos);
  m.bakeCurrentTransformIntoVertices();
  return m;
}

/** Paint every vertex of a mesh one color. */
export function paint(mesh, [r, g, b]) {
  const n = mesh.getTotalVertices();
  const colors = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) colors.set([r, g, b, 1], i * 4);
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
}

/**
 * Cartoon face parts (eyes, pupils, angry brows and a frown or an "O" mouth),
 * at the front (+z) of a node. `at` is the middle between the eyes, `s` the size.
 */
export function faceParts({ node = 'body', at, s, mouth = 'frown', mouthDrop = 0.42, mouthZ }) {
  const [x, y, z] = at;
  const mz = mouthZ ?? z;
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push({ shape: 'sphere', size: [s * 0.3, s * 0.34, s * 0.16], pos: [x + side * s * 0.21, y, z], slot: 'eye', node, tess: 9 });
    parts.push({ shape: 'sphere', size: [s * 0.14, s * 0.16, s * 0.08], pos: [x + side * s * 0.18, y - s * 0.02, z + s * 0.07], slot: 'pupil', node, tess: 7 });
    // Angry brows: the inner ends lower.
    parts.push({ shape: 'box', size: [s * 0.3, s * 0.07, s * 0.06], pos: [x + side * s * 0.21, y + s * 0.23, z + s * 0.03], rot: [0, 0, side * 0.42], slot: 'brow', node });
  }
  const my = y - s * mouthDrop;
  if (mouth === 'o') {
    parts.push({ shape: 'torus', size: [s * 0.3, s * 0.08], pos: [x, my, mz], rot: [Math.PI / 2, 0, 0], slot: 'mouth', node, tess: 12 });
  } else {
    // A frown: a flat middle and two ends angled down.
    parts.push({ shape: 'box', size: [s * 0.2, s * 0.06, s * 0.06], pos: [x, my, mz], slot: 'mouth', node });
    for (const side of [-1, 1]) {
      // (each corner's outer end lower: a frown)
      parts.push({ shape: 'box', size: [s * 0.13, s * 0.06, s * 0.06], pos: [x + side * s * 0.14, my - s * 0.04, mz - s * 0.01], rot: [0, 0, -side * 0.6], slot: 'mouth', node });
    }
  }
  return parts;
}

/** The face slots every recipe's color table has. */
export const FACE_COLORS = { eye: [1, 1, 1], pupil: [0.08, 0.05, 0.04], brow: [0.25, 0.13, 0.06], mouth: [0.3, 0.08, 0.06] };

/**
 * Build one type's templates from its recipe and a color table (a holiday
 * skin passes a different table). Returns { nodes, templates, own, face, hat, dispose }.
 */
export function buildTemplates(scene, name, recipe, colors, material, { glass } = {}) {
  const table = { ...FACE_COLORS, ...recipe.colors, ...colors };
  const byNode = new Map();
  for (const p of recipe.parts) {
    const node = p.node ?? 'body';
    const key = isOwn(p.slot) || p.slot === GLASS ? `${node}:${p.slot}` : node;
    if (!byNode.has(key)) byNode.set(key, []);
    byNode.get(key).push(p);
  }
  const templates = {};
  const own = {};
  const made = [];
  try {
    for (const [key, parts] of byNode) {
      const meshes = parts.map((p) => {
        const m = partMesh(scene, p);
        const color = isOwn(p.slot) || p.slot === GLASS ? [1, 1, 1] : table[p.slot];
        if (!color) throw new Error(`${name}: no color for slot ${p.slot}`);
        paint(m, color);
        return m;
      });
      const merged = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true, true);
      merged.name = `look_${name}_${key}`;
      merged.isVisible = false; // only its instances (and clones) show
      merged.isPickable = false;
      const [node, slot] = key.split(':');
      const see = slot === GLASS;
      if (see && !glass) throw new Error(`${name}: no see-through material`);
      merged.material = see ? glass : material;
      merged.useVertexColors = !see;
      made.push(merged);
      if (slot && isOwn(slot)) {
        own[key] = { node, slot, mesh: merged };
      } else {
        // Each instance gets a tint (white = as built): hit flashes and blinks.
        merged.registerInstancedBuffer(VertexBuffer.ColorInstanceKind, 4);
        merged.instancedBuffers[VertexBuffer.ColorInstanceKind] = new Color4(1, 1, 1, 1);
        templates[see ? key : node] = merged;
      }
    }
  } catch (err) {
    for (const m of made) m.dispose();
    throw err;
  }
  const faceCount = recipe.parts.filter((p) => p.slot === 'eye').length;
  const mouthCount = recipe.parts.filter((p) => p.slot === 'mouth').length;
  return {
    nodes: recipe.nodes ?? {},
    templates,
    own,
    ownColor: recipe.ownColor,
    ownColors: recipe.ownColors ?? {},
    face: { eyes: faceCount, mouth: mouthCount > 0 },
    hat: recipe.hat,
    meshes: made,
    dispose() {
      for (const m of made) m.dispose();
    },
  };
}

/** A shared white material for every model (the colors are in the vertices). */
export function lookMaterial(scene) {
  const m = new StandardMaterial('lookMat', scene);
  m.diffuseColor = new Color3(1, 1, 1);
  m.specularColor = new Color3(0.08, 0.08, 0.08);
  return m;
}

/**
 * Put one enemy's model under `parent` (its motion node): a transform node per
 * moving part (named in the recipe, like e.tilt or e.wheel) and an instance
 * of each template, and a clone (with its own material) of each own part.
 * Returns { body, tints, ownMesh, ownMat, owns, nodes }: owns has every own
 * part by slot ({ mesh, mat }), ownMesh and ownMat are the main ('own') one.
 */
export function placeModel(scene, set, parent, typeName) {
  const nodes = {};
  const holders = [];
  const node = (n) => (n === 'body' ? parent : nodes[n]);
  for (const [n, d] of Object.entries(set.nodes)) {
    const t = new TransformNode(`${typeName}_${n}`, scene);
    if (d.pos) t.position.set(...d.pos);
    if (d.rot) t.rotation.set(...d.rot);
    if (d.scale) t.scaling.set(...d.scale);
    nodes[n] = t;
    holders.push([t, d.parent ?? 'body']);
  }
  for (const [t, p] of holders) t.parent = node(p);
  const tints = [];
  let body = null;
  for (const [key, tpl] of Object.entries(set.templates)) {
    const n = key.split(':')[0];
    const inst = tpl.createInstance(`${typeName}_${key}`);
    inst.isPickable = false;
    inst.instancedBuffers[VertexBuffer.ColorInstanceKind] = new Color4(1, 1, 1, 1);
    inst.parent = node(n);
    tints.push(inst);
    if (n === (set.bodyNode ?? 'body') || !body) body = inst;
  }
  const owns = {};
  for (const { node: n, slot, mesh: tpl } of Object.values(set.own)) {
    const mat = new StandardMaterial(`${typeName}_${slot}Mat`, scene);
    mat.diffuseColor = new Color3(...(slot === OWN ? set.ownColor : set.ownColors[slot]));
    mat.specularColor = new Color3(0.08, 0.08, 0.08);
    const mesh = tpl.clone(`${typeName}_${n}_${slot}`);
    mesh.isVisible = true;
    mesh.isPickable = false;
    mesh.material = mat;
    mesh.useVertexColors = true;
    mesh.parent = node(n);
    owns[slot] = { mesh, mat };
  }
  const main = owns[OWN];
  if (main) body = main.mesh; // the part a flash or blink shows on, like the simple look's body
  return { body, tints, ownMesh: main?.mesh ?? null, ownMat: main?.mat ?? null, owns, nodes };
}
