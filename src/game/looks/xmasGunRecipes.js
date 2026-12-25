// Step 25 redo, R6: the guns in Santa's Toy Shop. Each is its kitchen model
// (same size, muzzle and grip, so it fires the same) in a Christmas color
// table: a candy cane popper, a tinsel shotgun, a bell blaster, a yule log
// launcher, a snow spray, an icicle sniper, a star cutter, a chimney mortar,
// a string-light zapper, a hot cocoa popper, a snowflake boomerang and a
// gumdrop-tree mine layer. Red mittens, and a nutcracker arm for the smack.

/** Colors every gun shares in the Toy Shop (on top of the kitchen's base table). */
export const XMAS_BASE = {
  crust: [0.88, 0.12, 0.16], // peppermint red
  crustDark: [0.98, 0.97, 0.95], // its white stripes
  crumb: [0.98, 0.97, 0.95],
  grip: [0.2, 0.45, 0.25],
  cream: [0.98, 0.97, 0.95],
  pink: [0.85, 0.12, 0.16],
  wood: [0.45, 0.28, 0.15],
  woodDark: [0.32, 0.18, 0.08],
};

/** Each gun's own Christmas colors, by its color slots. */
export const XMAS_GUN_COLORS = {
  pistol: { seed: [0.15, 0.6, 0.3] }, // a candy cane popper with green flecks
  shotgun: { wafer: [0.82, 0.84, 0.9], waferDark: [0.98, 0.8, 0.2], loaf: [0.15, 0.55, 0.28], s1: [0.85, 0.12, 0.16], s2: [0.98, 0.8, 0.2], s3: [0.82, 0.84, 0.9] }, // silver barrels, tinsel
  whisk: { wire: [0.98, 0.8, 0.2], handle: [0.85, 0.12, 0.16] }, // a gold bell blaster
  baguette: { board: [0.45, 0.28, 0.15], boardDark: [0.32, 0.18, 0.08], crust: [0.42, 0.26, 0.14], crumb: [0.85, 0.72, 0.5] }, // a yule log on a wooden stock
  frosting: { tank: [0.9, 0.95, 1], tankDark: [0.55, 0.75, 0.95], icing: [0.98, 0.98, 1] }, // a snow spray tank
  sniper: { bag: [0.75, 0.9, 1], bagDark: [0.55, 0.78, 0.95], tie: [0.85, 0.12, 0.16], cup: [0.98, 0.8, 0.2] }, // an icicle sniper with a gold scope
  cutter: { tube: [0.15, 0.55, 0.28], star: [0.98, 0.85, 0.3], edge: [1, 0.95, 0.6] }, // a star cutter
  mortar: { bowl: [0.6, 0.2, 0.15], bowlRim: [0.95, 0.97, 1], tin: [0.35, 0.25, 0.2], marsh: [0.14, 0.14, 0.16] }, // a brick chimney mortar loaded with coal
  zapper: { chrome: [0.85, 0.12, 0.16], toast: [0.15, 0.55, 0.28], toastTop: [0.98, 0.8, 0.2], coil: [0.15, 0.5, 0.2], spark: [1, 0.85, 0.3] }, // a string-light zapper
  chili: { chili: [0.45, 0.26, 0.13], chiliDark: [0.32, 0.18, 0.08], stem: [0.98, 0.97, 0.95], jar: [0.85, 0.12, 0.16], lid: [0.98, 0.97, 0.95], flake: [0.98, 0.97, 0.95] }, // a hot cocoa popper with marshmallows
  croissant: { croissant: [0.82, 0.93, 1], fold: [0.55, 0.75, 0.95] }, // a snowflake boomerang
  gumdrop: { base: [0.45, 0.28, 0.15], glass: [0.15, 0.55, 0.28], g1: [0.85, 0.12, 0.16], g2: [0.98, 0.8, 0.2], g3: [0.82, 0.84, 0.9], g4: [0.85, 0.12, 0.16] }, // a gumdrop tree
};

/** Red mittens: knit red with green flecks and a white cuff. */
export const XMAS_MITT_COLORS = { red: [0.8, 0.1, 0.12], white: [0.97, 0.97, 0.97] };
/** The smack's nutcracker arm: a red sleeve with gold bands and a black glove. */
export const XMAS_PIN_COLORS = { wood: [0.78, 0.1, 0.12], grain: [0.98, 0.8, 0.2], handle: [0.1, 0.1, 0.12], band: [0.98, 0.8, 0.2] };

/** The Simple look's gun and pin materials in the Toy Shop (by material name; same shapes). */
export const XMAS_SIMPLE_COLORS = {
  gunPink: [0.85, 0.12, 0.16],
  gunCream: [0.98, 0.97, 0.95],
  gunWire: [0.98, 0.8, 0.2],
  gunCrust: [0.88, 0.12, 0.16],
  gunCrumb: [0.98, 0.97, 0.95],
  gunFrost: [0.85, 0.93, 1],
  gunCookie: [0.98, 0.85, 0.3],
  gunToast: [0.15, 0.55, 0.28],
  gunChili: [0.45, 0.26, 0.13],
  gunStem: [0.98, 0.97, 0.95],
  gunCroissant: [0.82, 0.93, 1],
  gunMarsh: [0.14, 0.14, 0.16],
  gunGrip: [0.2, 0.45, 0.25],
  pinWood: [0.78, 0.1, 0.12],
  pinHandle: [0.1, 0.1, 0.12],
};
