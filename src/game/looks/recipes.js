// Step 22: what each enemy's model is made of (see build.js). Every part is
// placed from the enemy's feet (y up, +z its front). Each model fits its hit
// box (a test checks), so what you see is what you hit.
//
// A recipe: parts (shape, size, pos, rot, scale, slot, node), colors (the
// color table that fills the slots; a holiday skin can swap it), nodes (the
// moving parts the warnings turn, like the Stale Loaf's tilt), an "own"
// color for parts whose color changes per enemy, and a hat spot (Step 24).
import { faceParts } from './build.js';

const PI = Math.PI;

const moldyDough = {
  colors: { dough: [0.92, 0.83, 0.64], mold: [0.5, 0.62, 0.42], moldDark: [0.36, 0.48, 0.3] },
  parts: [
    { shape: 'sphere', size: [1.12, 0.98, 1.12], pos: [0, 0.52, 0], slot: 'dough', tess: 16 },
    // Lumps: it's a lumpy dough ball.
    { shape: 'sphere', size: [0.45], pos: [0.36, 0.4, 0.18], slot: 'dough' },
    { shape: 'sphere', size: [0.42], pos: [-0.38, 0.36, 0.12], slot: 'dough' },
    { shape: 'sphere', size: [0.4], pos: [0.18, 0.74, -0.3], slot: 'dough' },
    { shape: 'sphere', size: [0.38], pos: [-0.24, 0.78, -0.2], slot: 'dough' },
    { shape: 'sphere', size: [0.42, 0.34, 0.42], pos: [0, 0.98, 0], slot: 'dough' },
    // Gray-green mold spots (sides, back and top: the face stays clear).
    { shape: 'sphere', size: [0.3, 0.2, 0.3], pos: [0.44, 0.62, -0.18], slot: 'mold', tess: 8 },
    { shape: 'sphere', size: [0.24, 0.16, 0.24], pos: [-0.46, 0.55, -0.12], slot: 'moldDark', tess: 8 },
    { shape: 'sphere', size: [0.28, 0.16, 0.28], pos: [0.1, 1.06, -0.12], slot: 'mold', tess: 8 },
    { shape: 'sphere', size: [0.22, 0.14, 0.22], pos: [-0.18, 0.36, -0.46], slot: 'moldDark', tess: 8 },
    { shape: 'sphere', size: [0.2, 0.14, 0.2], pos: [0.3, 0.3, 0.42], slot: 'mold', tess: 8 },
    ...faceParts({ at: [0, 0.66, 0.53], s: 0.5 }),
  ],
  hat: [0, 1.15, 0],
};

const crumbSpitter = {
  colors: { crust: [0.8, 0.52, 0.22], crustDark: [0.6, 0.36, 0.13], crustTop: [0.88, 0.64, 0.32], mouthIn: [0.2, 0.1, 0.06] },
  parts: [
    // An upright crusty bread roll.
    { shape: 'cylinder', size: [0.82, 1.1, 0.86], pos: [0, 0.6, 0], slot: 'crust', tess: 16 },
    { shape: 'sphere', size: [0.86, 0.78, 0.86], pos: [0, 1.15, 0], slot: 'crustTop', tess: 16 },
    { shape: 'cylinder', size: [0.82, 0.1, 0.8], pos: [0, 0.05, 0], slot: 'crustDark', tess: 16 },
    { shape: 'torus', size: [0.86, 0.06], pos: [0, 0.45, 0], slot: 'crustDark', tess: 16 },
    { shape: 'torus', size: [0.86, 0.06], pos: [0, 0.8, 0], slot: 'crustDark', tess: 16 },
    // Its round "O" mouth, where the crumbs come out (CONFIG.crumbSpitter.mouthHeight).
    { shape: 'cylinder', size: [0.2, 0.08, 0.2], pos: [0, 1.2, 0.4], rot: [PI / 2, 0, 0], slot: 'mouthIn', tess: 10 },
    ...faceParts({ at: [0, 1.38, 0.34], s: 0.42, mouth: 'o', mouthDrop: 0.43, mouthZ: 0.42 }),
  ],
  hat: [0, 1.54, 0],
};

