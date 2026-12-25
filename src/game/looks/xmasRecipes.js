// Step 25 redo, R4: the enemies' models in Santa's Toy Shop. Each is its
// kitchen recipe (same shapes, so it fits the same hit box and its warnings
// move the same parts) with a Christmas color table and a few small extra
// parts inside its box: a Nutcracker's beard and buttons, a Snow Angel's halo,
// a Toy Brick Golem's studs. Pale ones get an outline (the `outline` color).
import { RECIPES } from './recipes.js';

const DARK_FACE = { pupil: [0.08, 0.12, 0.4], brow: [0.08, 0.12, 0.4], mouth: [0.08, 0.12, 0.4] }; // a dark blue face that shows on snow

/** A kitchen recipe in Christmas colors, with `extra` parts and its parts changed by `map`. */
function skin(base, { colors = {}, extra = [], map = (p) => p, ...more }) {
  return { ...base, colors: { ...base.colors, ...colors }, parts: [...base.parts.map(map), ...extra], ...more };
}

export const XMAS_RECIPES = {
  // A lump of coal with glowing embers.
  moldyDough: skin(RECIPES.moldyDough, { colors: { dough: [0.17, 0.17, 0.19], mold: [1, 0.45, 0.1], moldDark: [0.95, 0.28, 0.05] } }),
  // A nutcracker soldier: red coat, gold belts, a tall black top, a white beard and gold buttons.
  crumbSpitter: skin(RECIPES.crumbSpitter, {
    colors: { crust: [0.78, 0.1, 0.12], crustDark: [0.95, 0.76, 0.25], crustTop: [0.1, 0.1, 0.12], beard: [0.97, 0.97, 0.95], button: [0.95, 0.76, 0.25] },
    extra: [
      { shape: 'box', size: [0.42, 0.22, 0.08], pos: [0, 1.0, 0.4], slot: 'beard' },
      ...[0.3, 0.62].map((y) => ({ shape: 'sphere', size: [0.09], pos: [0, y, 0.41], slot: 'button', tess: 6 })),
    ],
  }),
  // A puffy snow cloud with a red ribbon knot and a dark blue face (it still swells red before it pops).
  yeastBomb: skin(RECIPES.yeastBomb, {
    colors: { ...DARK_FACE, trim: [0.85, 0.12, 0.16] },
    ownColor: [0.9, 0.94, 1],
    map: (p) => (p.shape === 'torus' && p.slot === 'own' ? { ...p, slot: 'trim' } : p),
    outline: [0.1, 0.18, 0.45],
  }),
  // A red toy brick with yellow studs along its top.
  staleLoaf: skin(RECIPES.staleLoaf, {
    colors: { crust: [0.78, 0.14, 0.14], top: [0.86, 0.18, 0.18], score: [0.98, 0.8, 0.15], crack: [0.45, 0.06, 0.06] },
  }),
  // Sleigh bells: gold, silver, red and green.
  sprinkle: skin(RECIPES.sprinkle, {
    colors: { candy: [0.98, 0.8, 0.2] },
    variants: [[0.98, 0.8, 0.2], [0.82, 0.84, 0.9], [0.85, 0.12, 0.15], [0.15, 0.6, 0.3], [0.98, 0.8, 0.2]].map((candy) => ({ candy })),
  }),
  // A snow angel: pale blue with soft wings and a gold halo ring on top (outlined).
  creamPuff: skin(RECIPES.creamPuff, {
    colors: { puff: [0.86, 0.91, 1], puffDark: [0.72, 0.82, 0.98], cream: [1, 0.82, 0.3], ...DARK_FACE },
    outline: [0.1, 0.25, 0.6],
  }),
  // A red peppermint wheel with white stripes (it still glows orange as it coils).
  pretzelRoller: skin(RECIPES.pretzelRoller, { ownColor: [0.88, 0.14, 0.2] }),
  // A knight made of stacked presents (green and red), a gold bow, a present shield with gold ribbon.
  waffleGuard: skin(RECIPES.waffleGuard, {
    colors: { pancake: [0.15, 0.55, 0.28], pancakeDark: [0.8, 0.12, 0.15], butter: [0.95, 0.76, 0.25], arm: [0.15, 0.55, 0.28], waffle: [0.82, 0.12, 0.15], waffleDark: [0.95, 0.76, 0.25] },
  }),
  // A brick chimney full of soot, with a snowy cap (its lid still rattles before a Coal Lump comes out).
  sourdoughStarter: skin(RECIPES.sourdoughStarter, {
    colors: { brick: [0.6, 0.2, 0.15], dough: [0.25, 0.22, 0.22], doughDark: [1, 0.45, 0.1], cloth: [0.95, 0.97, 1], clothDark: [0.82, 0.88, 0.96], string: [0.85, 0.12, 0.15] },
    map: (p) => (p.slot === 'glass' ? { ...p, slot: 'brick' } : p),
  }),
  // A pinecone (it still swells, now green, before it pops).
  popcornKernel: skin(RECIPES.popcornKernel, { colors: { kernel: [0.35, 0.22, 0.1] }, ownColor: [0.5, 0.32, 0.16] }),
  // A red ribbon twirl with gold edges.
  cinnamonSwirl: skin(RECIPES.cinnamonSwirl, { colors: { roll: [0.85, 0.1, 0.18], rollDark: [0.6, 0.05, 0.12], icing: [0.98, 0.8, 0.25] } }),
  // An elf: a green coat and a rosy face.
  iceCreamScoop: skin(RECIPES.iceCreamScoop, { colors: { cone: [0.15, 0.55, 0.25], coneDark: [0.85, 0.12, 0.15], scoop: [0.96, 0.82, 0.7], scoopDark: [0.9, 0.66, 0.6] } }),
  // A big green jelly bean gumdrop with a red middle and sugar.
  jellyBouncer: skin(RECIPES.jellyBouncer, { colors: { dough: [0.2, 0.78, 0.35], doughDark: [0.12, 0.58, 0.25], jam: [0.9, 0.15, 0.2] } }),
  // A red Christmas cracker with gold paper and green writing.
  fortuneCookie: skin(RECIPES.fortuneCookie, { colors: { paper: [0.95, 0.76, 0.25], ink: [0.1, 0.45, 0.2] }, ownColor: [0.85, 0.12, 0.18] }),
  // A piece of a cracker.
  cookieShard: skin(RECIPES.cookieShard, { colors: { cookie: [0.85, 0.12, 0.18], chip: [0.95, 0.76, 0.25] } }),
};

/** Recipes by skin (the kitchen's are the default). */
export const recipesFor = (skinName) => (skinName === 'christmas' ? XMAS_RECIPES : RECIPES);
