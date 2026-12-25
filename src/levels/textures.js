// Step 22 part 3a: the kitchen's textures in the Models look, drawn in code
// once per scene and theme (at most 128 px each), with mipmaps so floors don't
// shimmer far away. Most are drawn in grays and tinted by the material's own
// color, so the same wood reads as warm cabinets in the kitchen and as steel in
// the freezer. Surfaces get their texture coordinates from their place in the
// world (see worldUV), so neighbors line up with no seam: a shut secret wall
// can't be told from the walls around it.
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CONFIG } from '../config.js';

const SIZE = CONFIG.level.textureSize; // px (128 at most)
const cache = new WeakMap(); // scene -> Map(theme -> textures)
/** (Tests: `failKitchen` makes the Models kitchen fail to build, to check it falls back to Simple.) */
export const kitchenTest = { failKitchen: false };

/** A small seeded random, so every texture looks the same every time it's drawn. */
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function texture(scene, name, draw) {
  const tex = new DynamicTexture(name, { width: SIZE, height: SIZE }, scene, true); // (true: mipmaps)
  const ctx = tex.getContext();
  draw(ctx, SIZE);
  tex.update();
  tex.wrapU = tex.wrapV = 1; // wrap
  return tex;
}

const DRAW = {
  /** Checkered floor tiles with grout lines, in the theme's two tile colors (2 × 2 tiles per repeat). */
  tile(ctx, n, [light, dark]) {
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, n, n);
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, n / 2, n / 2);
    ctx.fillRect(n / 2, n / 2, n / 2, n / 2);
    // A soft shine on each tile, then the grout.
    const rnd = random(7);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.03 + rnd() * 0.04})`;
      ctx.fillRect(rnd() * n, rnd() * n, 2 + rnd() * 6, 1);
    }
    ctx.fillStyle = 'rgba(40,35,30,0.45)';
    for (const p of [0, n / 2]) {
      ctx.fillRect(p, 0, 2, n);
      ctx.fillRect(0, p, n, 2);
    }
  },
  /** Wood grain: wavy light and dark stripes running across. */
  wood(ctx, n) {
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(0, 0, n, n);
    const rnd = random(11);
    for (let i = 0; i < 26; i++) {
      const y = rnd() * n;
      const shade = 150 + Math.floor(rnd() * 70);
      ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.55)`;
      ctx.lineWidth = 1 + rnd() * 2.5;
      ctx.beginPath();
      const w = 1 + rnd() * 3;
      for (let x = 0; x <= n; x += 8) ctx.lineTo(x, y + Math.sin((x / n) * Math.PI * 2 * 2 + i) * w);
      ctx.stroke();
    }
    // A knot or two.
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = 'rgba(120,120,120,0.4)';
      ctx.beginPath();
      ctx.ellipse(rnd() * n, rnd() * n, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  /** Brushed steel: fine light and dark lines. */
  steel(ctx, n) {
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, n, n);
    const rnd = random(23);
    for (let i = 0; i < 160; i++) {
      const c = 190 + Math.floor(rnd() * 65);
      ctx.fillStyle = `rgba(${c},${c},${c},0.5)`;
      ctx.fillRect(rnd() * n, rnd() * n, 10 + rnd() * 40, 1);
    }
  },
  /** Countertop speckle: a light stone with small dark and light flecks. */
  speckle(ctx, n) {
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(0, 0, n, n);
    const rnd = random(31);
    for (let i = 0; i < 220; i++) {
      const c = rnd() < 0.5 ? 175 + Math.floor(rnd() * 40) : 248;
      ctx.fillStyle = `rgb(${c},${c},${c})`;
      const s = 1 + rnd() * 1.5;
      ctx.fillRect(rnd() * n, rnd() * n, s, s);
    }
  },
  /** Frost: soft white patches and fine crystal lines. */
  frost(ctx, n) {
    ctx.fillStyle = '#e8eef2';
    ctx.fillRect(0, 0, n, n);
    const rnd = random(43);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.3})`;
      ctx.beginPath();
      ctx.arc(rnd() * n, rnd() * n, 4 + rnd() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 30; i++) {
      const x = rnd() * n;
      const y = rnd() * n;
      const a = rnd() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
      ctx.stroke();
    }
  },
};

/** The textures for a theme in this scene: { tile, wood, steel, speckle, frost }, made once and shared. */
export function kitchenTextures(scene, theme) {
  if (kitchenTest.failKitchen) throw new Error('forced to fail (test)');
  let byTheme = cache.get(scene);
  if (!byTheme) {
    byTheme = new Map();
    cache.set(scene, byTheme);
    scene.onDisposeObservable.addOnce(() => cache.delete(scene));
  }
  if (byTheme.has(theme)) return byTheme.get(theme);
  const look = CONFIG.themes[theme] ?? CONFIG.themes.kitchen;
  const set = {};
  for (const [name, draw] of Object.entries(DRAW)) set[name] = texture(scene, `kitchen_${name}_${theme}`, (ctx, n) => draw(ctx, n, look.tiles ?? ['#f2ece0', '#4a5a6a']));
  byTheme.set(theme, set);
  return set;
}

/** Throw away a theme's textures in this scene (a skin you left: Chromebook speed). */
export function releaseTextures(scene, theme) {
  const byTheme = cache.get(scene);
  const set = byTheme?.get(theme);
  if (!set) return;
  for (const t of Object.values(set)) t.dispose();
  byTheme.delete(theme);
}

/**
 * Give a mesh texture coordinates from where its surfaces are in the world,
 * one repeat every `size` m, so touching pieces line up (no seams). Each face
 * uses the two world axes it lies along. Call it once the mesh is placed.
 */
export function worldUV(mesh, size) {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const nor = mesh.getVerticesData(VertexBuffer.NormalKind);
  if (!pos || !nor) return;
  const wm = mesh.computeWorldMatrix(true);
  const uv = new Float32Array((pos.length / 3) * 2);
  const p = new Vector3();
  const n = new Vector3();
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
    Vector3.TransformCoordinatesFromFloatsToRef(pos[i], pos[i + 1], pos[i + 2], wm, p);
    Vector3.TransformNormalFromFloatsToRef(nor[i], nor[i + 1], nor[i + 2], wm, n);
    const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    if (ay >= ax && ay >= az) {
      uv[j] = p.x / size;
      uv[j + 1] = p.z / size;
    } else if (ax >= az) {
      uv[j] = p.z / size;
      uv[j + 1] = p.y / size;
    } else {
      uv[j] = p.x / size;
      uv[j + 1] = p.y / size;
    }
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uv);
}
