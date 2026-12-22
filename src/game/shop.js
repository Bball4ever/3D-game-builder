// Everything bought in the shop, saved in the browser until Reset Progress:
// guns owned, gun and player upgrades, armor level and the gun you last picked.
import { CONFIG } from '../config.js';
import { getCoins, spendCoins } from './wallet.js';

const STORAGE_KEY = 'doughm.shop.v1';
const G = CONFIG.guns;
const U = CONFIG.upgrades;
const A = CONFIG.armor;

/** Shop guns in display order (the pistol is always owned). */
export const GUN_IDS = ['pistol', 'shotgun', 'whisk', 'baguette', 'frosting', 'sniper', 'cutter'];
export const GUN_STATS = ['damage', 'fireRate', 'ammo', 'reload'];
export const MAX_UPGRADE = 3;
const listeners = new Set();

function fresh() {
  return { guns: ['pistol'], gunUpgrades: {}, health: 0, speed: 0, dash: 0, armor: 0, loadout: null };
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
      if (state.guns.includes(saved.loadout) && saved.loadout !== 'pistol') state.loadout = saved.loadout;
    }
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
  return state;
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

/**
 * Shop items are strings:
 *   'gun:<id>'               buy a gun
 *   'up:<gunId>:<stat>'      gun upgrade (damage, fireRate, ammo, reload)
 *   'health' | 'speed' | 'dash'   player upgrades (dash: a shorter Dash cooldown)
 *   'armor'                  next armor level
 */
export function itemLevel(item) {
  const [kind, a, b] = item.split(':');
  if (kind === 'gun') return ownsGun(a) ? 1 : 0;
  if (kind === 'up') return gunLevel(a, b);
  if (kind === 'health') return state.health;
  if (kind === 'speed') return state.speed;
  if (kind === 'dash') return state.dash;
  if (kind === 'armor') return state.armor;
  return 0;
}

export function itemMaxLevel(item) {
  const [kind, a, b] = item.split(':');
  if (kind === 'gun') return 1;
  if (kind === 'up') return MAX_UPGRADE;
  if (kind === 'armor') return A.levels.length;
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
  return null;
}

/** Buy the next level of an item. Returns false if it's maxed or you can't afford it. */
export function buy(item) {
  const cost = price(item);
  if (cost === null || cost > getCoins() || !spendCoins(cost)) return false;
  const [kind, a, b] = item.split(':');
  if (kind === 'gun') {
    state.guns = GUN_IDS.filter((id) => id === a || state.guns.includes(id));
    if (!state.loadout) state.loadout = a; // your first gun is picked for you
  } else if (kind === 'up') {
    state.gunUpgrades[a] = { damage: 0, fireRate: 0, ammo: 0, reload: 0, ...state.gunUpgrades[a] };
    state.gunUpgrades[a][b]++;
  } else if (kind === 'health' || kind === 'speed' || kind === 'dash' || kind === 'armor') {
    state[kind]++;
  }
  save();
  return true;
}

/** The gun you carry next to the pistol, or null for pistol only. */
export function getLoadout() {
  return state.loadout;
}

export function setLoadout(gunId) {
  if (gunId !== null && (!ownsGun(gunId) || gunId === 'pistol')) return;
  state.loadout = gunId;
  save();
}

/** Magazine size at an ammo upgrade level: small ones grow 1 round a level, bigger ones by `ammoStep`. */
export function magSize(mag, level) {
  return mag <= U.smallMag ? mag + level : Math.round(mag * (1 + U.ammoStep * level));
}

/**
 * A gun's numbers after upgrades: `mag` (shots per magazine), `reserve` (spare
 * ammo, null = unlimited) and `reloadTime`.
 */
export function gunStats(gunId) {
  const base = G[gunId];
  const ammoLevel = gunLevel(gunId, 'ammo');
  return {
    ...base,
    id: gunId,
    damage: base.damage * (1 + U.damageStep * gunLevel(gunId, 'damage')),
    fireInterval: base.fireInterval / (1 + U.fireRateStep * gunLevel(gunId, 'fireRate')),
    mag: magSize(base.mag, ammoLevel),
    reserve: base.reserve === null ? null : Math.round(base.reserve * (1 + U.ammoStep * ammoLevel)),
    reloadTime: base.reloadTime * (1 - U.reloadStep * gunLevel(gunId, 'reload')),
  };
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

/** Forget every purchase (Reset Progress). */
export function resetShop() {
  state = fresh();
  save();
}
