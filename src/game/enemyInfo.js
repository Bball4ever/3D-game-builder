// Names and attack text for every enemy and boss, read from the config so the
// health bars (Show stats) and the Stats page always match how they play.
import { CONFIG } from '../config.js';
import { attackWordsOf, enemyNameIn } from './skins.js';

/** Enemy types in the order the Stats page lists them. */
export const ENEMY_TYPES = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkle', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie', 'cookieShard'];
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
  cinnamonSwirl: 'Cinnamon Swirl',
  iceCreamScoop: 'Ice Cream Scoop',
  jellyBouncer: 'Jelly Donut Bouncer',
  fortuneCookie: 'Fortune Cookie',
  cookieShard: 'Cookie Shard', // one of a Fortune Cookie's pieces
};

/** What an enemy type's attack does, e.g. "Bite 15" (in a skin's words: "Acorns 8"). */
function attackText(type, theme) {
  const c = CONFIG[type];
  const w = attackWordsOf(theme);
  if (type === 'moldyDough' || type === 'sprinkle' || type === 'cookieShard') return `Bite ${c.damage}`;
  if (type === 'crumbSpitter') return `${w.crumbs} ${CONFIG.crumb.damage}`;
  if (type === 'yeastBomb') return `Pop ${Math.round(c.popDamage * c.popMin)}–${c.popDamage}`;
  if (type === 'staleLoaf') return `Slam ${c.damage}`;
  if (type === 'creamPuff') return `Dive ${c.damage}`;
  if (type === 'pretzelRoller') return `Roll ${c.damage}`;
  if (type === 'waffleGuard') return `Swing ${c.damage} · Shield (front shots ${Math.round(c.shieldShare * 100)}%)`;
  if (type === 'sourdoughStarter') return `Makes ${w.makes} (${c.maxAlive} at once)`;
  if (type === 'popcornKernel') return `Pop: ${c.kernels} ${w.kernels} × ${c.kernelDamage}`;
  if (type === 'cinnamonSwirl') return `Ribbon ${c.damage} + ${Math.round((1 - c.slow) * 100)}% slower for ${c.slowTime} s`;
  if (type === 'iceCreamScoop') return `${w.scoop} ${c.damage} + ${w.puddle}`;
  if (type === 'jellyBouncer') return `Shockwave ${c.damage}`;
  if (type === 'fortuneCookie') return `Bite ${c.damage} · ${w.splits} ${c.shards} at half health`;
  return '';
}

/** A boss's attacks, e.g. ["Rolling pin 20", "Slam 25", ...]. */
function bossAttacks(key) {
  const c = CONFIG[key];
  if (key === 'boss') return [`Rolling pin ${c.pin.damage}`, `Slam ${c.slam.damage}`, `Touch ${c.contactDamage}/s`, 'Summons'];
  return [`Fruit chunk ${c.lob.damage}`, `Ice patches (${Math.round((1 - c.slam.slow) * 100)}% slower)`, `Touch ${c.contactDamage}/s`, 'Summons'];
}

/** An enemy type's name in a world skin (Santa's Toy Shop: "Coal Lump"), or the kitchen name. */
export function nameOf(type, theme) {
  return enemyNameIn(type, theme) ?? NAMES[type] ?? type;
}

/** The kitchen name and the Toy Shop name, for menus that show both: "Moldy Dough / Coal Lump". */
export function bothNames(type) {
  const x = enemyNameIn(type, 'christmas');
  return x ? `${NAMES[type] ?? type} / ${x}` : NAMES[type] ?? type;
}

/** { name, health, speed, attack } for an enemy type or a boss key, in a world skin's words. */
export function enemyInfo(type, theme) {
  const c = CONFIG[type];
  if (BOSS_TYPES.includes(type)) return { name: c.name, health: c.health, speed: c.speed, attack: bossAttacks(type).join(' · '), attacks: bossAttacks(type) };
  return { name: nameOf(type, theme), health: c.health, speed: c.speed, attack: attackText(type, theme) };
}
