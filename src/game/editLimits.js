// Step 23 part 1b: the allow-list of numbers the number editor (and later the
// Gun and Enemy Workshops) can change, and how far. Anything not listed here
// can't be edited. Every number in the editable parts of CONFIG is either an
// entry below or left out by a named rule (see `leftOut`), and a test checks it.
//
// Edits only ever apply in the Sandbox and custom levels (see edits.js).
import { CONFIG } from '../config.js';

export const EDIT_ENEMIES = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkle', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie', 'cookieShard', 'windupMouse', 'toySnowman'];
export const EDIT_BOSSES = ['boss', 'fruitcake'];
export const EDIT_HAZARDS = ['burner', 'oven', 'fridge', 'mixer', 'grease', 'ice', 'vent', 'icicle', 'cooker', 'snow', 'belt', 'spout'];

// --- The rules, by key name -------------------------------------------------
/** Never editable anywhere: prices, coins and drops, upgrade steps, and what shapes the map or the checker. */
const NEVER = new Set(['price', 'coins', 'donutChance', 'speedStep', 'rangeStep', 'ceilingHeight', 'bladeTop', 'thickness', 'minOpenDistance', 'maxOpenDistance', 'minCloseDelay', 'maxCloseDelay', 'mouthHeight', 'scopeZoom', 'recoilKick', 'waveSteps', 'clearance']);
/** Warnings and wind-ups: 1× to 4× only (they can never get shorter). */
const WARNINGS = new Set(['attackWindup', 'windup', 'fuseTime', 'diveWarning', 'coilTime', 'rattleTime', 'puffTime', 'crackTime', 'firstShotDelay', 'warning', 'shake']);
/** Knock and bump: 0.25× to 1×, so nothing can throw you out of a level. */
const KNOCKS = new Set(['knockUp', 'knockback', 'contactKnock', 'bumpUp', 'push']); // (a belt's push too)
/** Fast attacks and enemy speeds: 0.25× to 2×. */
const FAST = new Set(['speed', 'rollSpeed', 'diveSpeed', 'kernelSpeed', 'waveSpeed', 'speedScale']);
/** Hazard reach: 0.25× to 1.5×. */
const HAZARD_REACH = new Set(['reach', 'splashRadius', 'radius', 'hitRadius']);
/** Slows: 0.1 to 1 (a share of your speed), so strongest-wins still holds and a slow is never a speed boost. */
const SLOWS = new Set(['slow', 'minSpeed']);
/** Shares and chances: at most 1. */
const SHARES = new Set(['shieldShare', 'popMin', 'splashMin', 'at', 'lead', 'jumpShare', 'falloffMin', 'slamChance', 'summonChance']);
/** Counts that add enemies, and effect limits (Chromebook speed): normal or lower. */
const AT_MOST_NORMAL = new Set(['groupSize', 'shards', 'maxAlive', 'maxTotal', 'count', 'summonCount', 'summonMaxAlive', 'pool', 'maxPatches', 'maxPuddles', 'maxLines', 'maxOut', 'maxCount', 'kernels', 'pins', 'waves', 'chunks', 'patches']);
/** Whole numbers. */
const WHOLE = new Set(['mag', 'reserve', 'pellets', 'bounces', 'jumps', 'burnTicks', ...AT_MOST_NORMAL]);
/** Boss sizes and reach: 0.5× to 1×, so a boss never clips into its platform's walls. */
const BOSS_SHRINK = new Set(['range', 'waveRange']);
/** A custom-sized enemy still fits through a doorway and under a shelf's gap. */
export const SIZE_CAP = { width: 1.8, height: 3.4 };

const rule = (min, max, extra = {}) => ({ min, max, ...extra });

/**
 * The rule for one number: { min, max, whole } in absolute values, or a
 * string saying why it's left out. `group` is 'guns' | 'enemies' | 'bosses' |
 * 'hazards' | 'doors'; `key` is the number's own name; `path` its full path.
 */
