import { ACTIONS } from './actions.js';
import { actionForCode, getBinding } from './settings.js';

/**
 * Keyboard + mouse state for gameplay. Gameplay code asks about actions
 * ('jump'), never raw keys, so rebinding just works.
 */
export function createInput(canvas) {
  const held = new Set(); // binding codes currently held
  const pressedCodes = new Set(); // codes pressed since the last consumePressed()
  let mouseDX = 0;
  let mouseDY = 0;
  let enabled = false; // only true while playing (mouse locked)

  const isLocked = () => document.pointerLockElement === canvas;

  function clear() {
    held.clear();
    pressedCodes.clear();
    mouseDX = 0;
    mouseDY = 0;
  }

  window.addEventListener('keydown', (e) => {
    if (!enabled) return;
    if (actionForCode(e.code)) e.preventDefault(); // e.g. stop Space scrolling
    if (!e.repeat && !held.has(e.code)) pressedCodes.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', clear);

  window.addEventListener('mousedown', (e) => {
    if (!enabled) return;
    const code = `Mouse${e.button}`;
    if (!held.has(code)) pressedCodes.add(code);
    held.add(code);
  });
  window.addEventListener('mouseup', (e) => held.delete(`Mouse${e.button}`));
  // Right click can be bound, so don't open the context menu while playing.
  window.addEventListener('contextmenu', (e) => {
    if (enabled) e.preventDefault();
  });

  // Each wheel notch is a press of 'WheelUp' or 'WheelDown'.
  window.addEventListener(
    'wheel',
    (e) => {
      if (!enabled || e.deltaY === 0) return;
      e.preventDefault();
      pressedCodes.add(e.deltaY < 0 ? 'WheelUp' : 'WheelDown');
    },
    { passive: false },
  );

  document.addEventListener('mousemove', (e) => {
    if (!enabled) return;
    mouseDX += e.movementX;
    mouseDY += e.movementY;
  });

  const syncEnabled = () => {
    enabled = isLocked();
    if (!enabled) clear(); // no stuck keys after Esc
  };
  document.addEventListener('pointerlockchange', syncEnabled);

  return {
    /** True while the action's key is held. */
    isDown(actionId) {
      return held.has(getBinding(actionId));
    },
    /**
     * True if the action's key went down since the last call for this action.
     * Each press is reported once.
     */
    pressed(actionId) {
      const code = getBinding(actionId);
      if (!pressedCodes.has(code)) return false;
      pressedCodes.delete(code);
      return true;
    },
    /** Mouse movement in pixels since the last call. */
    takeMouseDelta() {
      const d = { x: mouseDX, y: mouseDY };
      mouseDX = 0;
      mouseDY = 0;
      return d;
    },
    /** Drop presses of keys no action uses, so the set doesn't grow forever. */
    endFrame() {
      for (const code of pressedCodes) {
        if (!ACTIONS.some((a) => getBinding(a.id) === code)) pressedCodes.delete(code);
      }
    },
    get enabled() {
      return enabled;
    },
    /** For tests and debugging: force input on without pointer lock. */
    _setEnabled(v) {
      enabled = v;
      if (!v) clear();
    },
  };
}
