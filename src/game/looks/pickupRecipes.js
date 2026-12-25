// Step 22 part 2b: what each pickup is made of in the Models look. Parts are
// grouped by `mat` (the pickup's glow materials, so every pickup glows exactly
// as in Simple); parts on 'sprinkle' get their own `color` (vertex colors).
// Each kind is merged into one template mesh per material, and every pickup of
// the kind is an instance of those, so 30 coins cost about one draw call per
// material. Sizes match the simple shapes (the collect ranges don't change).
// The colors are in a table per pickup, for holiday skins.

const PI = Math.PI;
const BOMB = 0.32 * 1.25; // the pickup cherry is 25% bigger than a thrown one

/** A ring of `n` items around a circle of radius `r` at height `y`. */
const ring = (n, r, y, f) => Array.from({ length: n }, (_, i) => f(Math.cos((i / n) * 2 * PI) * r, y, Math.sin((i / n) * 2 * PI) * r, i));

const SPRINKLES = [
  [1, 0.3, 0.3],
  [0.3, 0.6, 1],
  [1, 0.9, 0.3],
  [0.4, 0.9, 0.5],
  [1, 1, 1],
];

/** A cookie coin standing on its edge, facing +z: `d` across. */
function cookieCoin(d, z = 0, y = 0) {
  return [
    { shape: 'cylinder', size: [d, 0.06, d], rot: [PI / 2, 0, 0], pos: [0, y, z], mat: 'gold', tess: 16 },
    // A stamped rim on both faces and a sugar center.
    ...[-1, 1].map((s) => ({ shape: 'torus', size: [d * 0.82, 0.03], rot: [PI / 2, 0, 0], pos: [0, y, z + s * 0.03], mat: 'gold', tess: 16 })),
    ...[-1, 1].map((s) => ({ shape: 'cylinder', size: [d * 0.35, 0.02, d * 0.35], rot: [PI / 2, 0, 0], pos: [0, y, z + s * 0.035], mat: 'sugar', tess: 10 })),
  ];
}

/** A sprinkle tin: a can with a label band and a lid on `lid`, `k` times the normal size. */
function tin(lid, k) {
  return [
    { shape: 'cylinder', size: [0.34 * k, 0.32 * k, 0.34 * k], mat: 'tin', tess: 14 },
    { shape: 'cylinder', size: [0.35 * k, 0.12 * k, 0.35 * k], mat: 'label', tess: 14 },
    { shape: 'cylinder', size: [0.38 * k, 0.07 * k, 0.38 * k], pos: [0, 0.18 * k, 0], mat: lid, tess: 14 },
    // The shaker holes on the lid, and sprinkles on the label.
    ...ring(5, 0.08 * k, 0.215 * k, (x, y, z) => ({ shape: 'cylinder', size: [0.03 * k, 0.01, 0.03 * k], pos: [x, y, z], mat: 'tinDark', tess: 6 })),
    ...ring(8, 0.176 * k, 0, (x, y, z, i) => ({ shape: 'box', size: [0.02 * k, 0.055 * k, 0.02 * k], pos: [x, y + ((i % 3) - 1) * 0.025 * k, z], rot: [0, 0, 0.6 * ((i % 2) * 2 - 1)], mat: 'sprinkle', color: SPRINKLES[i % 5] })),
  ];
}

