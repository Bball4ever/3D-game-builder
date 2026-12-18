// The single place where player controls are defined.
// To add a new action (e.g. reload), append an entry here. The settings
// menu lists it automatically, and gameplay code reads it with
// input.isDown('<id>') or input.pressed('<id>').
//
// Bindings are KeyboardEvent.code strings (layout-independent, e.g. 'KeyW',
// 'Space') or mouse buttons as 'MouseN' ('Mouse0' left, 'Mouse1' middle,
// 'Mouse2' right).
export const ACTIONS = [
  { id: 'forward', label: 'Move forward', default: 'KeyW' },
  { id: 'back', label: 'Move back', default: 'KeyS' },
  { id: 'left', label: 'Move left', default: 'KeyA' },
  { id: 'right', label: 'Move right', default: 'KeyD' },
  { id: 'jump', label: 'Jump', default: 'Space' },
  { id: 'shoot', label: 'Shoot', default: 'Mouse0' },
];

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
