// Step 22 part 2: what each gun, the oven mitts and the rolling pin are made
// of in the Models look (see build.js for how a recipe becomes a mesh). Parts
// are placed in the gun's own space: +z is the barrel, y is up, in meters,
// fitting the same space as the gun's simple look (a test checks).
//
// A gun recipe: parts, colors (its color table; a holiday skin can swap it),
// nodes (moving parts: the whisk's head, the frosting bag), muzzle (where the
// flash goes: the barrel tip), grip (where the right mitt holds it) and front
// (where the left mitt holds a two-handed gun).

const PI = Math.PI;
const X = [PI / 2, 0, 0]; // lay a cylinder or capsule along the barrel

/** The colors every gun can use (a gun's own table can add or change them). */
const BASE = {
  crust: [0.78, 0.5, 0.2],
  crustDark: [0.55, 0.32, 0.12],
  crumb: [0.96, 0.85, 0.6],
  grip: [0.45, 0.28, 0.16],
  metal: [0.32, 0.33, 0.36],
  chrome: [0.82, 0.84, 0.88],
  cream: [0.98, 0.93, 0.82],
  pink: [0.95, 0.55, 0.7],
  wood: [0.72, 0.5, 0.3],
  woodDark: [0.5, 0.32, 0.17],
};

const grip = (z = -0.045, y = -0.08, slot = 'grip') => ({ shape: 'box', size: [0.046, 0.1, 0.056], pos: [0, y, z], rot: [-0.18, 0, 0], slot });

const pistol = {
  colors: { seed: [0.95, 0.9, 0.7] },
  parts: [
    // A bread-roll blaster...
    { shape: 'capsule', size: [0.028, 0.2], rot: X, pos: [0, 0, 0.03], slot: 'crust', tess: 12 },
    ...[-0.03, 0.02, 0.07].map((z) => ({ shape: 'box', size: [0.05, 0.006, 0.012], pos: [0, 0.027, z], rot: [0, 0.5, 0], slot: 'crustDark' })),
    ...[
      [0.012, 0.0],
      [-0.012, 0.045],
      [0.008, 0.09],
    ].map(([x, z]) => ({ shape: 'sphere', size: [0.008, 0.005, 0.012], pos: [x, 0.029, z], slot: 'seed', tess: 4 })),
    // ...with a breadstick barrel and a crust-brown grip.
    { shape: 'cylinder', size: [0.022, 0.1, 0.02], rot: X, pos: [0, 0.004, 0.16], slot: 'crumb', tess: 8 },
    grip(-0.045, -0.075, 'crustDark'),
  ],
  muzzle: [0, 0.004, 0.215],
  grip: [0, -0.07, -0.045],
};

const shotgun = {
  colors: { wafer: [0.94, 0.78, 0.5], waferDark: [0.78, 0.58, 0.3], loaf: [0.95, 0.55, 0.7], s1: [0.3, 0.6, 1], s2: [1, 0.85, 0.2], s3: [0.4, 0.9, 0.4] },
  parts: [
    // A loaf stock...
    { shape: 'box', size: [0.088, 0.07, 0.24], pos: [0, -0.005, 0.0], slot: 'loaf' },
    { shape: 'cylinder', size: [0.088, 0.24, 0.088], scale: [1, 1, 0.5], rot: X, pos: [0, 0.03, 0.0], slot: 'loaf', tess: 12 },
    // ...two rolled wafer barrels side by side, with sprinkles on top...
    ...[-1, 1].map((side) => ({ shape: 'cylinder', size: [0.04, 0.22, 0.04], rot: X, pos: [side * 0.022, 0.01, 0.2], slot: 'wafer', tess: 10 })),
    ...[-1, 1].map((side) => ({ shape: 'torus', size: [0.04, 0.008], rot: X, pos: [side * 0.022, 0.01, 0.31], slot: 'waferDark', tess: 10 })),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ shape: 'box', size: [0.009, 0.009, 0.026], pos: [((i % 4) - 1.5) * 0.02, 0.06, -0.08 + Math.floor(i / 4) * 0.07 + (i % 2) * 0.02], rot: [0, i * 0.8, 0], slot: `s${(i % 3) + 1}` })),
    // ...a pump and a grip.
    { shape: 'box', size: [0.07, 0.035, 0.08], pos: [0, -0.04, 0.16], slot: 'waferDark' },
    grip(-0.07, -0.09),
  ],
  muzzle: [0, 0.01, 0.32],
  grip: [0, -0.085, -0.07],
  front: [0, -0.06, 0.16],
};

