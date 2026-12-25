// Step 25: Christmas props for a theme with `decorations: true` (Santa's
// Bakery). Presents, candy canes, little trees with lights, and stockings on
// the walls. They're looks only: no colliders, never pickable, and merged into
// the level's per-material meshes, so they cost a few draw calls in all.
//
// Where they go: floor cells on the main floor that touch a wall, picked by a
// fixed pattern (the same spots every time). Never on or near anything you
// need: not on a thing, not next to a door, ladder, ramp, stairs, toaster pad
// or secret wall, not under a floating shelf, and not within `clearance` cells
// of the start, exit or recipe.
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';

const KINDS = ['present', 'candyCane', 'tree', 'present', 'stocking'];
/** Cells next to which nothing is placed (you walk through, climb or open them). */
const KEEP_CLEAR = new Set(['door', 'ladder', 'ramp', 'stairs', 'toaster', 'secret', 'mixer', 'cooker']);
const SIDES = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const byScene = new WeakMap(); // scene -> materials
function materials(scene) {
  if (byScene.has(scene)) return byScene.get(scene);
  const mat = (name, color, glow) => {
    const m = new StandardMaterial(`deco_${name}`, scene);
    m.diffuseColor = new Color3(...color);
    m.specularColor = new Color3(0.08, 0.08, 0.08);
    if (glow) m.emissiveColor = new Color3(...glow);
    return m;
  };
  const M = {
    red: mat('red', [0.78, 0.12, 0.14]),
    green: mat('green', [0.12, 0.5, 0.24]),
    gold: mat('gold', [0.95, 0.76, 0.25], [0.3, 0.22, 0.05]),
    white: mat('white', [0.97, 0.96, 0.94]),
    trunk: mat('trunk', [0.42, 0.26, 0.14]),
    lights: mat('lights', [1, 0.85, 0.4], [0.95, 0.75, 0.35]),
  };
  byScene.set(scene, M);
  scene.onDisposeObservable.addOnce(() => byScene.delete(scene));
  return M;
}

/** The spots for a level: [{ col, row, kind, side: [dRow, dCol] toward the wall }]. Pure, for tests too. */
export function decorationSpots(level) {
  const { every, max, clearance } = CONFIG.decorations;
  const cells = level.cells;
  const at = (r, c) => (r >= 0 && c >= 0 && r < level.height && c < level.width ? cells[r][c] : 'wall');
  const taken = new Set(level.things.filter((t) => !t.layer).map((t) => `${t.col},${t.row}`));
  const keyPoints = [level.start, level.exit, level.recipe].filter(Boolean);
  const underShelf = (r, c) => (level.layers ?? []).some((l) => (l.cells?.[r]?.[c] ?? 'void') !== 'void');
  // Hazards a prop must not sit beside (Step 25): spouts and vents, belts and snow.
  const hazardCells = new Set(level.things.filter((t) => !t.layer && (t.type === 'spout' || t.type === 'vent')).map((t) => `${t.col},${t.row}`));
  const nearHazard = (r, c) => {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const look = level.looks?.[r + dr]?.[c + dc];
        if (hazardCells.has(`${c + dc},${r + dr}`) || look === 'belt' || look === 'snow') return true;
      }
    }
    return false;
  };
  const spots = [];
  for (let r = 0; r < level.height; r++) {
    for (let c = 0; c < level.width; c++) {
      if (spots.length >= max) return spots;
      if (at(r, c) !== 'floor' || taken.has(`${c},${r}`) || underShelf(r, c)) continue;
      if ((level.looks?.[r]?.[c] ?? 'counter') !== 'counter') continue; // (not on hazard floors)
      if (keyPoints.some((p) => Math.max(Math.abs(p.col - c), Math.abs(p.row - r)) <= clearance)) continue;
      const near = SIDES.map(([dr, dc]) => at(r + dr, c + dc));
      if (near.some((n) => KEEP_CLEAR.has(n)) || nearHazard(r, c)) continue;
      const wall = SIDES.findIndex(([dr, dc]) => at(r + dr, c + dc) === 'wall');
      if (wall < 0) continue;
      // A fixed pattern: about one wall-side cell in `every`.
      const h = (Math.imul(r + 1, 73856093) ^ Math.imul(c + 1, 19349663)) >>> 0;
      if (h % every !== 0) continue;
      spots.push({ col: c, row: r, kind: KINDS[(h >>> 8) % KINDS.length], side: SIDES[wall] });
    }
  }
  return spots;
}