const yeastBomb = {
  colors: {},
  ownColor: [0.97, 0.93, 0.82], // the same pale as the simple look: it turns pink as it swells
  parts: [
    { shape: 'sphere', size: [0.92, 0.85, 0.92], pos: [0, 0.45, 0], slot: 'own', tess: 16 },
    { shape: 'sphere', size: [0.26], pos: [0.15, 0.8, 0.1], slot: 'own' },
    { shape: 'sphere', size: [0.22], pos: [-0.2, 0.78, -0.05], slot: 'own' },
    { shape: 'sphere', size: [0.2], pos: [0.02, 0.84, -0.22], slot: 'own' },
    { shape: 'sphere', size: [0.16], pos: [-0.3, 0.62, 0.22], slot: 'own' },
    // A twisted dough knot on top.
    { shape: 'torus', size: [0.22, 0.08], pos: [0, 0.92, 0], rot: [0.5, 0, 0.3], slot: 'own', tess: 12 },
    { shape: 'torus', size: [0.18, 0.07], pos: [0, 0.93, 0], rot: [-0.4, 0, -0.5], slot: 'own', tess: 12 },
    ...faceParts({ at: [0, 0.48, 0.43], s: 0.44 }),
  ],
  hat: [0, 1, 0],
};

const LOAF_Z = 0.96; // the tilt's pivot sits at its back edge (like the simple look)
const staleLoaf = {
  colors: { crust: [0.55, 0.33, 0.14], top: [0.62, 0.38, 0.16], score: [0.86, 0.72, 0.5], crack: [0.3, 0.17, 0.06] },
  nodes: { tilt: { pos: [0, 0, -LOAF_Z] } },
  parts: [
    { shape: 'box', size: [1.5, 0.8, 1.5], pos: [0, 0.4, LOAF_Z], slot: 'crust', node: 'tilt' },
    // The rounded top along its length.
    { shape: 'cylinder', size: [1.5, 1.5, 1.5], scale: [1, 1, 0.55], rot: [PI / 2, 0, 0], pos: [0, 0.8, LOAF_Z], slot: 'top', node: 'tilt', tess: 18 },
    // Score marks across the top.
    ...[-0.42, 0, 0.42].map((z) => ({ shape: 'box', size: [0.85, 0.06, 0.13], pos: [0, 1.2, LOAF_Z + z], rot: [0, 0.5, 0], slot: 'score', node: 'tilt' })),
    // A cracked, dry crust: dark cracks down its sides.
    ...[
      [0.76, 0.5, -0.4, 0.3],
      [0.76, 0.35, 0.3, -0.4],
      [-0.76, 0.45, 0.1, 0.5],
      [-0.76, 0.3, -0.45, -0.2],
    ].map(([x, y, z, r]) => ({ shape: 'box', size: [0.03, 0.38, 0.05], pos: [x, y, LOAF_Z + z], rot: [r, 0, 0], slot: 'crack', node: 'tilt' })),
    ...faceParts({ node: 'tilt', at: [0, 0.56, LOAF_Z + 0.76], s: 0.56 }),
  ],
  hat: [0, 1.25, 0],
};

const SPRINKLE_COLORS = [
  [1, 0.4, 0.65],
  [0.36, 0.66, 1],
  [1, 0.88, 0.26],
  [0.46, 0.92, 0.46],
  [1, 1, 1],
];
const sprinkle = {
  colors: { candy: SPRINKLE_COLORS[0] },
  variants: SPRINKLE_COLORS.map((candy) => ({ candy })), // 5 colors, like the simple look
  parts: [
    { shape: 'capsule', size: [0.17, 0.44], rot: [0, 0, PI / 2], pos: [0, 0.19, 0], slot: 'candy', tess: 10 },
    ...faceParts({ at: [0, 0.22, 0.14], s: 0.18 }),
  ],
  hat: [0, 0.36, 0],
};