const whisk = {
  colors: { wire: [0.8, 0.82, 0.86], handle: [0.55, 0.3, 0.55] },
  nodes: { spin: { pos: [0, 0.005, 0.12] } }, // the wire head spins while you fire
  parts: [
    // A whisk-headed blaster: a handle body...
    { shape: 'capsule', size: [0.022, 0.18], rot: X, pos: [0, 0, -0.01], slot: 'handle', tess: 10 },
    { shape: 'cylinder', size: [0.03, 0.04, 0.026], rot: X, pos: [0, 0, 0.1], slot: 'chrome', tess: 10 },
    // ...and wire loops at the front.
    // (each loop stands along the barrel, turned a quarter more around it; the head spins around the barrel)
    ...[0, 1, 2, 3].map((i) => ({ shape: 'torus', size: [0.1, 0.005], scale: [1, 1, 1.4], rot: [0, 0, PI / 2], pos: [0, 0, 0.07], slot: 'wire', node: 'spin', tess: 14 })).map((p, i) => ({ ...p, rot: [0, 0, PI / 2 + (i * PI) / 4] })),
    grip(-0.05, -0.07, 'handle'),
  ],
  muzzle: [0, 0.005, 0.25],
  grip: [0, -0.065, -0.05],
};

const baguette = {
  colors: { board: [0.82, 0.62, 0.4], boardDark: [0.6, 0.42, 0.24] },
  parts: [
    // A long baguette barrel with score marks...
    { shape: 'capsule', size: [0.045, 0.48], rot: X, pos: [0, 0.015, 0.15], slot: 'crust', tess: 12 },
    ...[0.02, 0.11, 0.2, 0.29].map((z) => ({ shape: 'box', size: [0.05, 0.008, 0.02], pos: [0, 0.058, z], rot: [0, 0.6, 0], slot: 'crumb' })),
    { shape: 'cylinder', size: [0.07, 0.02, 0.07], rot: X, pos: [0, 0.015, 0.385], slot: 'crumb', tess: 12 }, // the open end
    // ...on a cutting-board stock.
    { shape: 'box', size: [0.06, 0.03, 0.16], pos: [0, -0.04, -0.03], slot: 'board' },
    { shape: 'cylinder', size: [0.012, 0.031, 0.012], pos: [0, -0.04, -0.09], slot: 'boardDark', tess: 6 }, // its hanging hole
    grip(-0.02, -0.085, 'boardDark'),
  ],
  muzzle: [0, 0.015, 0.4],
  grip: [0, -0.08, -0.02],
  front: [0, -0.03, 0.22],
};

