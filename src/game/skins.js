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

/** Enemy names in a skin, by config key (the kitchen's are in enemyInfo.js). */
const ENEMY_NAMES = {
  christmas: {
    moldyDough: 'Coal Lump',
    crumbSpitter: 'Nutcracker Shooter',
    yeastBomb: 'Snow Puff Bomber',
    staleLoaf: 'Toy Brick Golem',
    sprinkle: 'Sleigh Bell', // one of a Sleigh Bell Swarm
    sprinkleSwarm: 'Sleigh Bell Swarm',
    creamPuff: 'Snow Angel',
    pretzelRoller: 'Peppermint Roller',
    waffleGuard: 'Gift Box Knight',
    sourdoughStarter: 'Elf Workshop Chimney',
    popcornKernel: 'Pinecone Popper',
    cinnamonSwirl: 'Ribbon Twirler',
    iceCreamScoop: 'Elf Snowball Thrower',
    jellyBouncer: 'Jelly Bean Bouncer',
    fortuneCookie: 'Christmas Cracker',
    cookieShard: 'Cracker Piece', // one of a Christmas Cracker's pieces
  },
};

/** An enemy's name in a skin, or null to use the kitchen name. */
export function enemyNameIn(type, theme) {
  return (SKINS[theme] && ENEMY_NAMES[theme]?.[type]) || null;
}

/** Words in enemy attack text, per skin. */
const ATTACK_WORDS = {
  kitchen: { makes: 'Moldy Dough', crumbs: 'Crumbs', kernels: 'kernels', scoop: 'Scoop', puddle: 'slippery puddle', splits: 'Splits into' },
  christmas: { makes: 'Coal Lumps', crumbs: 'Acorns', kernels: 'pine seeds', scoop: 'Snowball', puddle: 'slippery cocoa puddle', splits: 'Cracks into' },
};
export function attackWordsOf(theme) {
  return (SKINS[theme] && ATTACK_WORDS[theme]) || ATTACK_WORDS.kitchen;
}

// The 12 guns in Santa's Toy Shop (same numbers; custom guns keep their own names).
const GUN_NAMES = {
  christmas: {
    pistol: 'Candy Cane Popper',
    shotgun: 'Tinsel Shotgun',
    whisk: 'Bell Blaster',
    baguette: 'Yule Log Launcher',
    frosting: 'Snow Spray',
    sniper: 'Icicle Sniper',
    cutter: 'Star Cutter',
    mortar: 'Chimney Mortar',
    zapper: 'String-Light Zapper',
    chili: 'Hot Cocoa Popper',
    croissant: 'Snowflake Boomerang',
    gumdrop: 'Gumdrop-Tree Mine Layer',
  },
};
/** A gun's name in a skin, or null (no skin, or a custom gun). */
export function gunNameIn(id, theme) {
  return (SKINS[theme] && GUN_NAMES[theme]?.[id]) || null;
}
/** Every skin's name for a gun, for the shop and loadout: [[theme, name]]. */
export function gunSkinNames(id) {
  return Object.keys(GUN_NAMES).map((t) => [t, GUN_NAMES[t][id]]).filter(([, n]) => n);
}
