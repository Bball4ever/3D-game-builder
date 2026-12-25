// Everything bought in the shop, saved in the browser until Reset Progress:
// guns owned, gun and player upgrades, armor level, the 2 guns you last picked,
// the rolling pin smack's upgrade level, and
// the Cherry Bombs you carry (with the world they were carried in), and which
// Secret Stash coins and free upgrades you've already taken.
import { CONFIG } from '../config.js';
import { getCoins, spendCoins } from './wallet.js';

const STORAGE_KEY = 'doughm.shop.v1';
const G = CONFIG.guns;
const U = CONFIG.upgrades;
const A = CONFIG.armor;
const BOMB = CONFIG.bomb;
const SM = CONFIG.smack;

/** Shop guns in display order (the pistol is always owned). */
export const GUN_IDS = ['pistol', 'shotgun', 'whisk', 'baguette', 'frosting', 'sniper', 'cutter', 'zapper', 'chili', 'croissant', 'gumdrop', 'mortar'];
export const GUN_STATS = ['damage', 'fireRate', 'ammo', 'reload', 'accuracy'];
export const MAX_UPGRADE = 3;
const listeners = new Set();

function fresh() {
  return { guns: ['pistol'], gunUpgrades: {}, health: 0, speed: 0, dash: 0, armor: 0, loadout: ['pistol'], smack: 0, bombs: 0, bombWorld: null, secretClaims: [] };
}

function load() {
  const state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      const lvl = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
      if (Array.isArray(saved.guns)) {
        state.guns = GUN_IDS.filter((id) => id === 'pistol' || saved.guns.includes(id));
      }
      for (const id of state.guns) {
        const up = saved.gunUpgrades?.[id];
        if (up) state.gunUpgrades[id] = Object.fromEntries(GUN_STATS.map((s) => [s, lvl(up[s], MAX_UPGRADE)]));
      }
      state.health = lvl(saved.health, MAX_UPGRADE);
      state.speed = lvl(saved.speed, MAX_UPGRADE);
      state.dash = lvl(saved.dash, MAX_UPGRADE);
      state.armor = lvl(saved.armor, A.levels.length);
      state.bombs = lvl(saved.bombs, BOMB.carry);
      state.bombWorld = Number.isInteger(saved.bombWorld) ? saved.bombWorld : null;
      if (Array.isArray(saved.secretClaims)) state.secretClaims = saved.secretClaims.filter((x) => typeof x === 'string');
      state.smack = lvl(saved.smack, MAX_UPGRADE);
      // The pick: a list of 2 guns now. An old save held one gun next to the pistol (or null).
      if (Array.isArray(saved.loadout)) state.loadout = saved.loadout;
      else if (typeof saved.loadout === 'string' && saved.loadout !== 'pistol') state.loadout = ['pistol', saved.loadout];
      state.loadout = tidyLoadout(state.loadout, state.guns);
    }
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
  return state;
}

/**
 * A pick you can carry: guns you own, no repeats, at most 2. Owning only the
 * pistol means the pistol alone; owning exactly 2 guns means both (pistol
 * first). With 3 or more owned it may be short (an old save): the pick screen
 * then asks for 2.
 */
function tidyLoadout(list, owned) {
  if (owned.length <= 2) return [...owned];
  const out = [];
  for (const id of Array.isArray(list) ? list : []) {
    if (owned.includes(id) && !out.includes(id) && out.length < 2) out.push(id);
  }
  return out.length ? out : ['pistol'];
}

let state = load();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable: purchases still count this session.
  }
  for (const fn of listeners) fn();
}

export function onShopChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const ownsGun = (id) => state.guns.includes(id);
export const ownedGuns = () => [...state.guns];
const gunLevel = (gunId, stat) => state.gunUpgrades[gunId]?.[stat] ?? 0;
const savedGunLevel = gunLevel;

/**
 * Shop items are strings:
 *   'gun:<id>'               buy a gun
 *   'up:<gunId>:<stat>'      gun upgrade (damage, fireRate, ammo, reload, accuracy)
 *   'health' | 'speed' | 'dash'   player upgrades (dash: a shorter Dash cooldown)
 *   'armor'                  next armor level
 *   'bomb'                   one Cherry Bomb (level = how many you carry)
 *   'smack'                  the rolling pin smack's upgrade
 */
