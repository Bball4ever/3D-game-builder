import {
  ACTIONS,
  DEFAULT_SENSITIVITY,
  RESERVED_KEYS,
  SENSITIVITY_MAX,
  SENSITIVITY_MIN,
} from './actions.js';

const STORAGE_KEY = '3dgb.settings.v1';
const listeners = new Set();

function defaults() {
  return {
    bindings: Object.fromEntries(ACTIONS.map((a) => [a.id, a.default])),
    sensitivity: DEFAULT_SENSITIVITY,
  };
}

function clampSensitivity(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return DEFAULT_SENSITIVITY;
  return Math.min(SENSITIVITY_MAX, Math.max(SENSITIVITY_MIN, n));
}

function load() {
  const state = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      // Only keep known actions; new actions keep their defaults.
      for (const a of ACTIONS) {
        const code = saved.bindings?.[a.id];
        if (typeof code === 'string' && !RESERVED_KEYS.includes(code)) state.bindings[a.id] = code;
      }
      if (saved.sensitivity !== undefined) state.sensitivity = clampSensitivity(saved.sensitivity);
    }
  } catch {
    // Corrupt or unavailable storage: fall back to defaults.
  }
  return state;
}

let state = load();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be unavailable (private mode); settings still apply this session.
  }
  for (const fn of listeners) fn(state);
}

export function getBinding(actionId) {
  return state.bindings[actionId];
}

/** Action currently bound to `code`, or undefined. */
export function actionForCode(code) {
  return ACTIONS.find((a) => state.bindings[a.id] === code)?.id;
}

export function getSensitivity() {
  return state.sensitivity;
}

/**
 * Bind `code` to `actionId`. If another action already uses `code`, the two
 * actions swap keys. Returns false if the key is reserved.
 */
export function rebind(actionId, code) {
  if (RESERVED_KEYS.includes(code)) return false;
  const previous = state.bindings[actionId];
  const other = actionForCode(code);
  if (other && other !== actionId) state.bindings[other] = previous;
  state.bindings[actionId] = code;
  save();
  return true;
}

export function setSensitivity(value) {
  state.sensitivity = clampSensitivity(value);
  save();
}

export function resetDefaults() {
  state = defaults();
  save();
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