const creamPuff = {
  colors: { puff: [0.93, 0.78, 0.52], puffDark: [0.82, 0.62, 0.36], cream: [1, 0.98, 0.94] },
  parts: [
    { shape: 'sphere', size: [1, 0.6, 1], pos: [0, 0.38, 0], slot: 'puff', tess: 16 },
    // Puffy pastry bumps around it.
    ...[0, 1, 2, 3].map((i) => {
      const a = PI / 4 + (i * PI) / 2;
      return { shape: 'sphere', size: [0.36, 0.3, 0.36], pos: [Math.sin(a) * 0.32, 0.34, Math.cos(a) * 0.32], slot: 'puffDark' };
    }),
    // The cream: a ring and a swirl on top.
    { shape: 'torus', size: [0.62, 0.14], pos: [0, 0.66, 0], slot: 'cream', tess: 14 },
    { shape: 'cylinder', size: [0.55, 0.3, 0], pos: [0, 0.8, 0], slot: 'cream', tess: 10 },
    ...faceParts({ at: [0, 0.42, 0.47], s: 0.4 }),
  ],
  hat: [0, 0.95, 0],
};

const pretzelRoller = {
  colors: { salt: [1, 1, 1] },
  ownColor: [0.62, 0.33, 0.1], // its own material, so it can glow orange as it coils
  // A wheel standing on its edge that spins forward as it rolls.
  nodes: { wheel: { pos: [0, 0.55, 0] } },
  parts: [
    // A fat twisted ring (its hole faces the sides)...
    { shape: 'torus', size: [0.78, 0.3], scale: [1, 3, 1], rot: [0, 0, PI / 2], slot: 'own', node: 'wheel', tess: 20 },
    // ...and two crossing twists.
    ...[0.6, -0.6].map((a) => ({ shape: 'cylinder', size: [0.2, 0.78], scale: [3, 1, 1], rot: [a, 0, 0], slot: 'own', node: 'wheel', tess: 8 })),
    // Salt crystals.
    ...[
      [0.46, 0.33, 0.1],
      [0.46, -0.22, 0.3],
      [0.46, 0.05, -0.36],
      [-0.46, 0.25, -0.2],
      [-0.46, -0.3, 0.05],
      [0.2, 0.52, 0.08],
      [-0.15, -0.5, -0.12],
    ].map((pos) => ({ shape: 'box', size: [0.09, 0.09, 0.09], pos, rot: [0.5, 0.5, 0], slot: 'salt', node: 'wheel' })),
    // Its face stays put while the wheel spins under it.
    ...faceParts({ at: [0, 0.6, 0.55], s: 0.48 }),
  ],
  hat: [0, 1.1, 0],
};

const SHIELD_Y = 1.18; // the shield's hinge: under the face, so its eyes peek over
const waffleGuard = {
  colors: {
    pancake: [0.95, 0.8, 0.5],
    pancakeDark: [0.84, 0.62, 0.32],
    butter: [1, 0.92, 0.5],
    arm: [0.92, 0.75, 0.45],
    waffle: [0.88, 0.62, 0.26],
    waffleDark: [0.62, 0.38, 0.12],
  },
  nodes: { shield: { pos: [0, SHIELD_Y, 0.62] } },
  parts: [
    // A short stack of pancakes...
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ shape: 'cylinder', size: [1, 0.24, 0.98], pos: [0, 0.12 + i * 0.25, 0], slot: i % 2 ? 'pancakeDark' : 'pancake', tess: 18 })),
    { shape: 'box', size: [0.3, 0.1, 0.3], pos: [0, 1.5, 0], rot: [0, 0.4, 0], slot: 'butter' },
    // ...with arms reaching forward to hold the shield.
    ...[-1, 1].map((side) => ({ shape: 'cylinder', size: [0.14, 0.42], rot: [PI / 2, 0, 0], pos: [side * 0.42, 0.75, 0.38], slot: 'arm', tess: 8 })),
    // The waffle shield, hinged at its top: a grid of ridges.
    { shape: 'box', size: [1.3, 1.0, 0.12], pos: [0, -0.5, 0], slot: 'waffle', node: 'shield' },
    ...[-1, 0, 1].map((i) => ({ shape: 'box', size: [1.3, 0.05, 0.18], pos: [0, -0.5 + i * 0.27, 0], slot: 'waffleDark', node: 'shield' })),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => ({ shape: 'box', size: [0.05, 1.0, 0.18], pos: [i * 0.3, -0.5, 0], slot: 'waffleDark', node: 'shield' })),
    ...faceParts({ at: [0, 1.36, 0.5], s: 0.36 }),
  ],
  hat: [0, 1.56, 0],
};

