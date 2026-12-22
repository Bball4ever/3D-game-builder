// Cookie cutters: the keys for locked doors ('j' 'n' 'q' open 'J' 'N' 'Q').
// A cutter is a thin metal strip bent into a shape: a red heart, a blue star
// or a yellow gingerbread man. The same outline is stamped on its doors.
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';

/** Outlines in the XY plane, about 1 unit across, centered on 0. */
function heart() {
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    pts.push([(16 * Math.sin(t) ** 3) / 33, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 33 + 0.06]);
  }
  return pts;
}

function star() {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.21 : 0.52;
    pts.push([Math.cos(a) * r, Math.sin(a) * r - 0.04]);
  }
  return pts;
}

function gingerbread() {
  const right = [
    [0.08, 0.2],
    [0.4, 0.15],
    [0.46, 0.08],
    [0.41, 0.0],
    [0.16, 0.01],
    [0.17, -0.17],
    [0.32, -0.46],
    [0.29, -0.54],
    [0.19, -0.54],
    [0.0, -0.26],
  ];
  const left = right
    .slice(0, -1)
    .reverse()
    .map(([x, y]) => [-x, y]);
  const head = [];
  for (let a = 240; a >= -60; a -= 30) head.push([Math.cos((a * Math.PI) / 180) * 0.17, 0.34 + Math.sin((a * Math.PI) / 180) * 0.17]);
  return [...right, ...left, ...head.slice(1, -1)];
}

const OUTLINES = { red: heart(), blue: star(), yellow: gingerbread() };

const materials = new WeakMap(); // scene -> { color: material }

/** The shiny colored metal for one key color. */
export function cutterMaterial(scene, color) {
  if (!materials.has(scene)) materials.set(scene, {});
  const cache = materials.get(scene);
  if (!cache[color]) {
    const [r, g, b] = CONFIG.keys.colors[color];
    const m = new StandardMaterial(`cutter_${color}`, scene);
    m.diffuseColor = new Color3(r, g, b);
    m.emissiveColor = new Color3(r * 0.45, g * 0.45, b * 0.45);
    m.specularColor = new Color3(1, 1, 1);
    m.specularPower = 24;
    m.backFaceCulling = false;
    cache[color] = m;
  }
  return cache[color];
}

/**
 * A cookie cutter mesh for `color`: its outline in the XY plane, `size` across,
 * made of strips `strip` thick and `depth` deep (along z). One merged mesh.
 */
export function makeCutter(scene, color, name, { size = 1, strip = 0.06, depth = 0.25 } = {}) {
  const pts = OUTLINES[color].map(([x, y]) => [x * size, y * size]);
  const parts = [];
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const box = MeshBuilder.CreateBox(name, { width: len + strip, height: strip, depth }, scene);
    box.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    box.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    parts.push(box);
  }
  const mesh = Mesh.MergeMeshes(parts, true);
  mesh.name = name;
  mesh.material = cutterMaterial(scene, color);
  mesh.isPickable = false;
  return mesh;
}
