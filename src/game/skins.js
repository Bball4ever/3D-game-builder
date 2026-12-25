// World skins (Step 25 redo): a theme can swap the names (and, in buildLevel
// and the model recipes, the looks) of everything in a level. How things play
// never changes: sizes, heights, damage and map letters stay the same.
// The kitchen is the default; a theme with no skin uses the kitchen names.

/** Santa's Toy Shop: [name, tip] for map pieces and looks letters that change. */
const CHRISTMAS = {
  pieces: {
    '=': ['Wrapping table', '1 m tall: jump onto it.'],
    f: ['Snow pile', '0.7 m tall: jump onto it.'],
    O: ['Toy drum', '2 m tall: just jumpable.'],
    H: ['Tall toy box', '2.8 m tall: too tall to jump.'],
    L: ['Peppermint ladder', null],
    '/': ['Toy ramp', null],
    B: ['Toy-block stairs', null],
    T: ['Jack-in-the-box pad', 'Springs you about 9 m up. Enemies ride it too, one at a time.'],
    X: ['Toy carousel', 'Its spinning arms hurt and knock you back. Jump over them.'],
    U: ['Firework crate', 'Shoot it and it blows up, hurting everyone nearby.'],
    D: ['Gingerbread door', null],
  },
  looks: {
    c: ['Wrapping counter', 'Looks like a wrapping counter.'],
    i: ['Elf workbench', 'Looks like an elf workbench.'],
    s: ['Fireplace', 'Its flames flare up and hurt; the hearths below its open sides are hot.'],
    k: ['Sled', 'Looks like a sled.'],
    f: ['Ice block', "Looks like a wall of ice blocks. On a wall next to cold floor, it's a frozen wall."],
    h: ['Toy shelf', 'Looks like a toy shelf.'],
    b: ['Big present', 'Looks like a big wrapped present.'],
    w: ['Frosty floor', 'Frosty floor: you slow down the longer you stay. Floor cells only.'],
    g: ['Spilled syrup', 'Sticky syrup spill: you slide. Floor cells only.'],
  },
};

const SKINS = { christmas: CHRISTMAS };

/** The skin for a theme, or null for the kitchen (and themes with no skin). */
export function skinOf(theme) {
  return SKINS[theme] ?? null;
}

/**
 * A palette entry's name and tip in a theme. kind: 'pieces' or 'looks';
 * entry: { sym, name, tip } from parseLevel's PIECES or LOOK_PIECES.
 */
export function skinEntry(kind, entry, theme) {
  const s = skinOf(theme)?.[kind]?.[entry.sym];
  if (!s) return entry;
  return { ...entry, name: s[0], tip: s[1] ?? entry.tip };
}

/** The words the game uses for things in a skin (the kitchen's by default). */
const WORDS = {
  kitchen: {
    recipe: 'the recipe',
    Recipe: 'Recipe',
    bomb: 'Cherry Bomb',
    stash: 'Secret Stash',
    checkpoint: 'Checkpoint',
    key: 'cutter',
  },
  christmas: {
    recipe: "Santa's list",
    Recipe: "Santa's list",
    bomb: 'Bauble bomb',
    stash: 'Present stack',
    checkpoint: 'Star lamp lit',
    key: 'ornament',
  },
};

/** The words for a theme: { recipe, Recipe, bomb, stash, checkpoint, key }. */
export function wordsOf(theme) {
  return (CONFIG_SKINNED(theme) && WORDS[theme]) || WORDS.kitchen;
}
const CONFIG_SKINNED = (theme) => !!SKINS[theme];