export const PICKUP_RECIPES = {
  coin: { parts: cookieCoin(0.45) },
  donut: {
    // A frosted ring donut with sprinkles on top, built flat and then tipped toward you (like the simple one).
    rot: [PI / 2.5, 0, 0],
    parts: [
      { shape: 'torus', size: [0.42, 0.17], mat: 'dough', tess: 16 },
      { shape: 'torus', size: [0.43, 0.15], pos: [0, 0.03, 0], scale: [1, 0.75, 1], mat: 'frosting', tess: 16 },
      ...ring(10, 0.21, 0.09, (x, y, z, i) => ({ shape: 'box', size: [0.045, 0.014, 0.014], pos: [x + ((i % 3) - 1) * 0.02, y, z], rot: [0, i * 1.7, 0], mat: 'sprinkle', color: SPRINKLES[i % 5] })),
    ],
  },
  ammo: { parts: tin('lid', 1) },
  stashAmmo: { parts: tin('gold', 1.3) },
  bomb: {
    // Two cherries on one stem, with a lit fuse spark at the top.
    parts: [
      { shape: 'sphere', size: [BOMB * 0.8], pos: [-BOMB * 0.25, 0, 0], mat: 'cherry', tess: 12 },
      { shape: 'sphere', size: [BOMB * 0.8], pos: [BOMB * 0.3, -BOMB * 0.05, BOMB * 0.1], mat: 'cherry', tess: 12 },
      { shape: 'cylinder', size: [BOMB * 0.06, BOMB * 0.7, BOMB * 0.05], rot: [0, 0, 0.5], pos: [-BOMB * 0.08, BOMB * 0.6, 0], mat: 'stem', tess: 6 },
      { shape: 'cylinder', size: [BOMB * 0.06, BOMB * 0.7, BOMB * 0.05], rot: [0.15, 0, -0.45], pos: [BOMB * 0.2, BOMB * 0.55, BOMB * 0.05], mat: 'stem', tess: 6 },
      { shape: 'box', size: [BOMB * 0.3, BOMB * 0.03, BOMB * 0.15], rot: [0, 0.4, 0.3], pos: [BOMB * 0.12, BOMB * 0.93, 0], mat: 'stem' }, // a leaf
      { shape: 'sphere', size: [BOMB * 0.16], pos: [BOMB * 0.05, BOMB * 0.98, 0], mat: 'spark', tess: 6 },
    ],
  },
  coinPile: {
    // A stack of cookie coins, some lying flat, one leaning.
    parts: [
      ...[
        [0.05, 0.0, 0.02, 0.5],
        [-0.04, 0.07, 0.03, 0.44],
        [0.02, 0.14, -0.03, 0.4],
        [-0.02, 0.21, 0.0, 0.34],
      ].flatMap(([x, y, z, d]) => [
        { shape: 'cylinder', size: [d, 0.06, d], pos: [x, y, z], mat: 'gold', tess: 16 },
        { shape: 'torus', size: [d * 0.8, 0.025], pos: [x, y + 0.03, z], mat: 'gold', tess: 16 },
      ]),
      { shape: 'cylinder', size: [0.12, 0.02, 0.12], pos: [-0.02, 0.245, 0], mat: 'sugar', tess: 10 },
      { shape: 'cylinder', size: [0.3, 0.05, 0.3], rot: [1.2, 0.5, 0], pos: [0.2, 0.1, 0.12], mat: 'gold', tess: 14 },
    ],
  },
  gift: {
    // A wrapped present with ribbons and a two-loop bow.
    parts: [
      { shape: 'box', size: [0.45, 0.45, 0.45], mat: 'wrap' },
      { shape: 'box', size: [0.47, 0.47, 0.1], mat: 'ribbon' },
      { shape: 'box', size: [0.1, 0.47, 0.47], mat: 'ribbon' },
      ...[-1, 1].map((s) => ({ shape: 'torus', size: [0.14, 0.045], rot: [PI / 2, 0, s * 0.5], pos: [s * 0.06, 0.28, 0], mat: 'ribbon', tess: 10 })),
      { shape: 'sphere', size: [0.07], pos: [0, 0.26, 0], mat: 'ribbon', tess: 6 },
      // Polka dots on the wrap.
      ...[
        [0.12, 0.12],
        [-0.13, -0.1],
        [0.14, -0.14],
        [-0.12, 0.14],
      ].flatMap(([a, b]) => [
        { shape: 'cylinder', size: [0.06, 0.01, 0.06], rot: [PI / 2, 0, 0], pos: [a, b, 0.226], mat: 'dots', tess: 8 },
        { shape: 'cylinder', size: [0.06, 0.01, 0.06], rot: [0, 0, PI / 2], pos: [0.226, b, a], mat: 'dots', tess: 8 },
      ]),
    ],
  },
};

/** The new glow materials the Models pickups use (on top of the simple look's): [diffuse, emissive]. */
export const PICKUP_MATS = {
  sugar: [
    [1, 0.95, 0.8],
    [0.4, 0.35, 0.25],
  ],
  dough: [
    [0.85, 0.55, 0.25],
    [0.28, 0.15, 0.05],
  ],
  label: [
    [1, 0.97, 0.9],
    [0.3, 0.28, 0.25],
  ],
  tinDark: [
    [0.15, 0.3, 0.4],
    [0.03, 0.08, 0.1],
  ],
  spark: [
    [1, 0.85, 0.3],
    [1, 0.6, 0.1],
  ],
  dots: [
    [1, 1, 1],
    [0.35, 0.35, 0.35],
  ],
};

// --- Santa's Toy Shop (Step 25 redo, R2): the same pickups as Christmas things,
// at the same sizes (the collect ranges don't change). ---

/** A Christmas stocking (ammo): a red leg and foot, a white cuff, `trim` heel and toe; `k` times the normal size. */
function stocking(trim, cuff, k) {
  return [
    { shape: 'box', size: [0.2 * k, 0.3 * k, 0.14 * k], pos: [0, 0.01 * k, 0], mat: 'tin' },
    { shape: 'box', size: [0.2 * k, 0.12 * k, 0.15 * k], pos: [0.08 * k, -0.15 * k, 0], mat: 'tin' }, // the foot
    { shape: 'box', size: [0.08 * k, 0.12 * k, 0.16 * k], pos: [0.16 * k, -0.15 * k, 0], mat: trim }, // the toe
    { shape: 'box', size: [0.07 * k, 0.1 * k, 0.16 * k], pos: [-0.07 * k, -0.13 * k, 0], mat: trim }, // the heel
    { shape: 'box', size: [0.24 * k, 0.09 * k, 0.17 * k], pos: [0, 0.18 * k, 0], mat: cuff }, // the fluffy cuff
    { shape: 'torus', size: [0.07 * k, 0.015 * k], rot: [PI / 2, 0, 0], pos: [-0.1 * k, 0.25 * k, 0], mat: 'gold', tess: 8 }, // the hanging loop
  ];
}

