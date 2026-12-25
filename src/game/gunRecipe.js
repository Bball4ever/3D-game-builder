// Step 23 part 2: custom gun recipes. A custom gun is a base gun (any of the 12)
// with its own name, color and numbers. The numbers follow the same limits as
// the number editor (src/game/editLimits.js). This module has no saved state,
// so the level parser and checker can use it too.
//
// In a level file a custom gun is one line above the map:
//   gun: Spicy Popper; base pistol; color red; damage 30; fireInterval 0.2
// (each number is a config name of the base gun, like the number editor's).
import { CONFIG } from '../config.js';
import { buildEntries } from './editLimits.js';

export const MAX_CUSTOM_GUNS = 12; // in your Gun Workshop
export const MAX_LEVEL_GUNS = 4; // in one level
export const MAX_GUN_NAME = 20;
/** The 10 colors a custom gun (or enemy) can be. */
export const COLORS = {
  red: '#d94040',
  orange: '#f08a24',
  yellow: '#f2d03b',
  green: '#4caf50',
  teal: '#26a69a',
  blue: '#3b82f6',
  purple: '#8e5bd6',
  pink: '#f06fa8',
  white: '#f2f2f2',
  brown: '#8d5a3b',
};
export const BASE_GUNS = () => Object.keys(CONFIG.guns).filter((id) => CONFIG.guns[id]?.name);

let byBase = null;
/**
 * The numbers a custom gun of this base can change: the number editor's gun
 * numbers, less the croissant's magazine (how many you hold is its own limit).
 * Each: { key ('damage', 'accuracy.moving'...), label, normal, min, max, whole }.
 */
export function gunNumbers(base) {
  if (!byBase) {
    byBase = new Map();
    for (const e of buildEntries().entries) {
      if (e.group !== 'guns') continue;
      const key = e.path.slice(2).join('.');
      if (CONFIG.guns[e.thing]?.returns && key === 'mag') continue;
      if (!byBase.has(e.thing)) byBase.set(e.thing, []);
      byBase.get(e.thing).push({ key, label: e.label, normal: e.normal, min: e.min, max: e.max, whole: e.whole });
    }
  }
  return byBase.get(base) ?? [];
}
const numberFor = (base, key) => gunNumbers(base).find((n) => n.key === key) ?? null;

/** A clean name: no ';' or line breaks (they'd break the level line), at most 20 letters. */
export const cleanName = (name) =>
  String(name ?? '')
    .replace(/[;\r\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_GUN_NAME);

const clampTo = (n, v) => {
  const c = Math.min(n.max, Math.max(n.min, v));
  return n.whole ? Math.round(c) : Number(c.toFixed(4));
};

/** A recipe with only known numbers, each clamped to its limits (null if the base isn't a gun). */
export function cleanGun(g) {
  if (!g || !BASE_GUNS().includes(g.base)) return null;
  const values = {};
  for (const [key, v] of Object.entries(g.values ?? {})) {
    const n = numberFor(g.base, key);
    const x = Number(v);
    if (!n || !Number.isFinite(x)) continue;
    const c = clampTo(n, x);
    if (c !== n.normal) values[key] = c;
  }
  return { name: cleanName(g.name) || CONFIG.guns[g.base].name, base: g.base, color: COLORS[g.color] ? g.color : 'red', values };
}

/** The level file line for a recipe. */
export function gunLine(g) {
  const nums = Object.entries(g.values).map(([k, v]) => `; ${k} ${v}`);
  return `gun: ${g.name}; base ${g.base}; color ${g.color}${nums.join('')}`;
}

/**
 * Read a 'gun:' line's text (after 'gun:'). Throws an Error with a plain message
 * for an unknown base, color or number, or a number that isn't one. Numbers
 * outside the limits are clamped (they still load).
 */
export function parseGunLine(text) {
  const parts = String(text).split(';').map((p) => p.trim());
  const name = cleanName(parts.shift());
  if (!name) throw new Error("give the gun a name first, like 'gun: Spicy Popper; base pistol'");
  const g = { name, base: null, color: 'red', values: {} };
  for (const part of parts) {
    if (!part) continue;
    const m = /^([\w.]+)\s+(\S+)$/.exec(part);
    if (!m) throw new Error(`'${part}' should be a name and a value, like 'damage 30'`);
    const [, key, val] = m;
    if (key === 'base') {
      if (!BASE_GUNS().includes(val)) throw new Error(`'${val}' isn't a gun: pick one of ${BASE_GUNS().join(', ')}`);
      g.base = val;
    } else if (key === 'color') {
      if (!COLORS[val]) throw new Error(`'${val}' isn't a color: pick one of ${Object.keys(COLORS).join(', ')}`);
      g.color = val;
    } else {
      if (!g.base) throw new Error("put the base first, like 'gun: Spicy Popper; base pistol; damage 30'");
      if (!numberFor(g.base, key)) throw new Error(`the ${CONFIG.guns[g.base].name} has no number called '${key}' a custom gun can change`);
      const x = Number(val);
      if (!Number.isFinite(x)) throw new Error(`'${val}' isn't a number (for ${key})`);
      g.values[key] = x;
    }
  }
  if (!g.base) throw new Error("say which gun it's based on, like 'base pistol'");
  return cleanGun(g);
}

/** A custom gun's numbers: its base's numbers (no upgrades) with the recipe's on top. */
export function customGunStats(g, baseStats) {
  const stats = structuredClone(baseStats);
  for (const [key, v] of Object.entries(g.values)) {
    const path = key.split('.');
    let o = stats;
    for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
    o[path[path.length - 1]] = v;
  }
  if (stats.returns) stats.mag = Math.min(stats.maxCount, stats.mag); // (a croissant's count stays within its limit)
  return { ...stats, name: g.name, color: g.color, custom: true };
}
