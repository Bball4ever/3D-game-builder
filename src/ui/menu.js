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
  onChange,
  rebind,
  resetDefaults,
  setSensitivity,
} from '../input/settings.js';

const $ = (id) => document.getElementById(id);

/**
 * Start/pause, death, level complete, win and controls settings screens.
 * Settings rows are built from ACTIONS. `getScreen()` says which game screen
 * is up ('dead', 'complete', 'win' or null) when the mouse is released.
 */
export function createMenu(
  canvas,
  { getScreen = () => null, onTryAgain = () => {}, onNextLevel = () => {}, onPlayAgain = () => {}, onRestart = () => {} } = {},
) {
  const menu = $('menu');
  const startPanel = $('startPanel');
  const settingsPanel = $('settingsPanel');
  const lockHint = $('lockHint');
  const deathPanel = $('deathPanel');
  const completePanel = $('completePanel');
  const winPanel = $('winPanel');
  const screenPanels = { dead: deathPanel, complete: completePanel, win: winPanel };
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

  const showLockHints = (v) => {
    lockHint.hidden = !v;
    for (const h of lockHints) h.hidden = !v;
  };

  function play() {
    showLockHints(false);
    // Chrome refuses to re-lock for about a second after the mouse is released.
    const failed = () => showLockHints(true);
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
    menu.classList.toggle('hidden', locked);
    if (locked) {
      started = true;
      playBtn.textContent = 'Resume';
    } else if (screenPanels[getScreen()]) {
      showPanel(screenPanels[getScreen()]);
    } else {
      showStart();
    }
  });

  playBtn.addEventListener('click', play);
  // Each screen button runs its game action once, then (re)locks the mouse.
  const screenButton = (id, screen, action) =>
    $(id).addEventListener('click', () => {
      if (getScreen() === screen) action();
      play();
    });
  screenButton('tryAgainBtn', 'dead', onTryAgain);
  screenButton('nextLevelBtn', 'complete', onNextLevel);
  screenButton('playAgainBtn', 'win', onPlayAgain);
  restartBtn.addEventListener('click', () => {
    onRestart();
    started = false;
    showStart();
  });
  // Clicking the dimmed background (not a panel) on the start screen also plays.
  menu.addEventListener('click', (e) => {
    if (e.target === menu && !startPanel.hidden) play();
  });

  // --- Panels -------------------------------------------------------------
  function showPanel(panel) {
    stopListening();
    for (const p of [startPanel, settingsPanel, deathPanel, completePanel, winPanel]) p.hidden = p !== panel;
  }
  function showStart() {
    showPanel(startPanel);
    playBtn.textContent = started ? 'Resume' : 'Click to play';
    renderControlsHint();
  }
  function showSettings() {
    showPanel(settingsPanel);
    bindingMessage.textContent = '';
  }
  $('settingsBtn').addEventListener('click', showSettings);
  $('backBtn').addEventListener('click', showStart);

  function renderControlsHint() {
    const move = ['forward', 'left', 'back', 'right'].map((id) => bindingLabel(getBinding(id))).join('');
    $('controlsHint').textContent =
      `${move} to move · ${bindingLabel(getBinding('jump'))} to jump · ` +
      `${bindingLabel(getBinding('shoot'))} to shoot · Mouse to look · Esc to pause`;
  }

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
    bindingMessage.textContent = 'Press a key or click a mouse button. Esc to cancel.';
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
  // Right/middle clicks don't fire 'click', so clear the flag on mouseup too.
  window.addEventListener('mouseup', () => setTimeout(() => (swallowClick = false), 0), true);

  // --- Sensitivity --------------------------------------------------------
  slider.min = SENSITIVITY_MIN;
  slider.max = SENSITIVITY_MAX;
  slider.addEventListener('input', () => setSensitivity(slider.value));

  function renderSensitivity() {
    slider.value = getSensitivity();
    sliderValue.textContent = `${Number(getSensitivity()).toFixed(1)}×`;
  }

  $('resetBtn').addEventListener('click', () => {
    resetDefaults();
    bindingMessage.textContent = 'Controls reset to defaults.';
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
    setLevelInfo({ number, name }) {
      $('levelInfo').textContent = `Level ${number}: ${name}`;
      restartBtn.hidden = number === 1;
    },
    showDeath({ levelName, levelCoins, totalCoins }) {
      $('deathLevel').textContent = levelName;
      $('deathLevelCoins').textContent = String(levelCoins);
      $('deathTotalCoins').textContent = String(totalCoins);
      showPanel(deathPanel);
      menu.classList.remove('hidden');
    },
    showLevelComplete({ levelName, levelCoins, totalCoins }) {
      $('completeLevel').textContent = levelName;
      $('completeLevelCoins').textContent = String(levelCoins);
      $('completeTotalCoins').textContent = String(totalCoins);
      showPanel(completePanel);
      menu.classList.remove('hidden');
    },
    showWin({ totalCoins }) {
      $('winTotalCoins').textContent = String(totalCoins);
      showPanel(winPanel);
      menu.classList.remove('hidden');
    },
  };
}