/**
 * Build the props into the level. `merge(mesh, material)` hands a mesh to the
 * level's per-material merge; `cellHeight(col, row)` is the floor height.
 * Returns the spots used.
 */
export function buildDecorations(scene, level, { merge, cellHeight, cellSize }) {
  const M = materials(scene);
  const spots = decorationSpots(level);
  const k = CONFIG.decorations.scale;
  for (const s of spots) {
    const y = cellHeight(s.col, s.row);
    // Toward the wall: 0.4 of the way from the cell's middle to its wall side.
    const x = (s.col + 0.5) * cellSize + s.side[1] * cellSize * 0.2;
    const z = -(s.row + 0.5) * cellSize - s.side[0] * cellSize * 0.2;
    const n = `deco_${s.kind}_${s.col}_${s.row}`;
    // Each part is placed around the prop's foot (x, y, z), then the whole prop is scaled.
    const add = (mesh, mat, px, py, pz) => {
      mesh.position.set(x + (px - x) * k, y + (py - y) * k, z + (pz - z) * k);
      mesh.scaling.scaleInPlace(k);
      merge(mesh, mat);
    };
    if (s.kind === 'present') {
      const w = 0.45 + ((s.col + s.row) % 3) * 0.1;
      add(MeshBuilder.CreateBox(n, { width: w, height: w * 0.8, depth: w }, scene), (s.col + s.row) % 2 ? M.red : M.green, x, y + w * 0.4, z);
      add(MeshBuilder.CreateBox(`${n}_ribbon`, { width: w + 0.02, height: w * 0.82, depth: 0.08 }, scene), M.gold, x, y + w * 0.4, z);
      add(MeshBuilder.CreateBox(`${n}_ribbon2`, { width: 0.08, height: w * 0.82, depth: w + 0.02 }, scene), M.gold, x, y + w * 0.4, z);
    } else if (s.kind === 'candyCane') {
      for (let i = 0; i < 5; i++) {
        add(MeshBuilder.CreateCylinder(`${n}_${i}`, { diameter: 0.14, height: 0.24, tessellation: 8 }, scene), i % 2 ? M.white : M.red, x, y + 0.12 + i * 0.24, z);
      }
      const hook = MeshBuilder.CreateTorus(`${n}_hook`, { diameter: 0.3, thickness: 0.12, tessellation: 12 }, scene);
      hook.rotation.x = Math.PI / 2;
      add(hook, M.red, x + 0.15, y + 1.2, z);
    } else if (s.kind === 'tree') {
      add(MeshBuilder.CreateCylinder(`${n}_trunk`, { diameter: 0.18, height: 0.3, tessellation: 8 }, scene), M.trunk, x, y + 0.15, z);
      add(MeshBuilder.CreateCylinder(`${n}_low`, { diameterTop: 0.3, diameterBottom: 0.95, height: 0.7, tessellation: 10 }, scene), M.green, x, y + 0.6, z);
      add(MeshBuilder.CreateCylinder(`${n}_high`, { diameterTop: 0, diameterBottom: 0.65, height: 0.7, tessellation: 10 }, scene), M.green, x, y + 1.1, z);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rr = i % 2 ? 0.32 : 0.22;
        add(MeshBuilder.CreateSphere(`${n}_light${i}`, { diameter: 0.09, segments: 4 }, scene), M.lights, x + Math.cos(a) * rr, y + (i % 2 ? 0.55 : 1.05), z + Math.sin(a) * rr);
      }
      add(MeshBuilder.CreateSphere(`${n}_star`, { diameter: 0.18, segments: 4 }, scene), M.gold, x, y + 1.5, z);
    } else {
      // A stocking hung on the wall, 2 m up.
      const wx = (s.col + 0.5) * cellSize + s.side[1] * (cellSize * 0.5 - 0.08);
      const wz = -(s.row + 0.5) * cellSize - s.side[0] * (cellSize * 0.5 - 0.08);
      const hang = (mesh, mat, py) => {
        mesh.position.set(wx, py, wz);
        mesh.scaling.scaleInPlace(k);
        merge(mesh, mat);
      };
      hang(MeshBuilder.CreateBox(`${n}_leg`, { width: 0.3, height: 0.55, depth: 0.12 }, scene), M.red, y + 2.5);
      hang(MeshBuilder.CreateBox(`${n}_cuff`, { width: 0.34, height: 0.14, depth: 0.14 }, scene), M.white, y + 2.5 + 0.32 * k);
    }
  }
  return spots;
}
