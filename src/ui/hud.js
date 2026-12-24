import { CONFIG } from '../config.js';

const $ = (id) => document.getElementById(id);
const H = CONFIG.hud;
const DAMAGE_MARKERS = 4;

/**
 * On-screen HUD: crosshair, hit marker, health, armor, gun and ammo, coins,
 * goal, banner, red hurt flash and damage-direction markers.
 */
/** Seconds as m:ss. */
// Little cookie-cutter outlines for the Keys box (red heart, blue star, yellow gingerbread man).
const KEY_SHAPES = {
  red: 'M13 22 C4 15 2 11 2 7.5 A5 5 0 0 1 13 6 A5 5 0 0 1 24 7.5 C24 11 22 15 13 22 Z',
  blue: 'M13 2 L15.8 9.6 L24 9.8 L17.5 14.8 L19.8 22.6 L13 18 L6.2 22.6 L8.5 14.8 L2 9.8 L10.2 9.6 Z',
  yellow: 'M10.5 8 A4 4 0 1 1 15.5 8 L22 9 L22.5 12 L17 12.5 L17.5 16 L21 23 L17.5 24 L13 18 L8.5 24 L5 23 L8.5 16 L9 12.5 L3.5 12 L4 9 Z',
};
const keyRgb = (c) => `rgb(${CONFIG.keys.colors[c].map((v) => Math.round(v * 255)).join(',')})`;
const keyIcon = (c) => `<svg viewBox="0 0 26 26" data-key="${c}"><path d="${KEY_SHAPES[c]}" stroke="${keyRgb(c)}"/></svg>`;

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createHud() {
  const hud = $('hud');
  const healthFill = $('healthFill');
  const healthText = $('healthText');
  const coinText = $('coinText');
  const goalText = $('goalText');
  const parTimer = $('parTimer');
  const banner = $('waveBanner');
  const hurtFlash = $('hurtFlash');
  const hitMarker = $('hitMarker');
  const scopeEl = $('scopeOverlay');
  const crosshairEl = $('crosshair');
  const armorBox = $('armorBox');
  const armorFill = $('armorFill');
  const armorText = $('armorText');
  const gunName = $('gunName');
  const ammoText = $('ammoText');
  const magText = $('magText');
  const reserveText = $('reserveText');
  const outText = $('outText');
  const reloadRing = $('reloadRing');
  const bossBar = $('bossBar');
  const bossName = $('bossName');
  const bossFill = $('bossFill');
  const dashBox = $('dashBox');
  const keyBox = $('keyBox');
  const keyIcons = $('keyIcons');
  const dashRing = $('dashRing');
  const dashText = $('dashText');
  const smackBox = $('smackBox');
  const smackRing = $('smackRing');
  const smackText = $('smackText');
  const bombBox = $('bombBox');
  const bombText = $('bombText');
  const throwArc = $('throwArc');

  // Damage-direction markers: created once, reused oldest-first.
  const markerLayer = $('damageMarkers');
  const markers = [];
  for (let i = 0; i < DAMAGE_MARKERS; i++) {
    const el = document.createElement('div');
    el.className = 'damage-marker';
    markerLayer.append(el);
    markers.push({ el, from: null, timer: 0, born: 0 });
  }

  let bannerTimer = 0;
  let hurtTimer = 0;
  let hitTimer = 0;
  let hitDuration = 1;
  let hitFresh = false; // a new hit marker skips one countdown so it's always drawn
  let last = 0;
  let serial = 0;
  const shown = {};

  // Only touch the DOM when a value changes.
  function set(el, key, value) {
    if (shown[key] === value) return;
    shown[key] = value;
    el.textContent = value;
  }

  return {
    update({ health, maxHealth, armor, maxArmor, gun, coins, goal, escaping, time = 0, par = 0, playerPos, playerYaw, playing, boss = null, scopeOverlay = false, dash = null, smack = null, bombs = null, keys = [], aimCenter = false, spreadPx = 0, out = null }) {
      const now = performance.now() / 1000;
      const frame = last ? now - last : 0;
      last = now;
      const tick = playing ? frame : 0; // timers pause with the game

      hud.classList.toggle('playing', playing);
      scopeEl.hidden = !scopeOverlay;
      crosshairEl.style.visibility = scopeOverlay ? 'hidden' : '';
      // Gold while your aim is on an enemy's or boss's center.
      crosshairEl.classList.toggle('center', aimCenter);
      scopeEl.classList.toggle('center', aimCenter);
      // The crosshair lines sit just outside where a shot could land (at least 2 px out).
      const gap = `${Math.max(2, Math.round(spreadPx))}px`;
      if (shown.gap !== gap) {
        shown.gap = gap;
        crosshairEl.style.setProperty('--gap', gap);
        scopeEl.style.setProperty('--gap', `${Math.round(spreadPx)}px`);
      }
      set(healthText, 'health', String(Math.ceil(health)));
      const pct = `${(health / maxHealth) * 100}%`;
      if (shown.pct !== pct) {
        shown.pct = pct;
        healthFill.style.width = pct;
        healthFill.classList.toggle('low', health / maxHealth <= 0.3);
      }
      armorBox.hidden = !maxArmor;
      set(armorText, 'armor', String(Math.ceil(armor)));
      const armorPct = maxArmor ? `${(armor / maxArmor) * 100}%` : '0%';
      if (shown.armorPct !== armorPct) {
        shown.armorPct = armorPct;
        armorFill.style.width = armorPct;
      }
      set(gunName, 'gun', gun.name);
      // Magazine / reserve, like "2 / 22" (the pistol's reserve is unlimited);
      // the Croissant shows how many are in hand / how many you own.
      set(magText, 'mag', String(gun.mag));
      set(reserveText, 'reserve', gun.returns ? String(gun.magSize) : gun.reserve === null ? '∞' : String(gun.reserve));
      // Gumdrops: how many are out of the most you can have out.
      outText.hidden = out === undefined || out === null;
      if (!outText.hidden) set(outText, 'out', `Out ${out.count} / ${out.max}`);
      magText.classList.toggle('empty', gun.mag === 0);
      ammoText.classList.toggle('empty', gun.mag === 0 && gun.reserve === 0);
      // Reload circle around the crosshair.
      reloadRing.hidden = gun.reload === null;
      const reloadK = gun.reload === null ? '' : gun.reload.toFixed(2);
      if (shown.reloadK !== reloadK) {
        shown.reloadK = reloadK;
        if (gun.reload !== null) reloadRing.style.setProperty('--k', reloadK);
      }
      // Dash: fills while cooling down; 'used' after your air dash until you land.
      if (dash) {
        const k = Math.min(1, Math.max(0, dash.charge)).toFixed(2);
        if (shown.dashK !== k) {
          shown.dashK = k;
          dashRing.style.setProperty('--k', k);
        }
        const used = dash.ready && !dash.usable;
        dashBox.classList.toggle('ready', dash.usable);
        dashBox.classList.toggle('used', used);
        set(dashText, 'dashText', dash.usable ? 'Ready' : used ? 'Used' : `${dash.left.toFixed(1)} s`);
      }
      // Smack: fills while cooling down; with no key, a reminder to set one.
      if (smack) {
        const k = Math.min(1, Math.max(0, smack.charge)).toFixed(2);
        if (shown.smackK !== k) {
          shown.smackK = k;
          smackRing.style.setProperty('--k', k);
        }
        smackBox.classList.toggle('ready', smack.ready && smack.bound);
        smackBox.classList.toggle('unbound', !smack.bound);
        set(smackText, 'smackText', !smack.bound ? 'Set a key in Settings' : smack.ready ? 'Ready' : `${smack.left.toFixed(1)} s`);
      }
      // Cherry Bombs: the count, a flash when you try to throw with none, and the throw-power arc while you hold.
      if (bombs) {
        set(bombText, 'bombs', `× ${bombs.count}`);
        bombBox.classList.toggle('none', bombs.count === 0);
        if (bombs.empty && !bombBox.classList.contains('flash')) {
          bombBox.classList.add('flash');
          setTimeout(() => bombBox.classList.remove('flash'), 600);
        }
        throwArc.hidden = bombs.charge === null;
        const k = bombs.charge === null ? '' : bombs.charge.toFixed(2);
        if (shown.throwK !== k) {
          shown.throwK = k;
          if (bombs.charge !== null) throwArc.style.setProperty('--k', k);
          throwArc.classList.toggle('full', bombs.charge === 1);
        }
      }
      // Keys: the cookie cutters you hold in this level, in color.
      const keyList = keys.join(',');
      if (shown.keys !== keyList) {
        shown.keys = keyList;
        keyBox.hidden = keys.length === 0;
        keyIcons.innerHTML = keys.map((c) => keyIcon(c)).join('');
      }
      set(coinText, 'coins', String(coins));
      set(goalText, 'goal', goal);
      set(parTimer, 'timer', `${formatTime(time)} / par ${formatTime(par)}`);
      parTimer.classList.toggle('over', time > par);
      goalText.classList.toggle('escaping', escaping);
      // Boss bar: only while the fight is on.
      bossBar.hidden = !boss;
      if (boss) {
        set(bossName, 'bossName', boss.name);
        const k = Math.max(0, boss.health / boss.max);
        const bossPct = `${k * 100}%`;
        if (shown.bossPct !== bossPct) {
          shown.bossPct = bossPct;
          bossFill.style.width = bossPct;
          bossFill.classList.toggle('angry', k <= boss.angryAt);
        }
      }

      bannerTimer = Math.max(0, bannerTimer - tick);
      hurtTimer = Math.max(0, hurtTimer - tick);
      if (hitFresh) hitFresh = false;
      else hitTimer = Math.max(0, hitTimer - tick);
      banner.style.opacity = playing ? String(Math.min(1, bannerTimer / 0.5)) : '0'; // hidden behind menus
      hurtFlash.style.opacity = String((hurtTimer / CONFIG.player.hurtFlashTime) * 0.5);
      hitMarker.style.opacity = hitTimer > 0 ? String(Math.min(1, (hitTimer / hitDuration) * 2)) : '0';

      // Point each damage marker at its source, relative to where you face now.
      const w = window.innerWidth;
      const h = window.innerHeight;
      for (const m of markers) {
        if (m.fresh) m.fresh = false;
        else m.timer = Math.max(0, m.timer - tick);
        if (m.timer <= 0 || !m.from) {
          m.el.style.opacity = '0';
          continue;
        }
        const angle = Math.atan2(m.from[0] - playerPos[0], m.from[2] - playerPos[2]) - playerYaw;
        const x = Math.sin(angle) * w * 0.44;
        const y = -Math.cos(angle) * h * 0.42;
        m.el.style.transform = `translate(${x}px, ${y}px) rotate(${angle}rad)`;
        m.el.style.opacity = String(Math.min(1, (m.timer / H.damageMarkerTime) * 1.5));
      }
    },
    showBanner(text) {
      banner.textContent = text;
      bannerTimer = H.bannerTime;
    },
    /** Red flash, plus a direction marker if we know where the hit came from. */
    hurt(from) {
      hurtTimer = CONFIG.player.hurtFlashTime;
      if (!from) return;
      const m = markers.reduce((a, b) => (a.born <= b.born ? a : b)); // oldest
      m.from = [...from];
      m.timer = H.damageMarkerTime;
      m.born = ++serial;
      m.fresh = true;
    },
    /** Hit marker on the crosshair: white on a hit, gold on a center hit, red on a kill. */
    hitMarker(killed, center = false) {
      hitDuration = killed ? H.killMarkerTime : center ? H.centerMarkerTime : H.hitMarkerTime;
      hitTimer = hitDuration;
      hitFresh = true;
      hitMarker.classList.toggle('kill', killed);
      hitMarker.classList.toggle('center', center && !killed);
    },
  };
}