// --- Step 22 part 1b --------------------------------------------------------

const JAR_H = 1.8;
const sourdoughStarter = {
  colors: { dough: [0.93, 0.89, 0.78], doughDark: [0.82, 0.76, 0.62], cloth: [0.86, 0.3, 0.26], clothDark: [0.66, 0.2, 0.17], string: [0.95, 0.9, 0.75] },
  // The lid rattles before each dough comes out (the behavior moves this node).
  nodes: { lid: { pos: [0, JAR_H * 0.86, 0] } },
  parts: [
    // A see-through glass jar (its own see-through material: the "glass" slot)...
    { shape: 'cylinder', size: [1.38, JAR_H * 0.8, 1.38], pos: [0, JAR_H * 0.4, 0], slot: 'glass', tess: 18 },
    // ...with bubbling dough inside.
    { shape: 'cylinder', size: [1.22, JAR_H * 0.55, 1.22], pos: [0, JAR_H * 0.3, 0], slot: 'dough', tess: 16 },
    { shape: 'sphere', size: [1.22, 0.3, 1.22], pos: [0, JAR_H * 0.57, 0], slot: 'dough', tess: 14 },
    ...[
      [0.3, 0.12, 0.28],
      [-0.32, -0.12, 0.24],
      [0.06, -0.38, 0.22],
      [-0.1, 0.34, 0.18],
    ].map(([x, z, d]) => ({ shape: 'sphere', size: [d], pos: [x, JAR_H * 0.6, z], slot: 'doughDark', tess: 8 })),
    // A cloth lid tied with string.
    { shape: 'cylinder', size: [1.5, 0.2, 1.4], pos: [0, 0, 0], slot: 'cloth', node: 'lid', tess: 18 },
    { shape: 'sphere', size: [1.36, 0.2, 1.36], pos: [0, 0.08, 0], slot: 'cloth', node: 'lid', tess: 14 },
    { shape: 'cylinder', size: [1.54, 0.12, 1.54], pos: [0, -0.14, 0], slot: 'clothDark', node: 'lid', tess: 18 },
    { shape: 'torus', size: [1.42, 0.05], pos: [0, -0.06, 0], slot: 'string', node: 'lid', tess: 18 },
    // Its face, on the front of the glass.
    ...faceParts({ at: [0, 0.95, 0.7], s: 0.6 }),
  ],
  hat: [0, JAR_H, 0],
};