const frosting = {
  colors: { tank: [0.55, 0.8, 1], tankDark: [0.35, 0.6, 0.9], icing: [1, 0.97, 0.94] },
  nodes: { bag: { pos: [0, 0.01, 0.04] } }, // the tank squeezes while you fire
  parts: [
    // A frosting tank with bands...
    { shape: 'cylinder', size: [0.088, 0.22, 0.088], rot: X, slot: 'tank', node: 'bag', tess: 14 },
    ...[-0.07, 0.07].map((z) => ({ shape: 'torus', size: [0.09, 0.008], rot: X, pos: [0, 0, z], slot: 'tankDark', node: 'bag', tess: 14 })),
    { shape: 'sphere', size: [0.05, 0.03, 0.05], pos: [0, 0.05, 0.0], slot: 'icing', node: 'bag', tess: 8 }, // a swirl on top
    // ...and an icing nozzle.
    { shape: 'cylinder', size: [0.06, 0.1, 0.03], rot: X, pos: [0, 0.01, 0.2], slot: 'chrome', tess: 8 },
    { shape: 'cylinder', size: [0.034, 0.03, 0.04], rot: X, pos: [0, 0.01, 0.26], slot: 'chrome', tess: 8 }, // a star tip
    grip(-0.03, -0.09),
  ],
  muzzle: [0, 0.01, 0.28],
  grip: [0, -0.085, -0.03],
};

const sniper = {
  colors: { bag: [0.98, 0.93, 0.82], bagDark: [0.9, 0.82, 0.68], tie: [0.95, 0.55, 0.7], cup: [0.82, 0.84, 0.88] },
  parts: [
    // A long piping bag...
    { shape: 'cylinder', size: [0.084, 0.48, 0.028], rot: X, pos: [0, 0, 0.16], slot: 'bag', tess: 12 },
    ...[0.02, 0.14, 0.26].map((z, i) => ({ shape: 'torus', size: [0.076 - i * 0.018, 0.005], rot: X, pos: [0, 0, z], slot: 'bagDark', tess: 12 })),
    { shape: 'cylinder', size: [0.09, 0.03, 0.09], rot: X, pos: [0, 0, -0.07], slot: 'tie', tess: 12 }, // twist tie
    { shape: 'cylinder', size: [0.03, 0.07, 0.01], rot: X, pos: [0, 0, 0.43], slot: 'metal', tess: 8 }, // metal tip
    // ...with a measuring-cup scope.
    { shape: 'cylinder', size: [0.034, 0.16, 0.034], rot: X, pos: [0, 0.07, 0.08], slot: 'cup', tess: 10 },
    { shape: 'cylinder', size: [0.05, 0.03, 0.05], rot: X, pos: [0, 0.07, 0.17], slot: 'cup', tess: 10 },
    { shape: 'box', size: [0.008, 0.03, 0.02], pos: [0.028, 0.08, 0.17], slot: 'cup' }, // its little handle
    ...[0.03, 0.08, 0.13].map((z) => ({ shape: 'box', size: [0.036, 0.004, 0.004], pos: [0, 0.088, z], slot: 'metal' })), // measuring lines
    grip(-0.04, -0.09, 'grip'),
  ],
  muzzle: [0, 0, 0.46],
  grip: [0, -0.085, -0.04],
  front: [0, -0.04, 0.2],
};

const cutter = {
  colors: { tube: [0.95, 0.55, 0.7], star: [0.86, 0.6, 0.3], edge: [0.82, 0.84, 0.88] },
  parts: [
    // A launcher tube...
    { shape: 'cylinder', size: [0.1, 0.32, 0.1], rot: X, pos: [0, 0, 0.07], slot: 'tube', tess: 14 },
    { shape: 'torus', size: [0.1, 0.012], rot: X, pos: [0, 0, 0.22], slot: 'cream', tess: 14 },
    { shape: 'torus', size: [0.1, 0.012], rot: X, pos: [0, 0, -0.08], slot: 'cream', tess: 14 },
    // ...with a star cookie cutter loaded in front (a metal edge around a cookie star).
    ...[0, PI / 3].map((r) => ({ shape: 'cylinder', size: [0.17, 0.018, 0.17], pos: [0, 0.06, 0.25], rot: [0, r, 0], slot: 'star', tess: 3 })),
    ...[0, PI / 3].map((r) => ({ shape: 'cylinder', size: [0.18, 0.008, 0.18], pos: [0, 0.07, 0.25], rot: [0, r, 0], slot: 'edge', tess: 3 })),
    grip(-0.05, -0.09),
  ],
  muzzle: [0, 0.03, 0.3],
  grip: [0, -0.085, -0.05],
};