export function itemLevel(item) {
  const [kind, a, b] = item.split(':');
  if (kind === 'gun') return ownsGun(a) ? 1 : 0;
  if (kind === 'up') return gunLevel(a, b);
  if (kind === 'health') return state.health;
  if (kind === 'speed') return state.speed;
  if (kind === 'dash') return state.dash;
  if (kind === 'armor') return state.armor;
  if (kind === 'bomb') return state.bombs;
  if (kind === 'smack') return state.smack;
  return 0;
}

export function itemMaxLevel(item) {
  const [kind, a, b] = item.split(':');
  if (kind === 'gun') return 1;
  if (kind === 'up') return MAX_UPGRADE;
  if (kind === 'armor') return A.levels.length;
  if (kind === 'bomb') return BOMB.carry;
  return MAX_UPGRADE;
}

/** Price of the next level, or null if it's maxed out (or not for sale). */
export function price(item) {
  const level = itemLevel(item);
  if (level >= itemMaxLevel(item)) return null;
  const [kind, a] = item.split(':');
  if (kind === 'gun') return G[a].price;
  if (kind === 'up') return ownsGun(a) ? U.gunPrices[level] : null;
  if (kind === 'health') return U.maxHealth.prices[level];
  if (kind === 'speed') return U.moveSpeed.prices[level];
  if (kind === 'dash') return U.dashCooldown.prices[level];
  if (kind === 'armor') return A.prices[level];
  if (kind === 'bomb') return BOMB.price;
  if (kind === 'smack') return SM.upgrade.prices[level];
  return null;
}

/** Buy the next level of an item. Returns false if it's maxed or you can't afford it. */
export function buy(item) {
  const cost = price(item);
  if (cost === null || cost > getCoins() || !spendCoins(cost)) return false;
  const [kind, a, b] = item.split(':');
  if (kind === 'gun') {
    state.guns = GUN_IDS.filter((id) => id === a || state.guns.includes(id));
    state.loadout = tidyLoadout(state.loadout, state.guns); // your first gun is picked for you
  } else if (kind === 'up') {
    state.gunUpgrades[a] = { damage: 0, fireRate: 0, ammo: 0, reload: 0, accuracy: 0, ...state.gunUpgrades[a] };
    state.gunUpgrades[a][b]++;
  } else if (kind === 'health' || kind === 'speed' || kind === 'dash' || kind === 'armor') {
    state[kind]++;
  } else if (kind === 'bomb') {
    state.bombs++;
  } else if (kind === 'smack') {
    state.smack++;
  }
  save();
  return true;
}

/** The guns you carry, slot 1 first: 2 guns, or just the pistol if that's all you own. */
export function getLoadout() {
  return [...state.loadout];
}

/** Save a pick. It must be 2 different guns you own (or the pistol alone, if that's all you own). */
export function setLoadout(list) {
  if (!Array.isArray(list)) return false;
  const want = Math.min(2, state.guns.length);
  if (list.length !== want || new Set(list).size !== list.length || !list.every(ownsGun)) return false;
  state.loadout = [...list];
  save();
  return true;
}

/** The rolling pin smack's numbers at its upgrade level: +damageStep damage and +speedStep swings a second per level. */
export function smackStats(level = state.smack) {
  return {
    level,
    damage: SM.damage * (1 + SM.upgrade.damageStep * level),
    cooldown: SM.cooldown / (1 + SM.upgrade.speedStep * level),
    range: SM.range,
  };
}

/** Magazine size at an ammo upgrade level: small ones grow 1 round a level, bigger ones by `ammoStep`. */
export function magSize(mag, level) {
  return mag <= U.smallMag ? mag + level : Math.round(mag * (1 + U.ammoStep * level));
}

/**
 * A gun's numbers after upgrades: `mag` (shots per magazine), `reserve` (spare
 * ammo, null = unlimited) and `reloadTime`.
 */
export function gunStats(gunId, { upgrades = true } = {}) {
  const base = G[gunId];
  // The Sandbox carries any gun with no upgrades.
  const gunLevel = upgrades ? savedGunLevel : () => 0;
  const ammoLevel = gunLevel(gunId, 'ammo');
  if (base.returns) return returnerStats(gunId, base, ammoLevel, gunLevel);
  return {
    ...base,
    id: gunId,
    damage: base.damage * (1 + U.damageStep * gunLevel(gunId, 'damage')),
    fireInterval: base.fireInterval / (1 + U.fireRateStep * gunLevel(gunId, 'fireRate')),
    mag: magSize(base.mag, ammoLevel),
    reserve: base.reserve === null ? null : Math.round(base.reserve * (1 + U.ammoStep * ammoLevel)),
    reloadTime: base.reloadTime * (1 - U.reloadStep * gunLevel(gunId, 'reload')),
    accuracy: steadier(base.accuracy, gunLevel(gunId, 'accuracy')),
  };
}