const POP_W = 0.6;
const popcornKernel = {
  colors: { kernel: [0.88, 0.58, 0.14] },
  ownColor: [1, 0.86, 0.35], // its own material: yellow, turning white as it puffs up
  nodes: { hop: {} }, // its own little hop (the behavior moves this node)
  parts: [
    // A cluster of popcorn puffs...
    { shape: 'sphere', size: [POP_W * 0.78], pos: [0, POP_W * 0.42, 0], slot: 'own', node: 'hop', tess: 12 },
    ...[
      [0.3, 0.58, 0, 0.42],
      [-0.28, 0.55, 0.1, 0.42],
      [0, 0.75, -0.22, 0.4],
      [0.3, 0.3, 0.2, 0.34],
      [-0.2, 0.28, -0.25, 0.34],
      [0.06, 0.82, 0.12, 0.3],
    ].map(([x, y, z, d]) => ({ shape: 'sphere', size: [POP_W * d], pos: [x * POP_W, y * POP_W, z * POP_W], slot: 'own', node: 'hop', tess: 8 })),
    // ...around a golden kernel.
    { shape: 'sphere', size: [0.2, 0.14, 0.18], pos: [0, 0.08, 0.06], slot: 'kernel', node: 'hop', tess: 8 },
    ...faceParts({ node: 'hop', at: [0, 0.3, 0.29], s: 0.22 }),
  ],
  hat: [0, POP_W, 0],
};

const cinnamonSwirl = {
  colors: { roll: [0.62, 0.36, 0.18], rollDark: [0.42, 0.22, 0.1], icing: [1, 0.97, 0.92] },
  // The coil unrolls (stretches up) and spins as the warning.
  nodes: { coil: {} },
  parts: [
    // A cinnamon roll: rings getting smaller toward the top, around a core...
    { shape: 'cylinder', size: [0.8, 0.95, 0.46], pos: [0, 0.5, 0], slot: 'roll', node: 'coil', tess: 14 },
    ...[
      [0.72, 0.34, 0.19],
      [0.54, 0.3, 0.5],
      [0.34, 0.26, 0.77],
    ].map(([d, t, y]) => ({ shape: 'torus', size: [d, t], pos: [0, y, 0], slot: 'roll', node: 'coil', tess: 16 })),
    // ...with the swirl's dark line between the rings...
    ...[
      [0.64, 0.35],
      [0.44, 0.64],
    ].map(([d, y]) => ({ shape: 'torus', size: [d, 0.05], pos: [0, y, 0], slot: 'rollDark', node: 'coil', tess: 16 })),
    // ...and an icing drizzle on top.
    { shape: 'sphere', size: [0.4, 0.26, 0.4], pos: [0, 0.95, 0], slot: 'icing', node: 'coil', tess: 10 },
    ...[0, 1, 2].map((i) => ({ shape: 'box', size: [0.5 - i * 0.06, 0.05, 0.07], pos: [0, 0.97 - i * 0.02, 0], rot: [0, 0.6 + i * 1.1, 0], slot: 'icing', node: 'coil' })),
    ...[
      [0.42, 0.42, 0.24],
      [-0.4, 0.4, -0.26],
      [-0.12, 0.66, -0.36],
    ].map(([x, y, z]) => ({ shape: 'sphere', size: [0.1, 0.16, 0.1], pos: [x, y, z], slot: 'icing', node: 'coil', tess: 6 })),
    ...faceParts({ node: 'coil', at: [0, 0.58, 0.44], s: 0.38 }),
  ],
  hat: [0, 1.1, 0],
};

