// The single place where player controls are defined.
// To add a new action, append an entry here. The settings
// menu lists it automatically, and gameplay code reads it with
// input.isDown('<id>') or input.pressed('<id>').
//
// Bindings are KeyboardEvent.code strings (layout-independent, e.g. 'KeyW',
// 'Space'), mouse buttons as 'MouseN' ('Mouse0' left, 'Mouse1' middle,
// 'Mouse2' right), or the mouse wheel as 'WheelUp' / 'WheelDown'. Wheel
// bindings only work for press actions (input.pressed), not held ones.
export const ACTIONS = [
  { id: 'forward', label: 'Move forward', default: 'KeyW' },
  { id: 'back', label: 'Move back', default: 'KeyS' },
  { id: 'left', label: 'Move left', default: 'KeyA' },
  { id: 'right', label: 'Move right', default: 'KeyD' },
  { id: 'jump', label: 'Jump', default: 'Space' },
  { id: 'shoot', label: 'Shoot', default: 'Mouse0' },
  { id: 'gun1', label: 'First gun', default: 'Digit1' },
  { id: 'gun2', label: 'Second gun', default: 'Digit2' },
  { id: 'nextGun', label: 'Next gun', default: 'WheelDown' },
  { id: 'prevGun', label: 'Previous gun', default: 'WheelUp' },
  { id: 'scope', label: 'Scope (zoom)', default: 'ShiftLeft' },
  { id: 'reload', label: 'Reload', default: 'KeyR' },
  { id: 'smack', label: 'Smack (rolling pin)', default: 'KeyF' },
  { id: 'dash', label: 'Dash', default: 'Tab' },
  { id: 'bomb', label: 'Throw bomb', default: 'KeyG' },
  { id: 'mainMenu', label: 'Main Menu', default: 'KeyM' },
  { id: 'sandboxMenu', label: 'Sandbox menu (in the Sandbox)', default: 'KeyB' },
];

// Scope: 'hold' zooms while the key is held, 'toggle' switches it on and off.
export const SCOPE_MODES = ['hold', 'toggle'];

export const DEFAULT_SENSITIVITY = 1;
export const SENSITIVITY_MIN = 0.1;
export const SENSITIVITY_MAX = 5;

// Keys that can never be bound. Esc is used by the browser to release the mouse.
export const RESERVED_KEYS = ['Escape'];

const SPECIAL_NAMES = {
  Space: 'Space',
  ShiftLeft: 'Left Shift',
  ShiftRight: 'Right Shift',
  ControlLeft: 'Left Ctrl',
  ControlRight: 'Right Ctrl',
  AltLeft: 'Left Alt',
  AltRight: 'Right Alt',
  MetaLeft: 'Left Meta',
  MetaRight: 'Right Meta',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  WheelUp: 'Wheel up',
  WheelDown: 'Wheel down',
};

/** Human-readable name for a binding code, e.g. 'KeyW' -> 'W'. */
export function bindingLabel(code) {
  if (!code) return 'Unbound';
  if (SPECIAL_NAMES[code]) return SPECIAL_NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  if (code.startsWith('Mouse')) {
    const names = ['Left Mouse', 'Middle Mouse', 'Right Mouse'];
    return names[Number(code.slice(5))] ?? `Mouse ${code.slice(5)}`;
  }
  return code;
}