export function ruleFor(group, path, key, normal) {
  if (typeof normal !== 'number') return 'not a number';
  if (NEVER.has(key)) return 'never editable';
  if (group === 'hazards' && path.join('.') === 'hazards.cooker.height') return 'shapes the map';
  if (group === 'doors' && ['height', 'thickness'].includes(key)) return 'shapes the map';
  if (normal === 0) return 'zero stays zero';
  const whole = WHOLE.has(key);
  const k = normal;
  const r = (lo, hi) => {
    let min = k * lo;
    let max = k * hi;
    if (whole) {
      min = Math.max(1, Math.ceil(min));
      max = Math.max(min, Math.floor(max));
    }
    return rule(Math.min(min, k), Math.max(max, k), { whole });
  };
  if (group === 'doors') {
    const D = CONFIG.doors;
    if (key === 'openDistance') return rule(D.minOpenDistance, D.maxOpenDistance);
    if (key === 'closeDelay') return rule(D.minCloseDelay, D.maxCloseDelay);
    return r(0.25, 4);
  }
  if (key === 'size' || path.includes('size')) {
    if (group === 'bosses') return r(0.5, 1);
    const axis = Number(path[path.length - 1]);
    const cap = axis === 1 ? SIZE_CAP.height : SIZE_CAP.width;
    const base = r(0.5, 2);
    if (group === 'enemies') base.max = Math.max(k, Math.min(base.max, cap));
    return base;
  }
  if (WARNINGS.has(key) || (key === 'flightTime' && group !== 'guns')) return r(1, 4);
  if (KNOCKS.has(key)) return r(0.25, 1);
  if (SLOWS.has(key)) return rule(0.1, 1);
  if (SHARES.has(key)) return rule(k * 0.25, Math.min(1, Math.max(k, k * 4)));
  if (AT_MOST_NORMAL.has(key)) return r(0.25, 1);
  if (key === 'pellets') return r(0.25, 2);
  if (group === 'bosses' && BOSS_SHRINK.has(key)) return r(0.5, 1);
  if ((group === 'enemies' || group === 'bosses') && FAST.has(key)) return r(0.25, 2);
  if (group === 'hazards' && key === 'gravity') return r(0.25, 1);
  if (group === 'hazards' && (HAZARD_REACH.has(key) || path.join('.') === 'hazards.vent.height')) return r(0.25, 1.5);
  return r(0.25, 4);
}

// --- Labels ----------------------------------------------------------------
const LABELS = {
  health: 'Health',
  speed: 'Speed (m/s)',
  damage: 'Damage',
  fireInterval: 'Time between shots (s)',
  mag: 'Magazine',
  reserve: 'Spare ammo',
  reloadTime: 'Reload time (s)',
  range: 'Range (m)',
  projectileSpeed: 'Shot speed (m/s)',
  pellets: 'Pellets per shot',
  attackRange: 'Attack range (m)',
  attackWindup: 'Attack warning (s)',
  attackCooldown: 'Time between attacks (s)',
  windup: 'Warning (s)',
  warning: 'Warning (s)',
  noticeDistance: 'Notice distance (m)',
  push: 'Push (m/s)',
  openDistance: 'Opens when you are this close (m)',
  closeDelay: 'Closes after (s)',
  knockback: 'Knockback',
  knockUp: 'Knock up',
  splashRadius: 'Splash size (m)',
  radius: 'Size (m)',
  standing: 'Spread standing (°)',
  moving: 'Spread moving (°)',
  air: 'Spread in the air (°)',
  perShot: 'Spread added per shot (°)',
  max: 'Most spread (°)',
  slow: 'Slow (share of your speed)',
  minSpeed: 'Slowest speed (share)',
  cycle: 'Cycle (s)',
  flare: 'Flame time (s)',
  puff: 'Puff time (s)',
  contactDamage: 'Touch damage',
  attackInterval: 'Time between attacks (s)',
};
const AXES = ['width', 'height', 'depth'];