const mortar = {
  colors: { bowl: [0.95, 0.55, 0.7], bowlRim: [1, 0.97, 0.94], tin: [0.7, 0.72, 0.76], marsh: [1, 0.97, 0.94] },
  parts: [
    // A squat mixing-bowl tube, tipped up...
    { shape: 'cylinder', size: [0.12, 0.18, 0.15], rot: [1.1, 0, 0], pos: [0, 0.04, 0.08], slot: 'bowl', tess: 14 },
    { shape: 'torus', size: [0.15, 0.016], rot: [1.1, 0, 0], pos: [0, 0.08, 0.16], slot: 'bowlRim', tess: 14 },
    // ...on a muffin-tin base...
    { shape: 'box', size: [0.15, 0.03, 0.12], pos: [0, -0.04, 0.03], slot: 'tin' },
    ...[-1, 1].map((side) => ({ shape: 'cylinder', size: [0.04, 0.02, 0.05], pos: [side * 0.04, -0.06, 0.03], slot: 'metal', tess: 8 })),
    // ...with a marshmallow loaded.
    { shape: 'cylinder', size: [0.08, 0.07, 0.08], rot: [1.1, 0, 0], pos: [0, 0.085, 0.165], slot: 'marsh', tess: 10 },
    grip(-0.045, -0.09),
  ],
  muzzle: [0, 0.05, 0.22],
  grip: [0, -0.085, -0.045],
  front: [0, -0.04, 0.12],
};

const zapper = {
  colors: { toast: [0.8, 0.55, 0.25], toastTop: [0.6, 0.38, 0.15], coil: [1, 0.55, 0.15], spark: [1, 0.95, 0.5] },
  parts: [
    // A toaster body with rounded edges...
    { shape: 'box', size: [0.13, 0.1, 0.2], pos: [0, 0.01, 0.06], slot: 'chrome' },
    ...[-1, 1].map((side) => ({ shape: 'cylinder', size: [0.1, 0.2, 0.1], scale: [0.25, 1, 1], rot: X, pos: [side * 0.065, 0.01, 0.06], slot: 'chrome', tess: 10 })),
    // ...two slots with toast peeking out...
    ...[-1, 1].map((side) => ({ shape: 'box', size: [0.02, 0.01, 0.15], pos: [side * 0.03, 0.062, 0.06], slot: 'metal' })),
    ...[-1, 1].map((side) => ({ shape: 'box', size: [0.016, 0.03, 0.12], pos: [side * 0.03, 0.07, 0.06], slot: 'toast' })),
    ...[-1, 1].map((side) => ({ shape: 'box', size: [0.017, 0.006, 0.12], pos: [side * 0.03, 0.086, 0.06], slot: 'toastTop' })),
    { shape: 'box', size: [0.02, 0.05, 0.02], pos: [0.075, 0.03, 0.02], slot: 'metal' }, // the lever
    // ...and a coiled heating wire out the front, with a spark.
    ...[0, 1, 2, 3].map((i) => ({ shape: 'torus', size: [0.035, 0.006], rot: X, pos: [0, 0.02, 0.18 + i * 0.038], slot: 'coil', tess: 10 })),
    { shape: 'sphere', size: [0.03], pos: [0, 0.02, 0.34], slot: 'spark', tess: 6 },
    grip(-0.02, -0.09),
  ],
  muzzle: [0, 0.02, 0.36],
  grip: [0, -0.085, -0.02],
  front: [0, -0.04, 0.13],
};

