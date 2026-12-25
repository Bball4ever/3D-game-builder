import {
  ACTIONS,
  RESERVED_KEYS,
  SENSITIVITY_MAX,
  SENSITIVITY_MIN,
  bindingLabel,
} from '../input/actions.js';
import {
  actionForCode,
  getBinding,
  getSensitivity,
  getScopeMode,
  setScopeMode,
  getShowStats,
  setShowStats,
  getGraphics,
  setGraphics,
  getShowFps,
  setShowFps,
  getShadows,
  getSound,
  setSound,
  setShadows,
  onChange,
  rebind,
  resetDefaults,
  setSensitivity,
} from '../input/settings.js';
import { CONFIG } from '../config.js';
import { getCoins } from '../game/wallet.js';
import { formatTime } from './hud.js';
import { BOSS_TYPES, ENEMY_TYPES, enemyInfo } from '../game/enemyInfo.js';
import {
  GUN_IDS,
  buy,
  getLoadout,
  gunStats,
  itemLevel,
  itemMaxLevel,
  onShopChange,
  ownedGuns,
  playerStats,
  price,
  setLoadout,
  smackStats,
} from '../game/shop.js';

const $ = (id) => document.getElementById(id);

/**
 * Start/pause, death, shop, loadout, level complete, win and settings screens.
 * Settings rows are built from ACTIONS. `getScreen()` says which game screen
 * is up ('dead', 'complete', 'win' or null) when the mouse is released.
 */
/** Fill in the time, par and bonus lines of the Level Complete or You Win panel. */
/** 'Secrets: 1 of 2' on an end screen (hidden when the level has none). */
function showSecrets(prefix, secrets) {
  $(`${prefix}SecretsRow`).hidden = !secrets?.total;
  if (secrets?.total) $(`${prefix}Secrets`).textContent = `${secrets.found} of ${secrets.total}`;
}

function showPar(prefix, time, par, bonus, secrets) {
  showSecrets(prefix, secrets);
  const t = $(`${prefix}Time`);
  t.textContent = formatTime(time);
  t.className = time <= par ? 'made' : 'missed';
  $(`${prefix}Par`).textContent = formatTime(par);
  const b = $(`${prefix}Bonus`);
  b.textContent = bonus ? `+${bonus}` : 'missed par';
  b.className = bonus ? 'made' : 'missed';
}

