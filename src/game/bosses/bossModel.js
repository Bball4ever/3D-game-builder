// Step 22: the bosses' Models look, built in code from a recipe like the
// enemies' (see src/game/looks/build.js). There's only one boss, so nothing is
// instanced: the parts of each moving part ("node": the body, the arm) are
// merged into one mesh with their colors baked in. Parts on a boss material
// (mat: 'crack', 'eye', 'icing'...) are merged per material instead, so the
// phase-2 glow still changes them. Parts marked `alone` stay their own mesh
// (the Burnt Loaf's cracks and the Fruitcake's drips grow in phase 2).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { partMesh, paint, FACE_COLORS } from '../looks/build.js';

/**
 * Build a boss model under `body`. `mats` holds the boss's own materials (by
 * name) and `look`, the shared white material the colors are baked under.
 * Returns { nodes, meshes, byMat, alone }: every mesh (for the hit flash),
 * the merged meshes per boss material, and the `alone` parts by tag.
 */
export function buildBossModel(scene, name, recipe, body, mats) {
  const nodes = { body };
  for (const [n, d] of Object.entries(recipe.nodes ?? {})) {
    const t = new TransformNode(`${name}_${n}`, scene);
    t.parent = body;
    if (d.pos) t.position.set(...d.pos);
    nodes[n] = t;
  }
  const table = { ...FACE_COLORS, ...recipe.colors };
  const groups = new Map();
  const meshes = [];
  const byMat = {};
  const alone = {};
  try {
    for (const p of recipe.parts) {
      const node = p.node ?? 'body';
      // An `alone` part keeps its place and turn as a transform (not baked), so
      // phase 2 can grow it around its own middle, like the simple look.
      const m = partMesh(scene, p.alone ? { ...p, pos: undefined, rot: undefined } : p);
      if (p.alone) {
        if (p.pos) m.position.set(...p.pos);
        if (p.rot) m.rotation.set(...p.rot);
        m.name = `${name}_${p.alone}`;
        m.material = mats[p.mat];
        m.parent = nodes[node];
        m.isPickable = false;
        meshes.push(m);
        (alone[p.alone] ??= []).push(m);
        continue;
      }
      if (!p.mat) {
        const color = table[p.slot];
        if (!color) throw new Error(`${name}: no color for slot ${p.slot}`);
        paint(m, color);
      }
      const key = `${node}:${p.mat ?? ''}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
    for (const [key, parts] of groups) {
      const [node, mat] = key.split(':');
      const merged = parts.length === 1 ? parts[0] : Mesh.MergeMeshes(parts, true, true);
      merged.name = `${name}_${node}_${mat || 'colors'}`;
      merged.isPickable = false;
      merged.material = mat ? mats[mat] : mats.look;
      merged.useVertexColors = !mat;
      merged.parent = nodes[node];
      meshes.push(merged);
      if (mat) (byMat[mat] ??= []).push(merged);
    }
  } catch (err) {
    for (const m of meshes) m.dispose();
    for (const ps of groups.values()) for (const m of ps) if (!m.isDisposed()) m.dispose();
    for (const [n, t] of Object.entries(nodes)) if (n !== 'body') t.dispose();
    throw err;
  }
  return { nodes, meshes, byMat, alone };
}

/** Angry boss eyebrows and a frown at the front (+z), on `slot` colors. */
export function bossFace({ at, s, brow = 'brow', mouth = 'mouth', mouthMat }) {
  const [x, y, z] = at;
  const parts = [];
  for (const side of [-1, 1]) {
    parts.push({ shape: 'box', size: [s * 0.55, s * 0.12, s * 0.12], pos: [x + side * s * 0.38, y + s * 0.42, z + 0.02], rot: [0, 0, side * 0.45], slot: brow });
  }
  const my = y - s * 0.75;
  const m = mouthMat ? { mat: mouthMat } : { slot: mouth };
  parts.push({ shape: 'box', size: [s * 0.55, s * 0.13, s * 0.12], pos: [x, my, z], ...m });
  for (const side of [-1, 1]) {
    // (each corner's outer end lower: a frown)
    parts.push({ shape: 'box', size: [s * 0.38, s * 0.13, s * 0.12], pos: [x + side * s * 0.42, my - s * 0.1, z - 0.02], rot: [0, 0, -side * 0.55], ...m });
  }
  return parts;
}