const SCOOP_W = 1.1;
const SCOOP_H = 1.5;
const iceCreamScoop = {
  colors: { cone: [0.85, 0.62, 0.32], coneDark: [0.64, 0.42, 0.18], scoop: [1, 0.72, 0.82], scoopDark: [0.92, 0.56, 0.7] },
  // The throwing arm pulls back before a throw (the behavior turns this node).
  nodes: { arm: { pos: [SCOOP_W * 0.42, SCOOP_H * 0.55, 0] } },
  parts: [
    // A waffle cone...
    { shape: 'cylinder', size: [0.12, SCOOP_H * 0.62, SCOOP_W * 0.84], pos: [0, SCOOP_H * 0.31, 0], slot: 'cone', tess: 12 },
    // ...with a criss-cross of ridges: rings around it and lines down it.
    ...[0.3, 0.5, 0.7].map((k) => ({ shape: 'torus', size: [0.12 + (SCOOP_W * 0.84 - 0.12) * k, 0.04], pos: [0, SCOOP_H * 0.62 * k, 0], slot: 'coneDark', tess: 12 })),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i * Math.PI) / 3;
      const lean = 0.55; // how far the cone's side leans out
      return { shape: 'box', size: [0.04, SCOOP_H * 0.68, 0.04], pos: [Math.sin(a) * 0.25, SCOOP_H * 0.33, Math.cos(a) * 0.25], rot: [Math.cos(a) * lean, 0, -Math.sin(a) * lean], slot: 'coneDark' };
    }),
    // ...a scoop on top, with drips.
    { shape: 'sphere', size: [SCOOP_W * 0.9, SCOOP_W * 0.82, SCOOP_W * 0.9], pos: [0, SCOOP_H * 0.68, 0], slot: 'scoop', tess: 14 },
    { shape: 'torus', size: [SCOOP_W * 0.82, 0.12], pos: [0, SCOOP_H * 0.6, 0], slot: 'scoopDark', tess: 14 },
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = 0.6 + (i * 2 * Math.PI) / 5;
      return { shape: 'sphere', size: [0.14, 0.24, 0.14], pos: [Math.sin(a) * 0.4, SCOOP_H * 0.54, Math.cos(a) * 0.4], slot: 'scoopDark', tess: 6 };
    }),
    // Its throwing arm, holding a scoop.
    { shape: 'cylinder', size: [0.1, 0.42], pos: [0, 0.21, 0], slot: 'cone', node: 'arm', tess: 6 },
    { shape: 'sphere', size: [0.28], pos: [0, 0.48, 0], slot: 'scoop', node: 'arm', tess: 8 },
    ...faceParts({ at: [0, SCOOP_H * 0.72, SCOOP_W * 0.42], s: 0.42 }),
  ],
  hat: [0, SCOOP_H, 0],
};

const JELLY_W = 1.3;
const JELLY_H = 1.1;
const jellyBouncer = {
  colors: { dough: [0.95, 0.68, 0.38], doughDark: [0.82, 0.52, 0.26], jam: [0.8, 0.1, 0.2], sugar: [1, 1, 1] },
  // Squashed and stretched as it bounces (the behavior scales this node).
  nodes: { squish: {} },
  parts: [
    // A sugared jelly donut...
    { shape: 'sphere', size: [JELLY_W, JELLY_H, JELLY_W], pos: [0, JELLY_H / 2, 0], slot: 'dough', node: 'squish', tess: 18 },
    { shape: 'torus', size: [JELLY_W * 0.86, 0.14], pos: [0, JELLY_H * 0.5, 0], slot: 'doughDark', node: 'squish', tess: 18 },
    // ...with a jam dot on its side...
    { shape: 'sphere', size: [0.3, 0.3, 0.14], pos: [JELLY_W * 0.42, JELLY_H * 0.62, JELLY_W * 0.22], rot: [0, 1.1, 0], slot: 'jam', node: 'squish', tess: 8 },
    // ...and sugar all over its top.
    ...[
      [0.25, 0.92, 0.1],
      [-0.2, 0.9, -0.2],
      [0.05, 0.96, 0.3],
      [-0.3, 0.8, 0.25],
      [0.32, 0.84, -0.25],
      [-0.05, 0.98, -0.05],
      [0.15, 0.94, -0.35],
      [-0.38, 0.86, -0.02],
    ].map(([x, y, z]) => ({ shape: 'box', size: [0.07, 0.07, 0.07], pos: [x * JELLY_W * 0.8, y * JELLY_H, z * JELLY_W * 0.8], rot: [0.6, 0.4, 0], slot: 'sugar', node: 'squish' })),
    ...faceParts({ node: 'squish', at: [0, JELLY_H * 0.56, JELLY_W * 0.47], s: 0.5 }),
  ],
  hat: [0, JELLY_H, 0],
};