/**
 * A thrown gun that comes back (the Croissant Boomerang): `mag` is how many you
 * own. Fire rate makes it fly faster (the time between throws stays), Ammo
 * gives a second one and then more range, Reload shortens the catch time.
 */
function returnerStats(gunId, base, ammoLevel, gunLevel) {
  return {
    ...base,
    id: gunId,
    damage: base.damage * (1 + U.damageStep * gunLevel(gunId, 'damage')),
    flySpeed: base.flySpeed * (1 + (base.speedStep ?? U.fireRateStep) * gunLevel(gunId, 'fireRate')),
    mag: Math.min(base.maxCount, base.mag + (ammoLevel > 0 ? 1 : 0)),
    reserve: null,
    outRange: base.outRange + base.rangeStep * Math.max(0, ammoLevel - 1),
    reloadTime: base.reloadTime * (1 - U.reloadStep * gunLevel(gunId, 'reload')),
    accuracy: steadier(base.accuracy, gunLevel(gunId, 'accuracy')),
  };
}

/** A gun's accuracy after its Accuracy upgrade: less moving, air and firing spread; standing stays. */
function steadier(a, level) {
  if (!a) return a;
  const k = 1 - U.accuracyStep * level;
  return { ...a, moving: a.standing + (a.moving - a.standing) * k, air: a.standing + (a.air - a.standing) * k, perShot: a.perShot * k, max: a.max * k };
}

/** Your character's numbers after upgrades. */
export function playerStats() {
  return {
    maxHealth: CONFIG.player.maxHealth + U.maxHealth.step * state.health,
    walkSpeed: CONFIG.move.walkSpeed + U.moveSpeed.step * state.speed,
    dashCooldown: +(CONFIG.move.dash.cooldown - U.dashCooldown.step * state.dash).toFixed(2),
    armor: state.armor ? A.levels[state.armor - 1] : 0,
  };
}

/** Cherry Bombs you carry in the main game. */
export const getBombs = () => state.bombs;

export function setBombs(n) {
  const v = Math.max(0, Math.min(BOMB.carry, Math.floor(n)));
  if (v === state.bombs) return;
  state.bombs = v;
  save();
}

/**
 * Entering world `w` (or starting it from its first level, `first`): you're
 * topped up to the starting count, and keep more if you carry more. Bombs
 * carry through deaths and levels in a world.
 */
export function enterWorld(w, first = false) {
  if (state.bombWorld === w && !first) return;
  state.bombWorld = w;
  state.bombs = Math.max(state.bombs, BOMB.startCount);
  save();
}

/**
 * Upgrades a Secret Stash's gift can raise for free: every gun upgrade of a gun
 * you own, health, speed, Dash, armor and the smack, if they aren't maxed yet.
 */
export function freeUpgradeItems() {
  const items = [];
  for (const id of state.guns) for (const stat of GUN_STATS) items.push(`up:${id}:${stat}`);
  items.push('health', 'speed', 'dash', 'armor', 'smack');
  return items.filter((item) => itemLevel(item) < itemMaxLevel(item));
}

/** Raise an upgrade one level for free (a Secret Stash's gift). */
export function freeUpgrade(item) {
  if (!freeUpgradeItems().includes(item)) return false;
  const [kind, a, b] = item.split(':');
  if (kind === 'up') {
    state.gunUpgrades[a] = { damage: 0, fireRate: 0, ammo: 0, reload: 0, accuracy: 0, ...state.gunUpgrades[a] };
    state.gunUpgrades[a][b]++;
  } else {
    state[kind]++;
  }
  save();
  return true;
}

/** Secret Stash coins and gifts are taken once ever: `key` is like 'level2.txt:1:coins'. */
export const secretClaimed = (key) => state.secretClaims.includes(key);
export function claimSecret(key) {
  if (secretClaimed(key)) return;
  state.secretClaims.push(key);
  save();
}

/** Forget every purchase (Reset Progress). */
export function resetShop() {
  state = fresh();
  save();
}
