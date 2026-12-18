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

/** Start screen + controls settings. Builds its rows from ACTIONS. */
export function createMenu(canvas) {
  const menu = $('menu');
  const startPanel = $('startPanel');
  const settingsPanel = $('settingsPanel');
  const lockHint = $('lockHint');
  const bindingList = $('bindingList');
  const bindingMessage = $('bindingMessage');
  const slider = $('sensitivity');
  const sliderValue = $('sensitivityValue');

  let listeningFor = null; // action id waiting for a key
  const buttons = new Map();

  // --- Pointer lock -------------------------------------------------------
  function play() {
    lockHint.hidden = true;
    try {
      const result = canvas.requestPointerLock();
      // Chrome rejects re-locking for ~1s after Esc; show a hint instead of an error.
      if (result && typeof result.catch === 'function') result.catch(() => (lockHint.hidden = false));
    } catch {
      lockHint.hidden = false;
    }
  }
  document.addEventListener('pointerlockerror', () => (lockHint.hidden = false));
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    menu.classList.toggle('hidden', locked);
    if (!locked) showStart();
  });

  $('playBtn').addEventListener('click', play);
  // Clicking the dimmed background (not a panel) on the start screen also plays.
  menu.addEventListener('click', (e) => {
    if (e.target === menu && !startPanel.hidden) play();
  });

  // --- Panels -------------------------------------------------------------
  function showStart() {
    stopListening();
    settingsPanel.hidden = true;
    startPanel.hidden = false;
    renderControlsHint();
  }
  function showSettings() {
    startPanel.hidden = true;
    settingsPanel.hidden = false;
    bindingMessage.textContent = '';
  }
  $('settingsBtn').addEventListener('click', showSettings);
  $('backBtn').addEventListener('click', showStart);

  function renderControlsHint() {
    const move = ['forward', 'left', 'back', 'right'].map((id) => bindingLabel(getBinding(id))).join('');
    $('controlsHint').textContent =
      `${move} to move · ${bindingLabel(getBinding('jump'))} to jump · Mouse to look · Esc to release`;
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
    listeningFor = listeningFor === actionId ? null : actionId; // click again to cancel
    bindingMessage.textContent = listeningFor ? 'Press Esc to cancel.' : '';
    renderBindings();
  }

  function stopListening() {
    listeningFor = null;
    renderBindings();
  }

  // Capture phase so the key never reaches gameplay or other handlers.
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
      const actionId = listeningFor;
      const other = actionForCode(e.code);
      listeningFor = null;
      rebind(actionId, e.code);
      bindingMessage.textContent =
        other && other !== actionId
          ? `Swapped with ${ACTIONS.find((a) => a.id === other).label}.`
          : '';
    },
    true,
  );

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
}