const chili = {
  colors: { chili: [0.85, 0.12, 0.08], chiliDark: [0.6, 0.06, 0.04], stem: [0.25, 0.6, 0.2], jar: [0.9, 0.92, 0.95], lid: [0.85, 0.65, 0.2], flake: [1, 0.8, 0.3] },
  parts: [
    // A jar body with a gold lid...
    { shape: 'cylinder', size: [0.1, 0.11, 0.1], rot: X, pos: [0, 0.005, -0.02], slot: 'jar', tess: 12 },
    { shape: 'cylinder', size: [0.105, 0.02, 0.105], rot: X, pos: [0, 0.005, 0.045], slot: 'lid', tess: 12 },
    { shape: 'cylinder', size: [0.06, 0.06, 0.06], rot: X, pos: [0, 0.005, -0.02], slot: 'chiliDark', tess: 10 }, // chilies inside
    // ...and a red chili pepper barrel with a green stem.
    { shape: 'cylinder', size: [0.075, 0.3, 0.02], rot: X, pos: [0, 0.01, 0.2], slot: 'chili', tess: 12 },
    { shape: 'sphere', size: [0.075, 0.075, 0.04], pos: [0, 0.01, 0.06], slot: 'chili', tess: 10 },
    { shape: 'cylinder', size: [0.05, 0.02, 0.05], rot: X, pos: [0, 0.04, 0.07], slot: 'stem', tess: 8 },
    { shape: 'cylinder', size: [0.012, 0.05, 0.01], rot: [0.5, 0, 0], pos: [0, 0.06, 0.06], slot: 'stem', tess: 6 },
    ...[
      [0.025, 0.04, 0.14],
      [-0.022, 0.035, 0.21],
    ].map((pos) => ({ shape: 'sphere', size: [0.014], pos, slot: 'flake', tess: 4 })),
    grip(-0.04, -0.075),
  ],
  muzzle: [0, 0.01, 0.35],
  grip: [0, -0.07, -0.04],
};

const croissant = {
  colors: { croissant: [0.9, 0.6, 0.25], fold: [0.72, 0.42, 0.15] },
  parts: [
    // A curled croissant held sideways, ready to throw: a fat middle and two horns.
    { shape: 'capsule', size: [0.047, 0.16], rot: [0, 0, PI / 2], pos: [0, 0, 0.11], slot: 'croissant', tess: 12 },
    ...[-1, 1].map((side) => ({ shape: 'capsule', size: [0.032, 0.14], rot: [0, side * -1.0, PI / 2], pos: [side * 0.095, 0, 0.075], slot: 'croissant', tess: 10 })),
    ...[-0.045, 0, 0.045].map((x) => ({ shape: 'torus', size: [0.075, 0.008], rot: [0, 0, PI / 2], pos: [x, 0, 0.11], slot: 'fold', tess: 12 })),
  ],
  muzzle: [0, 0.02, 0.16],
  grip: [0, -0.05, 0.08],
};

const gumdrop = {
  colors: { base: [0.85, 0.15, 0.2], glass: [0.85, 0.95, 1], g1: [0.25, 0.7, 0.3], g2: [0.95, 0.2, 0.25], g3: [1, 0.85, 0.2], g4: [0.55, 0.35, 0.9] },
  parts: [
    // A gumball machine: a red base...
    { shape: 'cylinder', size: [0.1, 0.06, 0.08], pos: [0, -0.02, 0.05], slot: 'base', tess: 12 },
    { shape: 'cylinder', size: [0.04, 0.16, 0.04], rot: X, pos: [0, 0.0, 0.18], slot: 'base', tess: 10 }, // the chute (barrel)
    { shape: 'sphere', size: [0.05], pos: [0, 0.0, 0.27], slot: 'g2', tess: 8 }, // a gumdrop, loaded
    // ...a clear dome full of colored gumdrops...
    { shape: 'sphere', size: [0.1, 0.09, 0.1], pos: [0, 0.035, 0.05], slot: 'glass', tess: 12 },
    ...[
      [0.02, 0.03, 0.06, 'g1'],
      [-0.02, 0.03, 0.04, 'g2'],
      [0.0, 0.05, 0.03, 'g3'],
      [0.015, 0.045, 0.08, 'g4'],
      [-0.025, 0.05, 0.07, 'g1'],
    ].map(([x, y, z, slot]) => ({ shape: 'sphere', size: [0.035], pos: [x, y + 0.015, z], slot, tess: 6 })),
    { shape: 'cylinder', size: [0.03, 0.01, 0.03], pos: [0, 0.078, 0.05], slot: 'base', tess: 8 }, // its cap
    grip(-0.02, -0.09),
  ],
  muzzle: [0, 0.0, 0.3],
  grip: [0, -0.085, -0.02],
  front: [0, -0.04, 0.13],
};