export const XMAS_PICKUP_RECIPES = {
  // A chocolate coin: gold foil with a chocolate middle.
  coin: { parts: cookieCoin(0.45).map((p) => (p.mat === 'sugar' ? { ...p, mat: 'choco' } : p)) },
  donut: {
    // A gingerbread cookie (heals): a gingerbread person with white icing and gumdrop buttons, facing you.
    parts: [
      { shape: 'cylinder', size: [0.2, 0.06, 0.2], rot: [PI / 2, 0, 0], pos: [0, 0.19, 0], mat: 'ginger', tess: 12 }, // head
      { shape: 'cylinder', size: [0.26, 0.06, 0.3], rot: [PI / 2, 0, 0], pos: [0, 0, 0], mat: 'ginger', tess: 12 }, // body
      ...[-1, 1].map((s) => ({ shape: 'capsule', size: [0.045, 0.2], rot: [0, 0, s * 1.2], pos: [s * 0.17, 0.06, 0], mat: 'ginger', tess: 8 })), // arms
      ...[-1, 1].map((s) => ({ shape: 'capsule', size: [0.05, 0.2], rot: [0, 0, s * 0.35], pos: [s * 0.08, -0.17, 0], mat: 'ginger', tess: 8 })), // legs
      // Icing: eyes, a smile, wavy cuffs.
      ...[-1, 1].map((s) => ({ shape: 'sphere', size: [0.03], pos: [s * 0.04, 0.21, 0.035], mat: 'dots', tess: 6 })),
      { shape: 'box', size: [0.08, 0.015, 0.01], pos: [0, 0.155, 0.035], mat: 'dots' },
      ...[-1, 1].map((s) => ({ shape: 'box', size: [0.015, 0.06, 0.01], rot: [0, 0, s * 1.2], pos: [s * 0.24, 0.1, 0.03], mat: 'dots' })),
      ...[0, 1, 2].map((i) => ({ shape: 'sphere', size: [0.04], pos: [0, 0.07 - i * 0.07, 0.035], mat: 'sprinkle', color: [[1, 0.2, 0.25], [0.3, 0.85, 0.4], [1, 0.85, 0.2]][i], tess: 6 })),
    ],
  },
  ammo: { parts: stocking('lid', 'label', 1) },
  stashAmmo: { parts: stocking('gold', 'gold', 1.3) },
  bomb: {
    // A bauble bomb: a shiny round bauble with a gold cap, a fuse and a lit spark.
    parts: [
      { shape: 'sphere', size: [BOMB * 0.95], mat: 'cherry', tess: 14 },
      { shape: 'torus', size: [BOMB * 0.7, BOMB * 0.06], pos: [0, 0.05 * BOMB, 0], rot: [0.2, 0, 0], mat: 'gold', tess: 14 }, // a glitter band
      { shape: 'cylinder', size: [BOMB * 0.3, BOMB * 0.14, BOMB * 0.3], pos: [0, BOMB * 0.5, 0], mat: 'gold', tess: 10 }, // the cap
      { shape: 'cylinder', size: [BOMB * 0.05, BOMB * 0.35, BOMB * 0.05], rot: [0, 0, 0.3], pos: [BOMB * 0.05, BOMB * 0.7, 0], mat: 'stem', tess: 6 }, // the fuse
      { shape: 'sphere', size: [BOMB * 0.16], pos: [BOMB * 0.1, BOMB * 0.9, 0], mat: 'spark', tess: 6 },
    ],
  },
  coinPile: {
    // A Secret Stash's present stack: three wrapped presents, biggest at the bottom.
    parts: [
      [0.5, 0.2, 0, 0, 'wrap'],
      [0.38, 0.17, 0.2, 0.3, 'green'],
      [0.26, 0.14, 0.36, -0.4, 'dots'],
    ].flatMap(([w, h, y, a, mat]) => [
      { shape: 'box', size: [w, h, w], pos: [0, y, 0], rot: [0, a, 0], mat },
      { shape: 'box', size: [w + 0.01, h + 0.01, 0.05], pos: [0, y, 0], rot: [0, a, 0], mat: 'ribbon' },
      { shape: 'box', size: [0.05, h + 0.01, w + 0.01], pos: [0, y, 0], rot: [0, a, 0], mat: 'ribbon' },
    ]).concat([{ shape: 'sphere', size: [0.08], pos: [0, 0.45, 0], mat: 'ribbon', tess: 6 }]),
  },
  // The free upgrade stays a present (it already is one); Santa's Toy Shop colors it.
  gift: PICKUP_RECIPES.gift,
};

/** Santa's Toy Shop's extra glow materials: [diffuse, emissive]. */
export const XMAS_PICKUP_MATS = {
  choco: [
    [0.42, 0.24, 0.12],
    [0.12, 0.06, 0.02],
  ],
  ginger: [
    [0.72, 0.42, 0.18],
    [0.25, 0.12, 0.04],
  ],
  green: [
    [0.15, 0.6, 0.3],
    [0.04, 0.2, 0.08],
  ],
};