const COOKIE_H = 0.9;
const fortuneCookie = {
  colors: { paper: [1, 1, 0.97], ink: [0.75, 0.15, 0.12] },
  ownColor: [0.93, 0.72, 0.38], // its own material (like the simple look)
  ownColors: { ownCrack: [0.25, 0.15, 0.05] }, // the crack: dark until it cracks, then it glows gold
  // It rolls at you: this node spins forward.
  nodes: { wheel: { pos: [0, COOKIE_H / 2, 0] } },
  parts: [
    // A folded cookie: two curved halves...
    ...[1, -1].map((side) => ({ shape: 'sphere', size: [0.94, COOKIE_H * 0.92, 0.5], pos: [side * 0.04, 0, side * 0.12], rot: [0, side * 0.35, 0], slot: 'own', node: 'wheel', tess: 14 })),
    { shape: 'torus', size: [0.58, 0.16], rot: [PI / 2, 0, 0], pos: [0, 0, 0], slot: 'own', node: 'wheel', tess: 14 },
    // ...with a paper slip sticking out...
    { shape: 'box', size: [0.5, 0.03, 0.16], pos: [0.32, 0.12, 0], rot: [0, 0, -0.35], slot: 'paper', node: 'wheel' },
    { shape: 'box', size: [0.16, 0.035, 0.03], pos: [0.36, 0.11, 0.07], rot: [0, 0, -0.35], slot: 'ink', node: 'wheel' },
    // ...and the crack along its fold.
    { shape: 'box', size: [0.06, COOKIE_H * 0.78, 0.5], slot: 'ownCrack', node: 'wheel' },
    // Its face stays put while it rolls.
    ...faceParts({ at: [0, COOKIE_H * 0.56, 0.42], s: 0.4 }),
  ],
  hat: [0, COOKIE_H, 0],
};

const cookieShard = {
  colors: { cookie: [0.85, 0.65, 0.4], chip: [0.3, 0.17, 0.08] },
  parts: [
    // A triangle of cookie, standing up, with chocolate chips.
    { shape: 'cylinder', size: [0.6, 0.5, 0.6], rot: [0, PI / 2, PI / 2], pos: [0, 0.2, 0], slot: 'cookie', tess: 3 },
    ...[
      [-0.14, 0.1],
      [0.14, 0.12],
      [0.02, 0.4],
      [0.06, 0.1],
    ].map(([x, y]) => ({ shape: 'sphere', size: [0.08], pos: [x, y, 0.27], slot: 'chip', tess: 6 })),
    ...faceParts({ at: [0, 0.27, 0.27], s: 0.2 }),
  ],
  hat: [0, 0.5, 0],
};

/** Every enemy's recipe. */
// Step 25 (Santa's Toy Shop): a wind-up toy mouse with a gold key on its back.
const windupMouse = {
  colors: { fur: [0.62, 0.62, 0.66], furDark: [0.48, 0.48, 0.52], pink: [0.95, 0.62, 0.68], key: [0.95, 0.76, 0.25] },
  // The key turns on its back (the behavior spins this node).
  nodes: { key: { pos: [0, 0.48, -0.12] } },
  parts: [
    { shape: 'sphere', size: [0.82, 0.52, 0.86], pos: [0, 0.28, -0.02], slot: 'fur', tess: 14 },
    { shape: 'sphere', size: [0.5, 0.42, 0.46], pos: [0, 0.36, 0.22], slot: 'fur', tess: 12 },
    { shape: 'sphere', size: [0.14], pos: [0, 0.33, 0.43], slot: 'pink', tess: 8 },
    // Round ears, pink inside.
    ...[-1, 1].flatMap((side) => [
      { shape: 'cylinder', size: [0.26, 0.04], pos: [side * 0.17, 0.56, 0.2], rot: [PI / 2, 0, 0], slot: 'fur', tess: 12 },
      { shape: 'cylinder', size: [0.17, 0.045], pos: [side * 0.17, 0.56, 0.215], rot: [PI / 2, 0, 0], slot: 'pink', tess: 10 },
    ]),
    // A curled tail and four little feet.
    { shape: 'torus', size: [0.28, 0.04], pos: [0, 0.2, -0.35], rot: [0, 0, PI / 2], slot: 'furDark', tess: 10 },
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => ({ shape: 'sphere', size: [0.14, 0.08, 0.18], pos: [sx * 0.22, 0.04, sz * 0.24], slot: 'pink', tess: 6 })),
    // The wind-up key: a stem and a standing ring.
    { shape: 'cylinder', size: [0.06, 0.08], pos: [0, 0.04, 0], slot: 'key', node: 'key', tess: 6 },
    { shape: 'torus', size: [0.18, 0.04], pos: [0, 0.15, 0], rot: [0, 0, PI / 2], slot: 'key', node: 'key', tess: 10 },
    ...faceParts({ at: [0, 0.44, 0.42], s: 0.28 }),
  ],
  hat: [0, 0.6, 0.22],
};

