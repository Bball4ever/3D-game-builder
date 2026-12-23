// Names and attack text for every enemy and boss, read from the config so the
// health bars (Show stats) and the Stats page always match how they play.
import { CONFIG } from '../config.js';

/** Enemy types in the order the Stats page lists them. */
export const ENEMY_TYPES = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkle', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel'];
/** Boss config keys. */
export const BOSS_TYPES = ['boss', 'fruitcake'];

const NAMES = {
  moldyDough: 'Moldy Dough',
  crumbSpitter: 'Crumb Spitter',
  yeastBomb: 'Yeast Bomb',
  staleLoaf: 'Stale Loaf',
  sprinkle: 'Sprinkle', // one of a Sprinkle Swarm
  creamPuff: 'Cream Puff',
  pretzelRoller: 'Pretzel Roller',
  waffleGuard: 'Waffle Guard',
  sourdoughStarter: 'Sourdough Starter',
  popcornKernel: 'Popcorn Kernel',
};

/** What an enemy type's attack does, e.g. "Bite 15". */
function attackText(type) {
  const c = CONFIG[type];
  if (type === 'moldyDough' || type === 'sprinkle') return `Bite ${c.damage}`;
  if (type === 'crumbSpitter') return `Crumbs ${CONFIG.crumb.damage}`;
  if (type === 'yeastBomb') return `Pop ${Math.round(c.popDamage * c.popMin)}–${c.popDamage}`;
  if (type === 'staleLoaf') return `Slam ${c.damage}`;
  if (type === 'creamPuff') return `Dive ${c.damage}`;
  if (type === 'pretzelRoller') return `Roll ${c.damage}`;
  if (type === 'waffleGuard') return `Swing ${c.damage} · Shield (front shots ${Math.round(c.shieldShare * 100)}%)`;
  if (type === 'sourdoughStarter') return `Makes Moldy Dough (${c.maxAlive} at once)`;
  if (type === 'popcornKernel') return `Pop: ${c.kernels} kernels × ${c.kernelDamage}`;
  return '';
}

/** A boss's attacks, e.g. ["Rolling pin 20", "Slam 25", ...]. */
function bossAttacks(key) {
  const c = CONFIG[key];
  if (key === 'boss') return [`Rolling pin ${c.pin.damage}`, `Slam ${c.slam.damage}`, `Touch ${c.contactDamage}/s`, 'Summons'];
  return [`Fruit chunk ${c.lob.damage}`, `Ice patches (${Math.round((1 - c.slam.slow) * 100)}% slower)`, `Touch ${c.contactDamage}/s`, 'Summons'];
}

/** { name, health, speed, attack } for an enemy type or a boss key. */
export function enemyInfo(type) {
  const c = CONFIG[type];
  if (BOSS_TYPES.includes(type)) return { name: c.name, health: c.health, speed: c.speed, attack: bossAttacks(type).join(' · '), attacks: bossAttacks(type) };
  return { name: NAMES[type] ?? type, health: c.health, speed: c.speed, attack: attackText(type) };
}