/** Every gun's Models recipe, by gun id. */
export const GUN_RECIPES = { pistol, shotgun, whisk, baguette, frosting, sniper, cutter, mortar, zapper, chili, croissant, gumdrop };
/** The colors the gun recipes can use. */
export const GUN_COLORS = BASE;

/**
 * An oven mitt (its own color table, for holiday skins): a padded red mitt
 * with white check squares, a thumb and a cuff. Built around its grip point,
 * fingers forward (+z).
 */
export function mittRecipe(side) {
  const parts = [
    { shape: 'sphere', size: [0.07, 0.085, 0.075], pos: [0, 0, 0], slot: 'red', tess: 12 },
    // Check squares on the back and sides.
    ...[
      [0, 0.02, -0.03],
      [0.025, -0.02, -0.025],
      [-0.025, -0.02, -0.025],
      [0, 0.035, 0.015],
    ].map((pos) => ({ shape: 'box', size: [0.02, 0.02, 0.02], pos, slot: 'white' })),
    ...[-1, 1].map((s) => ({ shape: 'box', size: [0.012, 0.022, 0.022], pos: [s * 0.032, 0.0, 0.0], slot: 'white' })),
    // The thumb, on the inside.
    { shape: 'capsule', size: [0.014, 0.05], rot: [0.6, 0, -side * 0.7], pos: [-side * 0.03, 0.025, 0.018], slot: 'red', tess: 8 },
    // A white padded cuff behind it.
    { shape: 'cylinder', size: [0.08, 0.04, 0.075], rot: [PI / 2 - 0.4, 0, 0], pos: [0, -0.02, -0.05], slot: 'white', tess: 12 },
  ];
  return { colors: { red: [0.85, 0.12, 0.12], white: [0.97, 0.95, 0.92] }, parts };
}

/** The rolling pin for the smack: a wooden roller with grain lines, rounded ends and two handles with red bands. Along y. */
export const PIN_RECIPE = {
  colors: { wood: [0.86, 0.66, 0.42], grain: [0.7, 0.5, 0.3], handle: [0.6, 0.38, 0.2], band: [0.85, 0.15, 0.12] },
  parts: [
    { shape: 'cylinder', size: [0.09, 0.3, 0.09], slot: 'wood', tess: 14 },
    ...[-1, 1].map((s) => ({ shape: 'sphere', size: [0.09, 0.03, 0.09], pos: [0, s * 0.15, 0], slot: 'wood', tess: 10 })),
    ...[0, 1, 2, 3, 4].map((i) => ({ shape: 'box', size: [0.004, 0.26, 0.004], pos: [Math.sin(i * 1.3) * 0.044, 0, Math.cos(i * 1.3) * 0.044], slot: 'grain' })),
    ...[-1, 1].map((s) => ({ shape: 'cylinder', size: [0.035, 0.1, 0.035], pos: [0, s * 0.21, 0], slot: 'handle', tess: 10 })),
    ...[-1, 1].map((s) => ({ shape: 'sphere', size: [0.04], pos: [0, s * 0.26, 0], slot: 'handle', tess: 8 })),
    ...[-1, 1].map((s) => ({ shape: 'cylinder', size: [0.04, 0.015, 0.04], pos: [0, s * 0.175, 0], slot: 'band', tess: 10 })),
  ],
  grip: [0, -0.21, 0], // where the right mitt holds it
};