/** A number's name in plain words, e.g. 'slam.waveSpeed' → 'Slam: wave speed'. */
export function labelFor(path) {
  const last = path[path.length - 1];
  if (/^\d$/.test(last)) {
    const owner = path[path.length - 2];
    return `${owner === 'size' ? 'Size' : words(owner)}: ${owner === 'size' ? AXES[Number(last)] : Number(last) === 0 ? 'min' : 'max'} (m)`;
  }
  const own = LABELS[last] ?? words(last);
  const parent = path.length > 3 ? path[path.length - 2] : null;
  return parent && !['accuracy'].includes(parent) ? `${words(parent)}: ${own.charAt(0).toLowerCase()}${own.slice(1)}` : own;
}
function words(s) {
  const w = s.replace(/([A-Z])/g, ' $1').toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
}

// --- The list ----------------------------------------------------------------
/**
 * Every editable number: { id ('guns.pistol.damage'), path, group, thing,
 * label, normal, min, max, whole }. Built from CONFIG's current values, so
 * call it before any edits apply (edits.js keeps the first copy).
 */
export function buildEntries() {
  const out = [];
  const left = [];
  const add = (group, thing, path, value) => {
    const key = path[path.length - 1];
    const ownKey = /^\d$/.test(key) ? path[path.length - 2] : key;
    const r = ruleFor(group, path, ownKey, value);
    if (typeof r === 'string') {
      left.push({ id: path.join('.'), why: r });
      return;
    }
    out.push({ id: path.join('.'), path, group, thing, label: labelFor(path), normal: value, ...r });
  };
  const walk = (group, thing, obj, path) => {
    for (const [k, v] of Object.entries(obj)) {
      const p = [...path, k];
      if (typeof v === 'number') add(group, thing, p, v);
      else if (Array.isArray(v)) {
        if (k === 'coins') left.push({ id: p.join('.'), why: 'never editable' });
        else v.forEach((x, i) => add(group, thing, [...p, String(i)], x));
      } else if (v && typeof v === 'object') walk(group, thing, v, p);
      else if (v !== null && typeof v !== 'string' && typeof v !== 'boolean') left.push({ id: p.join('.'), why: 'not a number' });
    }
  };
  for (const id of Object.keys(CONFIG.guns)) {
    if (typeof CONFIG.guns[id] === 'object') walk('guns', id, CONFIG.guns[id], ['guns', id]);
    else left.push({ id: `guns.${id}`, why: 'shared by every gun (feel, not stats)' });
  }
  for (const t of EDIT_ENEMIES) {
    walk('enemies', t, CONFIG[t], [t]);
    // Awareness: each enemy's own notice distance (today everyone uses the shared wake distance).
    if (CONFIG[t].noticeDistance === undefined) add('enemies', t, [t, 'noticeDistance'], CONFIG.enemies.wakeDistance);
  }
  for (const b of EDIT_BOSSES) walk('bosses', b, CONFIG[b], [b]);
  for (const h of EDIT_HAZARDS) walk('hazards', h, CONFIG.hazards[h], ['hazards', h]);
  walk('doors', 'doors', CONFIG.doors, ['doors']);
  return { entries: out, leftOut: left };
}

/** Pairs that must stay in order (first < second), checked after clamping. */
export const PAIRS = [
  ...EDIT_ENEMIES.flatMap((t) => [
    [`${t}.minDistance`, `${t}.maxDistance`],
    [`${t}.rollRange.0`, `${t}.rollRange.1`],
    [`${t}.hopRange.0`, `${t}.hopRange.1`],
  ]),
  ['cinnamonSwirl.maxDistance', 'cinnamonSwirl.reach'],
];

/** Hazard cycles keep their warning: cycle ≥ warning + active time + 0.5 s. */
export const CYCLES = [
  { cycle: 'hazards.burner.cycle', parts: ['hazards.burner.warning', 'hazards.burner.flare'] },
  { cycle: 'hazards.vent.cycle', parts: ['hazards.vent.warning', 'hazards.vent.puff'] },
];

/** Chances that share one roll: they can't add up past 1. */
export const CHANCE_SUMS = [['fruitcake.slamChance', 'fruitcake.summonChance']];
