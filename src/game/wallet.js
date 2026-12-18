// The player's coin total, saved in the browser so it survives reloads and deaths.
const STORAGE_KEY = 'doughm.coins.v1';

function load() {
  try {
    const n = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

let coins = load();

export function getCoins() {
  return coins;
}

export function addCoins(n) {
  coins += n;
  try {
    localStorage.setItem(STORAGE_KEY, String(coins));
  } catch {
    // Storage unavailable: coins still count for this session.
  }
  return coins;
}
