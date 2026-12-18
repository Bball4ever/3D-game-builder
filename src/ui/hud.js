import { CONFIG } from '../config.js';

const $ = (id) => document.getElementById(id);
const BANNER_TIME = 2;

/** On-screen HUD: crosshair, health, coins, wave, banner and hurt flash. */
export function createHud() {
  const hud = $('hud');
  const healthFill = $('healthFill');
  const healthText = $('healthText');
  const coinText = $('coinText');
  const waveText = $('waveText');
  const banner = $('waveBanner');
  const hurtFlash = $('hurtFlash');
  let bannerTimer = 0;
  let hurtTimer = 0;
  let last = 0;
  const shown = {};

  // Only touch the DOM when a value changes.
  function set(el, key, value) {
    if (shown[key] === value) return;
    shown[key] = value;
    el.textContent = value;
  }

  return {
    update({ health, maxHealth, coins, wave, enemiesLeft, playing }) {
      const now = performance.now() / 1000;
      const frame = last ? now - last : 0;
      last = now;

      hud.classList.toggle('playing', playing);
      set(healthText, 'health', String(Math.ceil(health)));
      const pct = `${(health / maxHealth) * 100}%`;
      if (shown.pct !== pct) {
        shown.pct = pct;
        healthFill.style.width = pct;
        healthFill.classList.toggle('low', health / maxHealth <= 0.3);
      }
      set(coinText, 'coins', String(coins));
      set(waveText, 'wave', `Wave ${wave} · ${enemiesLeft} left`);

      if (playing) {
        bannerTimer = Math.max(0, bannerTimer - frame);
        hurtTimer = Math.max(0, hurtTimer - frame);
      }
      banner.style.opacity = String(Math.min(1, bannerTimer / 0.5));
      hurtFlash.style.opacity = String((hurtTimer / CONFIG.player.hurtFlashTime) * 0.5);
    },
    showBanner(text) {
      banner.textContent = text;
      bannerTimer = BANNER_TIME;
    },
    hurt() {
      hurtTimer = CONFIG.player.hurtFlashTime;
    },
  };
}