// Step 25: a toy snowman with a top hat, a scarf and a throwing arm.
const toySnowman = {
  colors: { snow: [0.97, 0.98, 1], snowShade: [0.86, 0.9, 0.96], hat: [0.1, 0.1, 0.12], band: [0.78, 0.1, 0.12], carrot: [1, 0.5, 0.1], coal: [0.12, 0.12, 0.14], scarf: [0.2, 0.5, 0.25], stick: [0.42, 0.27, 0.14] },
  // The throwing arm pulls back before a throw (the behavior turns this node).
  nodes: { arm: { pos: [0.48, 1.0, 0] } },
  parts: [
    { shape: 'sphere', size: [1.08, 1.0, 1.08], pos: [0, 0.5, 0], slot: 'snow', tess: 16 },
    { shape: 'sphere', size: [0.84, 0.76, 0.84], pos: [0, 1.08, 0], slot: 'snowShade', tess: 14 },
    { shape: 'sphere', size: [0.56], pos: [0, 1.42, 0], slot: 'snow', tess: 14 },
    // A top hat with a red band.
    { shape: 'cylinder', size: [0.5, 0.04], pos: [0, 1.66, 0], slot: 'hat', tess: 14 },
    { shape: 'cylinder', size: [0.34, 0.22], pos: [0, 1.78, 0], slot: 'hat', tess: 12 },
    { shape: 'cylinder', size: [0.35, 0.05], pos: [0, 1.7, 0], slot: 'band', tess: 12 },
    // A carrot nose, coal buttons and a green scarf.
    { shape: 'cylinder', size: [0.1, 0.26, 0], pos: [0, 1.4, 0.38], rot: [PI / 2, 0, 0], slot: 'carrot', tess: 8 },
    ...[0.95, 1.1, 1.25].map((y) => ({ shape: 'sphere', size: [0.08], pos: [0, y, 0.41], slot: 'coal', tess: 6 })),
    { shape: 'torus', size: [0.6, 0.1], pos: [0, 1.22, 0], slot: 'scarf', tess: 14 },
    // A stick arm on the other side, and the throwing arm with its snowball.
    { shape: 'cylinder', size: [0.06, 0.42], pos: [-0.42, 1.12, 0], rot: [0, 0, 0.9], slot: 'stick', tess: 5 },
    { shape: 'cylinder', size: [0.06, 0.42], pos: [0, 0.21, 0], slot: 'stick', node: 'arm', tess: 5 },
    { shape: 'sphere', size: [0.26], pos: [0, 0.46, 0], slot: 'snow', node: 'arm', tess: 8 },
    ...faceParts({ at: [0, 1.5, 0.25], s: 0.3 }),
  ],
  hat: [0, 1.9, 0],
};

export const RECIPES = {
  moldyDough,
  crumbSpitter,
  yeastBomb,
  staleLoaf,
  sprinkle,
  creamPuff,
  pretzelRoller,
  waffleGuard,
  sourdoughStarter,
  popcornKernel,
  cinnamonSwirl,
  iceCreamScoop,
  jellyBouncer,
  fortuneCookie,
  cookieShard,
  windupMouse,
  toySnowman,
};