export function createMenu(
  canvas,
  {
    getScreen = () => null,
    onTryAgain = () => {},
    onGiftPick = () => false,
    onNextLevel = () => {},
    onPlayAgain = () => {},
    onRestart = () => {},
    onResetProgress = () => {},
    onOpenBuilder = () => {},
    onBackToBuilder = () => {},
    onCustomAgain = () => {},
    onCustomCancel = () => {},
    onLeaveLevel = () => {},
    getWorlds = () => [],
    onStartWorld = () => {},
    onEquipLoadout = () => false,
    getCarried = () => getLoadout(),
    canPickNow = () => false,
    onStartSandbox = () => {},
    onOpenEdits = () => {}, // the Edit Numbers screen: onOpenEdits(whenClosed)
    onOpenGuns = () => {}, // the Gun Workshop: onOpenGuns(whenClosed)
    getCustomGuns = () => [], // your Gun Workshop's guns
    onOpenEnemies = () => {}, // the Enemy Workshop: onOpenEnemies(whenClosed)
    getCustomEnemies = () => [], // your Enemy Workshop's enemies
    getSandbox = () => null, // the game's Sandbox controls (null outside the game)
  } = {},
) {
  const menu = $('menu');
  const startPanel = $('startPanel');
  const settingsPanel = $('settingsPanel');
  const lockHint = $('lockHint');
  const deathPanel = $('deathPanel');
  const completePanel = $('completePanel');
  const winPanel = $('winPanel');
  const shopPanel = $('shopPanel');
  const loadoutPanel = $('loadoutPanel');
  const customDonePanel = $('customDonePanel');
  const worldDonePanel = $('worldDonePanel');
  const worldsPanel = $('worldsPanel');
  const statsPanel = $('statsPanel');
  const sandboxPanel = $('sandboxPanel');
  let sandboxOpen = false; // the next mouse release shows the Sandbox menu, not the pause menu
  const screenPanels = { dead: deathPanel, complete: completePanel, win: winPanel, customDone: customDonePanel, worldDone: worldDonePanel, gift: shopPanel };
  const lockHints = [...document.querySelectorAll('.lock-hint')];
  const playBtn = $('playBtn');
  const restartBtn = $('restartBtn');
  const bindingList = $('bindingList');
  const bindingMessage = $('bindingMessage');
  const slider = $('sensitivity');
  const sliderValue = $('sensitivityValue');

  let listeningFor = null; // action id waiting for a key
  const buttons = new Map();

  // --- Pointer lock -------------------------------------------------------
  let started = false;
  let justPicked = false; // Start was pressed on the gun pick, but the mouse has not locked yet
  let leaveAsk = false; // the pause menu is asking "Leave this level?" (or "Restart this world?")
  let leaveMode = 'leave'; // what Leave does: 'leave' (to the Main Menu) or 'restart' (this world from its first level)
  let leaveFrom = null; // the panel Main Menu was pressed on (Cancel goes back to it)
  const LEAVE_TEXT = {
    leave: "Leave this level? You'll start it over next time.",
    restart: "Restart this world? You'll go back to its first level.",
  };
  /** Show (or hide) the Cancel / Leave box, asking about leaving or restarting. */
  function askLeave(mode, from = null) {
    leaveMode = mode;
    leaveFrom = from;
    leaveAsk = true;
    $('leaveText').textContent = LEAVE_TEXT[mode];
  }
  function clearLeave() {
    leaveAsk = false;
    leaveMode = 'leave';
    leaveFrom = null;
    $('leaveText').textContent = LEAVE_TEXT.leave;
  }

  const showLockHints = (v) => {
    lockHint.hidden = !v;
    for (const h of lockHints) h.hidden = !v;
  };

  let lockWait = null; // the timer that shows the hint when a lock never comes
  function play() {
    showLockHints(false);
    // Chrome refuses to re-lock for about a second after the mouse is released.
    const failed = () => {
      clearTimeout(lockWait);
      if (document.pointerLockElement !== canvas) showLockHints(true);
    };
    clearTimeout(lockWait);
    lockWait = setTimeout(failed, CONFIG.hud.lockWaitTime * 1000);
    try {
      const result = canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(failed);
    } catch {
      failed();
    }
  }
  document.addEventListener('pointerlockerror', () => showLockHints(true));
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) {
      clearTimeout(lockWait);
      showLockHints(false); // (a slow lock that came after the hint)
    }
    menu.classList.toggle('hidden', locked);
    if (locked) {
      started = true;
      justPicked = false;
      clearLeave();
      playBtn.textContent = 'Resume';
    } else if (screenPanels[getScreen()]) {
      showPanel(screenPanels[getScreen()]);
    } else if (sandboxOpen) {
      showSandbox();
    } else {
      showStart();
    }
  });

  /** You pick your guns only when you own 3 or more (with 2 you carry both). */
  const needsPick = () => ownedGuns().length > 2;
  /**
   * Play from the Main Menu: if the level hasn't started yet and you have guns
   * to pick, pick them first. (Resuming a paused level just plays.)
   */
  function playOrPick() {
    // A finished screen is up (you died, or the level is over): show it, never
    // lock into a game that can't move. (Its own buttons carry on from there.)
    const screenPanel = started && getScreen() !== 'gift' ? screenPanels[getScreen()] : null;
    if (screenPanel) {
      clearLeave();
      showPanel(screenPanel);
      return;
    }
    if (!started && !justPicked && needsPick() && canPickNow()) {
      showLoadout(() => onEquipLoadout(), showStart);
      return;
    }
    play();
  }
  playBtn.addEventListener('click', playOrPick);
  // Each screen button runs its game action once, then (re)locks the mouse.
  const screenButton = (id, screen, action) =>
    $(id).addEventListener('click', () => {
      if (getScreen() === screen) action();
      play();
    });
  // Try Again: the same guns as before (you keep them for the whole level).
  screenButton('tryAgainBtn', 'dead', onTryAgain);
  // Next Level: pick your guns first if you own 3 or more.
  $('nextLevelBtn').addEventListener('click', () => {
    if (getScreen() === 'complete' && needsPick()) {
      showLoadout();
      return;
    }
    if (getScreen() === 'complete') onNextLevel();
    play();
  });
  // Play Again: pick your guns first if you own 3 or more.
  $('playAgainBtn').addEventListener('click', () => {
    if (getScreen() === 'win' && needsPick()) {
      showLoadout();
      return;
    }
    if (getScreen() === 'win') onPlayAgain();
    play();
  });
  // Next World: pick your guns first if you own 3 or more.
  $('nextWorldBtn').addEventListener('click', () => {
    if (getScreen() === 'worldDone' && needsPick()) {
      showLoadout();
      return;
    }
    if (getScreen() === 'worldDone') onNextLevel();
    play();
  });
  // Restart this world asks first, in the same Cancel / Leave box as Main Menu.
  restartBtn.addEventListener('click', () => {
    askLeave('restart');
    showStart();
  });
  // Clicking the dimmed background (not a panel) on the start screen also plays.
  menu.addEventListener('click', (e) => {
    if (e.target === menu && !startPanel.hidden) playOrPick();
  });

  // --- Panels -------------------------------------------------------------
  function showPanel(panel) {
    stopListening();
    const all = [startPanel, settingsPanel, deathPanel, completePanel, winPanel, shopPanel, loadoutPanel, customDonePanel, worldDonePanel, worldsPanel, statsPanel, sandboxPanel];
    for (const p of all) p.hidden = p !== panel;
  }
  function showStart() {
    showPanel(startPanel);
    playBtn.textContent = started ? 'Resume' : 'Click to play';
    // Paused in a level: Main Menu. On the Main Menu itself: the Level Builder.
    $('pauseMainMenuBtn').hidden = !started;
    $('mainBuilderBtn').hidden = started;
    $('mainSandboxBtn').hidden = started;
    $('leaveConfirm').hidden = !leaveAsk;
    renderControlsHint();
  }

  // --- Main Menu ------------------------------------------------------------
  // The start screen when you're not in the middle of a level. Leaving a level
  // in the middle asks first, then starts it over, just like picking it again
  // in World Select does (coins you picked up stay yours; nothing is unlocked).
  /** Are you in the middle of a level (paused, or dead and about to respawn)? */
  const midLevel = () => started && (getScreen() === null || getScreen() === 'dead');
  function showMain() {
    clearLeave();
    started = false;
    justPicked = false;
    showStart();
  }
  /** Main Menu, from anywhere. Not from the gift or gun pick (that would lose the pick). */
  function goMainMenu() {
    if (getScreen() === 'gift' || !loadoutPanel.hidden) return;
    if (midLevel()) {
      // Remember where Main Menu was pressed (like the Shop after dying), so Cancel goes back there.
      const from = [...document.querySelectorAll('#menu .panel')].find((p) => !p.hidden && p !== startPanel) ?? null;
      askLeave('leave', from);
      showStart();
      return;
    }
    if (started) onLeaveLevel(); // a finished level (Level Complete and the like): on to where your progress says
    showMain();
  }
  $('pauseMainMenuBtn').addEventListener('click', goMainMenu);
  for (const b of ['settingsMainMenuBtn', 'statsMainMenuBtn', 'worldsMainMenuBtn', 'shopMainMenuBtn']) $(b).addEventListener('click', goMainMenu);
  $('leaveNoBtn').addEventListener('click', () => {
    const from = leaveFrom;
    clearLeave();
    if (from) showPanel(from); // back where you came from (the Shop after dying, say)
    else showStart();
  });
  $('leaveYesBtn').addEventListener('click', () => {
    if (leaveMode === 'restart') {
      clearLeave();
      onRestart();
      started = false;
      justPicked = false;
      showStart();
      return;
    }
    onLeaveLevel();
    showMain();
  });
  // The Main Menu key: works on every menu screen and in a level (it frees the mouse first).
  function mainMenuKey(code, e) {
    if (listeningFor || code !== getBinding('mainMenu')) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return; // typing
    if (!$('builder').hidden) return; // the builder handles its own (it may ask first)
    if (!$('editsScreen').hidden || !$('gunWorkshop').hidden || !$('enemyWorkshop').hidden) return; // finish in the workshop first
    e.preventDefault();
    if (document.pointerLockElement === canvas) {
      if (getScreen() !== null) return;
      askLeave('leave');
      document.exitPointerLock(); // the unlock shows the pause menu, with the question
      return;
    }
    goMainMenu();
  }
  window.addEventListener('keydown', (e) => mainMenuKey(e.code, e));
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0) mainMenuKey(`Mouse${e.button}`, e);
  });
  function showSettings() {
    showPanel(settingsPanel);
    bindingMessage.textContent = '';
    $('resetConfirm').hidden = true;
    $('resetProgressBtn').hidden = false;
    $('resetMessage').textContent = '';
  }
  $('settingsBtn').addEventListener('click', showSettings);
  // --- Sandbox (Step 23 part 1a) --------------------------------------------
  // Main Menu → Sandbox opens the test kitchen; in it, the Sandbox menu key
  // (B to start) pauses and opens the Sandbox menu.
  $('mainSandboxBtn').addEventListener('click', () => {
    onStartSandbox();
    showStart();
    play();
  });
  const fillSelect = (sel, items) => {
    sel.replaceChildren(...items.map(([value, text]) => Object.assign(document.createElement('option'), { value, textContent: text })));
  };
  // The 14 map enemies (a Sprinkle Swarm is its whole group), by their Stats page names.
  const SPAWNABLE = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkleSwarm', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie'];
  // ...and your Enemy Workshop's ('ce:<id>'), listed fresh each time the menu opens.
  const fillEnemyList = () =>
    fillSelect($('sbEnemy'), [
      ...SPAWNABLE.map((t) => [t, t === 'sprinkleSwarm' ? `Sprinkle Swarm (${CONFIG.sprinkle.groupSize})` : enemyInfo(t).name]),
      ...getCustomEnemies().map((r) => [`ce:${r.id}`, `${r.name} (custom)`]),
    ]);
  fillEnemyList();
  const gunList = Object.keys(CONFIG.guns).filter((id) => CONFIG.guns[id]?.name).map((id) => [id, CONFIG.guns[id].name]); // (the 12 guns, not the shared gun settings)
  // ...and your Gun Workshop's guns ('ws:<id>'), listed fresh each time the menu opens.
  const fillGunLists = () => {
    const list = [...gunList, ...getCustomGuns().map((g) => [`ws:${g.id}`, `${g.name} (custom)`])];
    fillSelect($('sbGun1'), list);
    fillSelect($('sbGun2'), list);
  };
  fillGunLists();
  const sbSay = (text) => ($('sbMessage').textContent = text);
  function showSandbox() {
    sandboxOpen = false;
    const sb = getSandbox();
    if (!sb?.on) {
      showStart();
      return;
    }
    showPanel(sandboxPanel);
    $('sbCantDie').checked = sb.cantDie;
    $('sbEditsName').textContent = sb.editsName ? `Active: ${sb.editsName}` : 'No edits active: normal numbers.';
    fillGunLists();
    const pickedEnemy = $('sbEnemy').value;
    fillEnemyList();
    if ([...$('sbEnemy').options].some((o) => o.value === pickedEnemy)) $('sbEnemy').value = pickedEnemy;
    const carried = getCarried();
    $('sbGun1').value = carried[0] ?? 'pistol';
    $('sbGun2').value = carried[1] ?? carried[0] ?? 'pistol';
    sbSay('');
  }
  $('sbSpawnBtn').addEventListener('click', () => {
    const n = getSandbox()?.spawn($('sbEnemy').value, Number($('sbCount').value) || 1, $('sbAwake').checked) ?? 0;
    sbSay(n ? `Spawned ${$('sbEnemy').selectedOptions[0].textContent}${n > 1 ? ` × ${n}` : ''}.` : 'No open floor in front of you. Turn around and try again.');
  });
  $('sbBurntBtn').addEventListener('click', () => getSandbox()?.boss('burntLoaf') && sbSay('The Burnt Loaf is on the platform.'));
  $('sbFruitBtn').addEventListener('click', () => getSandbox()?.boss('fruitcake') && sbSay('The Frozen Fruitcake is on the platform.'));
  $('sbClearBtn').addEventListener('click', () => {
    getSandbox()?.clear();
    sbSay('Every enemy is gone.');
  });
  $('sbRefillBtn').addEventListener('click', () => {
    getSandbox()?.refill();
    sbSay('Health, ammo and bombs refilled.');
  });
  $('sbCantDie').addEventListener('change', (e) => getSandbox()?.setCantDie(e.target.checked));
  $('sbGunsBtn').addEventListener('click', () => {
    const ok = getSandbox()?.guns([$('sbGun1').value, $('sbGun2').value]);
    if (ok) sbSay(`Carrying ${$('sbGun1').selectedOptions[0].textContent} and ${$('sbGun2').selectedOptions[0].textContent}.`);
  });
  $('sbResumeBtn').addEventListener('click', play);
  $('sbEnemyWorkshopBtn').addEventListener('click', () => onOpenEnemies(() => showSandbox()));
  $('sbGunWorkshopBtn').addEventListener('click', () =>
    onOpenGuns(() => {
      getSandbox()?.reapply(); // new numbers and colors for a custom gun you carry
      showSandbox();
    }),
  );
  // Edit numbers from the Sandbox: they apply as soon as the screen closes.
  $('sbEditsBtn').addEventListener('click', () =>
    onOpenEdits(() => {
      getSandbox()?.reapply();
      showSandbox();
    }),
  );
  $('sbMainMenuBtn').addEventListener('click', () => {
    onLeaveLevel();
    showMain();
  });
  // The Sandbox menu key: opens the menu while you play in the Sandbox, and closes it again.
  window.addEventListener('keydown', (e) => {
    if (listeningFor || e.code !== getBinding('sandboxMenu') || !getSandbox()?.on || !$('editsScreen').hidden || !$('gunWorkshop').hidden || !$('enemyWorkshop').hidden) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (!$('builder').hidden) return;
    if (document.pointerLockElement === canvas) {
      if (getScreen() !== null) return;
      e.preventDefault();
      sandboxOpen = true;
      document.exitPointerLock(); // the unlock shows the Sandbox menu
    } else if (!sandboxPanel.hidden) {
      e.preventDefault();
      play();
    }
  });

  // Level Builder (custom levels).
  $('mainBuilderBtn').addEventListener('click', () => onOpenBuilder());
  for (const b of ['quitCustomBtn', 'deathBuilderBtn', 'customBackBtn']) $(b).addEventListener('click', () => onBackToBuilder());
  $('customAgainBtn').addEventListener('click', () => {
    if (getScreen() === 'customDone') onCustomAgain();
  });
  $('backBtn').addEventListener('click', showStart);

  function renderControlsHint() {
    const move = ['forward', 'left', 'back', 'right'].map((id) => bindingLabel(getBinding(id))).join('');
    $('controlsHint').textContent =
      `${move} to move · ${bindingLabel(getBinding('jump'))} to jump · ` +
      `${bindingLabel(getBinding('shoot'))} to shoot · ` +
      `${bindingLabel(getBinding('gun1'))} / ${bindingLabel(getBinding('gun2'))} or ` +
      `${bindingLabel(getBinding('nextGun'))} to switch guns · ${bindingLabel(getBinding('scope'))} to scope · ${bindingLabel(getBinding('reload'))} to reload · ${bindingLabel(getBinding('smack'))} to smack · ${bindingLabel(getBinding('dash'))} to dash · ${bindingLabel(getBinding('bomb'))} to throw a bomb (hold to throw farther) · Mouse to look · Esc to pause · ${bindingLabel(getBinding('mainMenu'))} for the Main Menu`;
  }

  // --- Reset Progress -----------------------------------------------------
  $('resetProgressBtn').addEventListener('click', () => {
    $('resetConfirm').hidden = false;
    $('resetProgressBtn').hidden = true;
    $('resetMessage').textContent = '';
  });
  $('resetNoBtn').addEventListener('click', () => {
    $('resetConfirm').hidden = true;
    $('resetProgressBtn').hidden = false;
  });
  $('resetYesBtn').addEventListener('click', () => {
    onResetProgress();
    started = false;
    justPicked = false;
    playBtn.textContent = 'Click to play';
    $('resetConfirm').hidden = true;
    $('resetProgressBtn').hidden = false;
    $('resetMessage').textContent = 'Progress reset. Back to level 1 with 0 coins.';
  });

  // --- Shop ---------------------------------------------------------------
  const shopList = $('shopList');
  const tabs = [...document.querySelectorAll('#shopPanel .tab')];
  let shopTab = 'guns';
  let giftItems = null; // while picking a Secret Stash gift: the items you can raise for free
  /** The shop panel as the gift picker (no Guns tab, no Back), or back to normal. */
  function shopFor(gift) {
    $('shopTitle').textContent = gift ? 'Free upgrade!' : 'Shop';
    $('giftHint').hidden = !gift;
    $('shopBackBtn').hidden = gift;
    $('shopMainMenuBtn').hidden = gift; // (leaving would lose the free pick)
    for (const t of tabs) t.hidden = gift && t.dataset.tab === 'guns';
    if (gift && shopTab === 'guns') shopTab = 'upgrades';
  }
  const G = CONFIG.guns;
  const U = CONFIG.upgrades;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const gunDescriptions = {
    shotgun: 'Wide spread of sprinkles. Strong up close: two quick blasts, then a reload.',
    whisk: 'Hold to fire. Very fast, low damage per shot.',
    baguette: 'Slow explosive baguette with splash damage. The splash can hurt you too.',
    frosting: 'Hold to spray frosting. Short range and low damage, but it slows enemies down.',
    sniper: 'Slow, powerful and long range. Scope in for a big zoom.',
    cutter: 'Throws star cookie discs that bounce off walls, so you can hit around corners.',
    zapper: 'A zap that jumps on to 2 more enemies close by. Great against groups.',
    chili: 'Peppers set enemies on fire for a few seconds, and the fire can spread to one next to them.',
    croissant: 'Throw it and it comes back, hitting every enemy it passes going out and coming back. Never runs out.',
    gumdrop: `Lob sticky gumdrop mines. An armed one pops when an enemy comes within ${CONFIG.guns.gumdrop.triggerRadius} m, and one stuck on an enemy pops soon after. At most ${CONFIG.guns.gumdrop.maxOut} out, each lasts ${CONFIG.guns.gumdrop.lifetime} s. Your gumdrops don't hurt you.`,
    mortar: `Lobs a marshmallow high over cover. Look higher to land farther (${CONFIG.guns.mortar.minRange}–${CONFIG.guns.mortar.maxRange} m); a ring shows where. Its blast hurts you at ${Math.round(CONFIG.guns.mortar.selfDamageScale * 100)}%.`,
  };

  function shopRow({ name, desc, item }) {
    const row = document.createElement('div');
    row.className = 'shop-item';
    const title = document.createElement('span');
    title.className = 'name';
    title.textContent = name;
    const text = document.createElement('span');
    text.className = 'desc';
    text.textContent = desc;
    const button = document.createElement('button');
    button.dataset.item = item;
    const cost = price(item);
    if (giftItems) {
      // A Secret Stash gift: any upgrade you can still raise is free.
      const free = giftItems.includes(item);
      if (!free) row.classList.add('maxed');
      button.textContent = free ? 'Free' : item.startsWith('gun:') ? (cost === null ? 'Owned' : 'Not in gifts') : 'Max';
      button.disabled = !free;
      if (free) {
        button.classList.add('primary');
        button.addEventListener('click', () => {
          if (!onGiftPick(item)) return;
          giftItems = null;
          shopFor(false);
          play();
        });
      }
    } else if (cost === null) {
      row.classList.add('maxed');
      button.textContent = item.startsWith('gun:') ? 'Owned' : item === 'bomb' ? 'Full' : 'Max';
      button.disabled = true;
    } else {
      button.textContent = `Buy · ${cost}`;
      button.disabled = cost > getCoins();
      button.addEventListener('click', () => buy(item));
    }
    row.append(title, text, button);
    return row;
  }

  function heading(text) {
    const h = document.createElement('p');
    h.className = 'shop-heading';
    h.textContent = text;
    return h;
  }

  const levelText = (item) => `Level ${itemLevel(item)}/${itemMaxLevel(item)}`;

  function renderShop() {
    $('shopCoins').textContent = String(getCoins());
    $('deathTotalCoins').textContent = String(getCoins());
    $('completeTotalCoins').textContent = String(getCoins());
    for (const t of tabs) t.classList.toggle('active', t.dataset.tab === shopTab);
    const rows = [];
    if (shopTab === 'guns') {
      for (const id of GUN_IDS.filter((g) => g !== 'pistol')) {
        const g = G[id];
        const ammo = g.returns ? `${g.mag} croissant, unlimited.` : `${g.mag}-shot magazine, ${g.mag + g.reserve} ammo.`;
        rows.push(shopRow({ name: G[id].name, desc: `${gunDescriptions[id]} ${ammo}`, item: `gun:${id}` }));
      }
      rows.push(heading('Bombs'));
      const B = CONFIG.bomb;
      rows.push(
        shopRow({
          name: 'Cherry Bomb',
          desc: `You have ${itemLevel('bomb')} of ${B.carry}. Hold ${bindingLabel(getBinding('bomb'))} to throw farther; it pops ${B.fuse} s after you throw it. You keep them through a world.`,
          item: 'bomb',
        }),
      );
    } else if (shopTab === 'upgrades') {
      for (const id of ownedGuns()) {
        rows.push(heading(G[id].name));
        rows.push(shopRow({ name: 'Damage', desc: `${levelText(`up:${id}:damage`)} · +${pct(U.damageStep)} damage per level`, item: `up:${id}:damage` }));
        const now = gunStats(id);
        if (G[id].returns) {
          // The Croissant: thrown and caught, so its upgrades read differently.
          const B = G[id];
          rows.push(shopRow({ name: 'Throw speed', desc: `${levelText(`up:${id}:fireRate`)} · now ${+now.flySpeed.toFixed(1)} m/s, +${pct(B.speedStep ?? U.fireRateStep)} flight speed per level`, item: `up:${id}:fireRate` }));
          rows.push(shopRow({ name: 'More croissants', desc: `${levelText(`up:${id}:ammo`)} · now ${now.mag} croissant${now.mag > 1 ? 's' : ''}, ${+now.outRange.toFixed(1)} m out · level 1 adds a second croissant, levels 2 and 3 add ${B.rangeStep} m of range`, item: `up:${id}:ammo` }));
          rows.push(shopRow({ name: 'Catch speed', desc: `${levelText(`up:${id}:reload`)} · ready ${now.reloadTime.toFixed(2)} s after a catch, ${pct(U.reloadStep)} faster per level`, item: `up:${id}:reload` }));
          rows.push(shopRow({ name: 'Accuracy', desc: `${levelText(`up:${id}:accuracy`)} · now ${+now.accuracy.moving.toFixed(2)}° moving, ${pct(U.accuracyStep)} less moving and firing spread per level`, item: `up:${id}:accuracy` }));
          continue;
        }
        rows.push(shopRow({ name: 'Fire rate', desc: `${levelText(`up:${id}:fireRate`)} · +${pct(U.fireRateStep)} fire rate per level`, item: `up:${id}:fireRate` }));
        const magGrowth = (G[id].mag <= U.smallMag ? '+1 magazine round' : `+${pct(U.ammoStep)} magazine`) + (G[id].maxOut ? ` (still at most ${G[id].maxOut} out at once)` : '');
        const ammoDesc = now.reserve === null
          ? `now ${now.mag}-shot magazine, ${magGrowth} per level`
          : `now ${now.mag} / ${now.reserve} · ${magGrowth} and +${pct(U.ammoStep)} reserve per level`;
        rows.push(shopRow({ name: 'Ammo capacity', desc: `${levelText(`up:${id}:ammo`)} · ${ammoDesc}`, item: `up:${id}:ammo` }));
        rows.push(shopRow({ name: 'Reload speed', desc: `${levelText(`up:${id}:reload`)} · now ${now.reloadTime.toFixed(2)} s, ${pct(U.reloadStep)} faster per level`, item: `up:${id}:reload` }));
        rows.push(shopRow({ name: 'Accuracy', desc: `${levelText(`up:${id}:accuracy`)} · now ${+now.accuracy.moving.toFixed(2)}° moving, ${pct(U.accuracyStep)} less moving and firing spread per level`, item: `up:${id}:accuracy` }));
      }
      rows.push(heading('You'));
      const stats = playerStats();
      rows.push(shopRow({ name: 'Max health', desc: `${levelText('health')} · now ${stats.maxHealth}, +${U.maxHealth.step} per level`, item: 'health' }));
      rows.push(shopRow({ name: 'Move speed', desc: `${levelText('speed')} · now ${stats.walkSpeed} m/s, +${U.moveSpeed.step} per level`, item: 'speed' }));
      rows.push(shopRow({ name: 'Dash cooldown', desc: `${levelText('dash')} · ready every ${stats.dashCooldown} s, ${U.dashCooldown.step} s sooner per level`, item: 'dash' }));
      const sm = smackStats();
      const SU = CONFIG.smack.upgrade;
      rows.push(shopRow({ name: 'Rolling Pin', desc: `${levelText('smack')} · smack for ${+sm.damage.toFixed(1)} every ${sm.cooldown.toFixed(2)} s, ${pct(SU.damageStep)} damage and ${pct(SU.speedStep)} smacks a second per level`, item: 'smack' }));
      if (ownedGuns().length === 1 && !giftItems) {
        const p = document.createElement('p');
        p.className = 'shop-empty';
        p.textContent = 'Buy a gun to upgrade it too.';
        rows.splice(3, 0, p);
      }
    } else {
      const level = itemLevel('armor');
      const levels = CONFIG.armor.levels;
      const next = level < levels.length ? `, next level ${levels[level]}` : '';
      rows.push(
        shopRow({
          name: 'Armor',
          desc: `${levelText('armor')} · start each life with ${playerStats().armor} armor${next}. ` +
            `Armor takes ${Math.round(CONFIG.armor.absorb * 3)}/3 of the damage until it runs out.`,
          item: 'armor',
        }),
      );
    }
    shopList.replaceChildren(...rows);
  }
  for (const t of tabs) {
    t.addEventListener('click', () => {
      shopTab = t.dataset.tab;
      renderShop();
    });
  }
  onShopChange(renderShop);
  // The shop opens from the death screen and the Level Complete screen;
  // Back returns to whichever one is up.
  function openShop() {
    renderShop();
    showPanel(shopPanel);
  }
  $('shopBtn').addEventListener('click', openShop);
  $('completeShopBtn').addEventListener('click', openShop);
  $('worldDoneShopBtn').addEventListener('click', openShop);
  $('winShopBtn').addEventListener('click', openShop);
  $('shopBackBtn').addEventListener('click', () => {
    renderShop(); // refreshes the screens' coin totals
    showPanel(screenPanels[getScreen()] ?? startPanel);
  });

  // --- Loadout --------------------------------------------------------------
  // Pick 2 guns at a level start: Next Level, Next World, Play Again, World
  // Select, a custom level, and Play on the Main Menu before the level starts.
  // A click puts a gun in the first empty slot (slot 1, then slot 2); with both
  // full, a new gun takes slot 2. Clicking a picked gun drops it and leaves its
  // slot empty, so the other gun keeps its key.
  const loadoutActions = { complete: () => onNextLevel(), worldDone: () => onNextLevel(), win: () => onPlayAgain() };
  let pendingStart = null; // starting a custom level, a world or the Main Menu's level: runs after the gun pick
  let pendingCancel = null; // what Back does then
  let picks = [null, null]; // [slot 1, slot 2]; null is an empty slot
  const loadoutStartBtn = $('loadoutStartBtn');
  function renderPicks() {
    for (const b of $('loadoutList').children) {
      const slot = picks.indexOf(b.dataset.gun);
      b.classList.toggle('picked', slot >= 0);
      b.classList.toggle('primary', slot >= 0);
      b.querySelector('.slot').textContent = slot >= 0 ? String(slot + 1) : '';
    }
    loadoutStartBtn.disabled = !picks.every(Boolean);
  }
  // A custom level's own custom guns show next to your owned guns; picking one
  // is for this level only (never saved as your main-game pick).
  let levelGuns = []; // [{ id, name }]
  let onLevelPick = null;
  function showLoadout(start = null, cancel = onCustomCancel, { extra = [], onPick = null } = {}) {
    pendingStart = start;
    pendingCancel = start ? cancel : null;
    levelGuns = start ? extra : [];
    onLevelPick = start ? onPick : null;
    const owned = ownedGuns();
    const saved = getLoadout().filter((id) => owned.includes(id));
    picks = [saved[0] ?? null, saved[1] ?? null];
    const names = Object.fromEntries([...owned.map((id) => [id, G[id].name]), ...levelGuns.map((g) => [g.id, g.name])]);
    const buttons = [...owned, ...levelGuns.map((g) => g.id)].map((id) => {
      const b = document.createElement('button');
      b.dataset.gun = id;
      if (levelGuns.some((g) => g.id === id)) b.classList.add('custom-gun');
      const slot = document.createElement('span');
      slot.className = 'slot';
      b.append(slot, document.createTextNode(names[id]));
      b.addEventListener('click', () => {
        const slot = picks.indexOf(id);
        if (slot >= 0) picks[slot] = null;
        else picks[picks[0] ? 1 : 0] = id; // slot 1 if empty, else slot 2 (replacing it when full)
        renderPicks();
      });
      return b;
    });
    $('loadoutList').replaceChildren(...buttons);
    renderPicks();
    showPanel(loadoutPanel);
  }
  loadoutStartBtn.addEventListener('click', () => {
    if (!picks.every(Boolean)) return;
    const start = pendingStart ?? loadoutActions[getScreen()];
    pendingStart = null;
    if (start) {
      const custom = picks.some((id) => levelGuns.some((g) => g.id === id));
      if (!custom) setLoadout([...picks]);
      onLevelPick?.(custom ? [...picks] : null);
      start();
    }
    // The level has started with these guns: if the mouse doesn't lock (Chrome
    // waits about a second after Esc), the Main Menu shows its "click once
    // more" hint, and Play locks the mouse instead of opening the pick again.
    justPicked = true;
    showStart();
    play();
  });
  $('loadoutBackBtn').addEventListener('click', () => {
    if (pendingStart) {
      const cancel = pendingCancel;
      pendingStart = null;
      pendingCancel = null;
      cancel?.();
      return;
    }
    showPanel(screenPanels[getScreen()] ?? startPanel);
  });

  // --- World select ---------------------------------------------------------
  function showWorlds() {
    const rows = getWorlds().map((w, i) => {
      const row = document.createElement('div');
      row.className = 'world-row';
      row.classList.toggle('locked', !w.unlocked);
      row.dataset.world = String(i);
      const text = document.createElement('div');
      text.className = 'world-text';
      const name = document.createElement('div');
      name.className = 'world-name';
      name.textContent = `World ${w.number}: ${w.name}`;
      const status = document.createElement('div');
      status.className = 'world-status';
      if (!w.unlocked) status.textContent = `${w.levels} level${w.levels === 1 ? '' : 's'}`;
      else if (w.cleared && w.at === 0) {
        status.textContent = 'Cleared · play again from level 1';
        status.classList.add('cleared');
      } else status.textContent = `Level ${w.at + 1} of ${w.levels}${w.cleared ? ' · cleared' : ''}`;
      text.append(name, status);
      row.append(text);
      if (w.unlocked) {
        const b = document.createElement('button');
        b.className = 'primary';
        b.textContent = 'Play';
        b.addEventListener('click', () => {
          const start = () => onStartWorld(i);
          if (needsPick()) {
            showLoadout(start, showWorlds);
            return;
          }
          start();
          showStart();
          play();
        });
        row.append(b);
      } else {
        const lock = document.createElement('span');
        lock.className = 'lock';
        lock.textContent = `🔒 Beat World ${w.number - 1} to unlock`;
        row.append(lock);
      }
      return row;
    });
    $('worldsList').replaceChildren(...rows);
    showPanel(worldsPanel);
  }
  $('worldsBtn').addEventListener('click', showWorlds);

  // --- Stats page: your guns and gear (with upgrades) and every enemy ---------
  function showStatsPage() {
    const num = (v, d = 1) => String(+Number(v).toFixed(d));
    const card = (title, rows, note = '') => {
      const el = document.createElement('div');
      el.className = 'stats-card';
      const h = document.createElement('div');
      h.className = 'sc-title';
      h.textContent = title;
      if (note) {
        const n = document.createElement('span');
        n.className = 'sc-note';
        n.textContent = note;
        h.append(n);
      }
      const grid = document.createElement('dl');
      for (const [k, v] of rows) {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        grid.append(dt, dd);
      }
      el.append(h, grid);
      return el;
    };
    const head = (text) => Object.assign(document.createElement('h3'), { textContent: text });
    const owned = ownedGuns();
    /** One gun's card; `note` defaults to "Not owned" for guns you don't have. */
    const gunCard = (id, note = owned.includes(id) ? '' : 'Not owned') => {
      let extra;
      const s = gunStats(id);
      const damage = s.splashRadius
        ? `${num(s.damage)} blast, ${num(s.splashRadius)} m radius`
        : s.pellets ? `${num(s.damage)} × ${s.pellets} pellets` : num(s.damage);
      if (s.returns) {
        return card(s.name, [
            ['Damage', `${num(s.damage)} each way, through every enemy`],
            ['Throws', `${num(s.mag)} croissant${s.mag > 1 ? 's' : ''}, ${num(s.flySpeed)} m/s, ${num(s.outRange)} m out and back`],
            ['Catch', `ready ${num(s.reloadTime, 2)} s after it's back`],
            ['Ammo', '∞ (it always comes back)'],
            ['Accuracy', `${num(s.accuracy.standing, 2)}° standing · ${num(s.accuracy.moving, 2)}° moving`],
          ], note);
      }
      if (id === 'zapper') extra = ['Jumps', `${s.jumps} more enemies within ${num(s.jumpRange)} m (${num(s.damage * s.jumpShare)}, ${num(s.damage * s.jumpShare ** 2)})`];
      else if (id === 'chili') extra = ['Burn', `${num(s.burnDps * (s.damage / G.chili.damage))}/s for ${num(s.burnTime)} s; can spread to ${s.spreadMax} more enemies within ${num(s.spreadRange)} m`];
      else if (id === 'gumdrop') extra = ['Mines', `trigger ${num(s.triggerRadius)} m, at most ${s.maxOut} out, last ${num(s.lifetime, 0)} s; your gumdrops don't hurt you`];
      else if (id === 'mortar') extra = ['Lob', `${num(s.minRange, 0)}–${num(s.maxRange, 0)} m (look higher to go farther); hurts you at ${num(s.selfDamageScale * 100, 0)}%`];
      else extra = null;
      return card(s.name, [
          ['Damage', damage],
          ...(extra ? [extra] : []),
          ['Fire rate', `${num(1 / s.fireInterval)} shots/s`],
          ['Magazine', String(s.mag)],
          ['Reserve', s.reserve === null ? '∞' : String(s.reserve)],
          ['Reload', `${num(s.reloadTime, 2)} s`],
          ['Range', s.range ? `${num(s.range, 0)} m` : 'until it hits'],
          ['Accuracy', `${num(s.accuracy.standing, 2)}° standing · ${num(s.accuracy.moving, 2)}° moving`],
        ], note);
    };
    // What you carry now: your 2 guns and the rolling pin smack.
    const sm = smackStats();
    const carrying = getCarried();
    const out = [
      head('Carrying'),
      ...carrying.map((id, i) => gunCard(id, carrying.length > 1 ? `Slot ${i + 1}` : 'Your only gun')),
      card('Rolling pin smack', [
        ['Damage', `${num(sm.damage)} (no center bonus)`],
        ['Cooldown', `${num(sm.cooldown, 2)} s`],
        ['Reach', `${num(sm.range)} m`],
        ['Key', bindingLabel(getBinding('smack'))],
        ['Upgrade', `Level ${sm.level} of ${itemMaxLevel('smack')}`],
      ], 'Always with you'),
      head('Guns'),
      ...GUN_IDS.map((id) => gunCard(id)),
    ];
    const A = CONFIG.armor;
    const armorLevel = itemLevel('armor');
    const nextArmor = price('armor');
    out.push(head('Gear'));
    out.push(
      card('Armor', [
        ['Level', `${armorLevel} of ${A.levels.length}`],
        ['Each life', `${armorLevel ? A.levels[armorLevel - 1] : 0} armor`],
        ['Absorbs', `${Math.round(A.absorb * 100)}% of damage until it runs out`],
        ['Next level', nextArmor === null ? 'Maxed' : `${nextArmor} coins`],
      ]),
    );
    const B = CONFIG.bomb;
    out.push(
      card('Cherry Bombs', [
        ['Carrying', `${itemLevel('bomb')} of ${B.carry}`],
        ['Damage', `${B.damage} in the middle, ${Math.round(B.damage * B.splashMin)} at the edge`],
        ['Blast', `${B.splashRadius} m`],
        ['Fuse', `${B.fuse} s`],
        ['Your own bomb', `hurts you ${Math.round(B.selfDamageScale * 100)}%`],
      ]),
    );
    const you = playerStats();
    out.push(
      card('You', [
        ['Max health', String(you.maxHealth)],
        ['Walk speed', `${num(you.walkSpeed)} m/s`],
        ['Dash cooldown', `${num(you.dashCooldown, 2)} s`],
      ]),
    );
    out.push(head('Enemies'));
    for (const type of [...ENEMY_TYPES, ...BOSS_TYPES]) {
      const e = enemyInfo(type);
      const rows = [['Health', String(e.health)], ['Speed', `${num(e.speed)} m/s`]];
      if (e.attacks) for (const [i, a] of e.attacks.entries()) rows.push([i ? '' : 'Attacks', a]);
      else rows.push(['Attack', e.attack]);
      out.push(card(e.name, rows, e.attacks ? 'Boss' : ''));
    }
    $('statsList').replaceChildren(...out);
    showPanel(statsPanel);
  }
  $('statsBtn').addEventListener('click', showStatsPage);
  $('statsBackBtn').addEventListener('click', () => showPanel(screenPanels[getScreen()] ?? startPanel));
  $('worldDoneSelectBtn').addEventListener('click', showWorlds);
  $('winSelectBtn').addEventListener('click', showWorlds);
  $('worldsBackBtn').addEventListener('click', () => showPanel(screenPanels[getScreen()] ?? startPanel));

  // --- Key bindings -------------------------------------------------------
  for (const action of ACTIONS) {
    const row = document.createElement('div');
    row.className = 'binding';
    const label = document.createElement('span');
    label.textContent = action.label;
    const button = document.createElement('button');
    button.dataset.action = action.id;
    button.addEventListener('click', () => startListening(action.id));
    row.append(label, button);
    bindingList.append(row);
    buttons.set(action.id, button);
  }

  function renderBindings() {
    for (const [id, button] of buttons) {
      const listening = id === listeningFor;
      button.textContent = listening ? 'Press a key…' : bindingLabel(getBinding(id));
      button.classList.toggle('listening', listening);
    }
  }

  function startListening(actionId) {
    listeningFor = actionId;
    bindingMessage.textContent = 'Press a key, click a mouse button or scroll the wheel. Esc to cancel.';
    renderBindings();
  }

  function stopListening() {
    listeningFor = null;
    renderBindings();
  }

  function finishListening(code) {
    const actionId = listeningFor;
    const other = actionForCode(code);
    listeningFor = null;
    rebind(actionId, code);
    bindingMessage.textContent =
      other && other !== actionId ? `Swapped with ${ACTIONS.find((a) => a.id === other).label}.` : '';
  }

  // Capture phase so the input never reaches gameplay or other handlers.
  window.addEventListener(
    'keydown',
    (e) => {
      if (!listeningFor) return;
      e.preventDefault();
      e.stopPropagation();
      if (RESERVED_KEYS.includes(e.code)) {
        bindingMessage.textContent = 'Cancelled.';
        stopListening();
        return;
      }
      finishListening(e.code);
    },
    true,
  );

  // Mouse buttons can be bound too. The click that follows the mousedown is
  // swallowed so it doesn't also press whatever button is under the cursor.
  let swallowClick = false;
  window.addEventListener(
    'mousedown',
    (e) => {
      if (!listeningFor) return;
      e.preventDefault();
      e.stopPropagation();
      swallowClick = true;
      finishListening(`Mouse${e.button}`);
    },
    true,
  );
  window.addEventListener(
    'click',
    (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  window.addEventListener(
    'contextmenu',
    (e) => {
      if (listeningFor || swallowClick) e.preventDefault();
    },
    true,
  );
  // The wheel can be bound too (handy for switching guns).
  window.addEventListener(
    'wheel',
    (e) => {
      if (!listeningFor || e.deltaY === 0) return;
      e.preventDefault();
      e.stopPropagation();
      finishListening(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
    },
    { capture: true, passive: false },
  );
  // Right/middle clicks don't fire 'click', so clear the flag on mouseup too.
  window.addEventListener('mouseup', () => setTimeout(() => (swallowClick = false), 0), true);

  // --- Sensitivity --------------------------------------------------------
  slider.min = SENSITIVITY_MIN;
  slider.max = SENSITIVITY_MAX;
  slider.addEventListener('input', () => setSensitivity(slider.value));

  function renderSensitivity() {
    slider.value = getSensitivity();
    sliderValue.textContent = `${Number(getSensitivity()).toFixed(1)}×`;
    $('scopeMode').value = getScopeMode();
    $('showStats').checked = getShowStats();
    $('graphicsMode').value = getGraphics();
    $('showFps').checked = getShowFps();
    $('shadows').checked = getShadows();
    // Simple has no shadows: the box greys out but keeps its saved value.
    $('shadows').disabled = getGraphics() !== 'models';
    $('shadowsRow').classList.toggle('off', getGraphics() !== 'models');
    const snd = getSound();
    for (const k of ['master', 'effects']) {
      const id = k === 'master' ? 'soundMaster' : 'soundEffects';
      $(id).value = Math.round(snd[k] * 100);
      $(`${id}Value`).textContent = `${Math.round(snd[k] * 100)}%`;
    }
    $('soundMute').checked = snd.muted;
  }
  $('soundMaster').addEventListener('input', (e) => setSound({ master: Number(e.target.value) / 100 }));
  $('soundEffects').addEventListener('input', (e) => setSound({ effects: Number(e.target.value) / 100 }));
  $('soundMute').addEventListener('change', (e) => setSound({ muted: e.target.checked }));
  $('scopeMode').addEventListener('change', (e) => setScopeMode(e.target.value));
  $('showStats').addEventListener('change', (e) => setShowStats(e.target.checked));
  $('graphicsMode').addEventListener('change', (e) => {
    setGraphics(e.target.value);
    renderSensitivity(); // greys out Shadows in Simple
  });
  $('showFps').addEventListener('change', (e) => setShowFps(e.target.checked));
  $('shadows').addEventListener('change', (e) => setShadows(e.target.checked));

  $('resetBtn').addEventListener('click', () => {
    resetDefaults();
    bindingMessage.textContent = 'Settings reset to defaults.';
  });

  function renderAll() {
    renderBindings();
    renderSensitivity();
    renderControlsHint();
  }
  onChange(renderAll);
  renderAll();

  return {
    /** Current level, shown on the start screen. */
    setLevelInfo({ world = 1, number, name, custom = false, sandbox = false, edits = null }) {
      $('levelInfo').textContent = (sandbox ? name : custom ? `Custom level: ${name}` : `World ${world} · Level ${number}: ${name}`) + (edits ? ` · Edits: ${edits}` : '');
      restartBtn.hidden = custom || number === 1;
      $('quitCustomBtn').hidden = !custom || sandbox;
    },
    /** Start a custom level: pick your guns first if you own 3 or more, then play. */
    startCustom(start, { pick = true, levelGuns = [], onPick = null } = {}) {
      menu.classList.remove('hidden');
      onPick?.(null);
      if (pick && (needsPick() || levelGuns.length)) {
        showLoadout(start, onCustomCancel, { extra: levelGuns, onPick });
        return;
      }
      start();
      showStart();
      play();
    },
    showSettings,
    /** The Sandbox menu (tests; in play it opens with its key). */
    showSandbox,
    /** Back to the Main Menu (from the Level Builder). */
    showMain,
    /** Main Menu from the Level Builder's key (the builder has already asked, if it needed to). */
    goMainMenu,
    /** A custom level beaten. `coins` is { bonus, levelCoins, totalCoins } if it pays (Zane's Levels), else null. */
    showCustomDone({ levelName, time = 0, par = 0, source = 'mine', secrets = null, coins = null }) {
      showSecrets('customDone', secrets);
      for (const el of customDonePanel.querySelectorAll('.pays')) el.hidden = !coins;
      $('customDoneNoCoins').hidden = Boolean(coins);
      if (coins) {
        $('customDoneBonus').textContent = coins.bonus ? `+${coins.bonus}` : time <= par ? 'none for this level' : 'missed par';
        $('customDoneLevelCoins').textContent = String(coins.levelCoins);
        $('customDoneTotalCoins').textContent = String(coins.totalCoins);
      }
      $('customDoneLevel').textContent = levelName;
      const t = $('customDoneTime');
      t.textContent = formatTime(time);
      t.className = time <= par ? 'made' : 'missed';
      $('customDonePar').textContent = formatTime(par);
      $('customBackBtn').textContent = source === 'zane' ? 'Back to Level Builder' : 'Back to Builder';
      showPanel(customDonePanel);
      menu.classList.remove('hidden');
    },
    showDeath({ levelName, levelCoins, totalCoins, custom = false, coins = !custom, sandbox = false }) {
      // Custom levels: no shop, and a way back to the builder. Coins only show if the level pays them.
      for (const el of deathPanel.querySelectorAll('.main-only')) el.hidden = !coins;
      $('shopBtn').hidden = custom;
      $('deathBuilderBtn').hidden = !custom || sandbox; // (the Sandbox isn't from the builder)
      $('deathLevel').textContent = levelName;
      $('deathLevelCoins').textContent = String(levelCoins);
      $('deathTotalCoins').textContent = String(totalCoins);
      showPanel(deathPanel);
      menu.classList.remove('hidden');
    },
    /** A Secret Stash gift: pick an upgrade to raise for free (the game is paused). */
    showGift(items) {
      giftItems = items;
      shopFor(true);
      renderShop();
      showPanel(shopPanel);
      menu.classList.remove('hidden');
    },
    showLevelComplete({ levelName, levelCoins, totalCoins, time = 0, par = 0, bonus = 0, secrets = null }) {
      $('completeLevel').textContent = levelName;
      showPar('complete', time, par, bonus, secrets);
      $('completeLevelCoins').textContent = String(levelCoins);
      $('completeTotalCoins').textContent = String(totalCoins);
      showPanel(completePanel);
      menu.classList.remove('hidden');
    },
    showWorldDone({ worldName, nextWorld, levelCoins, totalCoins, time = 0, par = 0, bonus = 0, secrets = null }) {
      $('worldDoneName').textContent = worldName;
      $('worldDoneUnlocked').textContent = `${nextWorld} unlocked!`;
      showPar('worldDone', time, par, bonus, secrets);
      $('worldDoneLevelCoins').textContent = String(levelCoins);
      $('worldDoneTotalCoins').textContent = String(totalCoins);
      showPanel(worldDonePanel);
      menu.classList.remove('hidden');
    },
    showWorlds,
    showWin({ totalCoins, time = 0, par = 0, bonus = 0, secrets = null }) {
      showPar('win', time, par, bonus, secrets);
      $('winTotalCoins').textContent = String(totalCoins);
      showPanel(winPanel);
      menu.classList.remove('hidden');
    },
  };
}
