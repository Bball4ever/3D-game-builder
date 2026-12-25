// Step 23 part 3: custom enemy recipes. A custom enemy is a base enemy (any of
// the 14 map enemies) with its own name, color and numbers, within the number
// editor's limits (src/game/editLimits.js). No saved state, so the level parser
// and checker can use it too.
//
// In a level file each custom enemy has a symbol and one line above the map:
//   enemy @: Spicy Loaf; base staleLoaf; color red; health 300; speed 1.5
// (each number is a config name of the base enemy, like the number editor's;
// sizes are 'size.0' width, 'size.1' height, 'size.2' depth).
import { CONFIG } from '../config.js';
import { EDIT_ENEMIES, buildEntries } from './editLimits.js';
import { COLORS, cleanName } from './gunRecipe.js';

export { COLORS };
export const MAX_CUSTOM_ENEMIES = 24; // in your Enemy Workshop
export const MAX_LEVEL_ENEMIES = 8; // in one level: one per symbol
/** The map symbols custom enemies use (nothing else in any grid uses them). */
export const ENEMY_SYMBOLS = ['@', '%', '&', '+', '?', '^', '~', '!'];
/** The bases: the 14 map enemies (a Sprinkle Swarm is its whole group). */
export const BASE_ENEMIES = EDIT_ENEMIES.filter((t) => t !== 'cookieShard').map((t) => (t === 'sprinkle' ? 'sprinkleSwarm' : t));
/** The config (and enemy type) a base uses: a swarm is made of sprinkles. */
export const cfgKey = (base) => (base === 'sprinkleSwarm' ? 'sprinkle' : base);

let byBase = null;
/** The numbers a custom enemy of this base can change: { key, label, normal, min, max, whole }. */
export function enemyNumbers(base) {
  if (!byBase) {
    byBase = new Map();
    for (const e of buildEntries().entries) {
      if (e.group !== 'enemies') continue;
      const b = e.thing === 'sprinkle' ? 'sprinkleSwarm' : e.thing;
      if (!byBase.has(b)) byBase.set(b, []);
      byBase.get(b).push({ key: e.path.slice(1).join('.'), label: e.label, normal: e.normal, min: e.min, max: e.max, whole: e.whole });
    }
  }
  return byBase.get(base) ?? [];
}
const numberFor = (base, key) => enemyNumbers(base).find((n) => n.key === key) ?? null;
const clampTo = (n, v) => {
  const c = Math.min(n.max, Math.max(n.min, v));
  return n.whole ? Math.round(c) : Number(c.toFixed(4));
};

/** A recipe with only known numbers, each clamped to its limits (null if the base isn't an enemy). */
export function cleanEnemy(r) {
  if (!r || !BASE_ENEMIES.includes(r.base)) return null;
  const values = {};
  for (const [key, v] of Object.entries(r.values ?? {})) {
    const n = numberFor(r.base, key);
    const x = Number(v);
    if (!n || !Number.isFinite(x)) continue;
    const c = clampTo(n, x);
    if (c !== n.normal) values[key] = c;
  }
  return { name: cleanName(r.name) || 'Custom enemy', base: r.base, color: COLORS[r.color] ? r.color : 'red', values };
}

/** The level file line for a recipe on a symbol. */
export function enemyLine(sym, r) {
  const nums = Object.entries(r.values).map(([k, v]) => `; ${k} ${v}`);
  return `enemy ${sym}: ${r.name}; base ${r.base}; color ${r.color}${nums.join('')}`;
}

/**
 * Read an 'enemy' line (the whole trimmed line). Returns { sym, recipe }.
 * Throws an Error with a plain message for a bad symbol, an unknown base,
 * color or number, or a value that isn't a number. Out-of-range numbers are
 * clamped (they still load).
 */
export function parseEnemyLine(line) {
  const m = /^enemy\s+(\S)\s*:\s*(.*)$/.exec(line);
  if (!m) throw new Error(`write an enemy line like 'enemy @: Spicy Loaf; base staleLoaf; health 300' (the symbol is one of ${ENEMY_SYMBOLS.join(' ')})`);
  const sym = m[1];
  if (!ENEMY_SYMBOLS.includes(sym)) throw new Error(`'${sym}' isn't a custom enemy symbol: pick one of ${ENEMY_SYMBOLS.join(' ')}`);
  const parts = m[2].split(';').map((p) => p.trim());
  const name = cleanName(parts.shift());
  if (!name) throw new Error(`give enemy ${sym} a name first, like 'enemy ${sym}: Spicy Loaf; base staleLoaf'`);
  const r = { name, base: null, color: 'red', values: {} };
  for (const part of parts) {
    if (!part) continue;
    const pm = /^([\w.]+)\s+(\S+)$/.exec(part);
    if (!pm) throw new Error(`'${part}' should be a name and a value, like 'health 300'`);
    const [, key, val] = pm;
    if (key === 'base') {
      if (!BASE_ENEMIES.includes(val)) throw new Error(`'${val}' isn't an enemy: pick one of ${BASE_ENEMIES.join(', ')}`);
      r.base = val;
    } else if (key === 'color') {
      if (!COLORS[val]) throw new Error(`'${val}' isn't a color: pick one of ${Object.keys(COLORS).join(', ')}`);
      r.color = val;
    } else {
      if (!r.base) throw new Error(`put the base first, like 'enemy ${sym}: ${name}; base staleLoaf; health 300'`);
      if (!numberFor(r.base, key)) throw new Error(`a ${r.base} has no number called '${key}' a custom enemy can change`);
      const x = Number(val);
      if (!Number.isFinite(x)) throw new Error(`'${val}' isn't a number (for ${key})`);
      r.values[key] = x;
    }
  }
  if (!r.base) throw new Error(`say which enemy it's based on, like 'base staleLoaf'`);
  return { sym, recipe: cleanEnemy(r) };
}

/**
 * A custom enemy's config: its base's (with any active edits) with the
 * recipe's numbers on top. The base's config object itself never changes.
 */
export function customEnemyCfg(r) {
  const cfg = structuredClone(CONFIG[cfgKey(r.base)]);
  cfg.noticeDistance ??= CONFIG.enemies.wakeDistance;
  for (const [key, v] of Object.entries(r.values)) {
    const path = key.split('.');
    let o = cfg;
    for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
    o[path[path.length - 1]] = v;
  }
  return cfg;
}
