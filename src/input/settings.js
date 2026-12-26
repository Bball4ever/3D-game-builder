import {
  ACTIONS,
  DEFAULT_SENSITIVITY,
  RESERVED_KEYS,
  SCOPE_MODES,
  SENSITIVITY_MAX,
  SENSITIVITY_MIN,
} from './actions.js';

const STORAGE_KEY = '3dgb.settings.v1';
export const GRAPHICS_MODES = ['simple', 'models'];
const listeners = new Set();

function defaults() {
  return {
    bindings: Object.fromEntries(ACTIONS.map((a) => [a.id, a.default])),
    sensitivity: DEFAULT_SENSITIVITY,
    scopeMode: 'hold',
    showStats: false, // health bars and damage numbers
    graphics: 'simple', // 'simple' (plain shapes, the default) or 'models' (cartoon models built in code)
    // Step 31: true once you pick Graphics yourself. Saves from before Step 31 wrote 'models' (the old
    // default) whenever any setting changed, so a saved Graphics only counts when this is true.
    graphicsPicked: false,
    showFps: false,
    shadows: false, // shadows from the main light (only with Graphics on Models)
    // Step 30: sound. Volumes 0-1. (Music has its own volume later: room is left for it.)
    sound: { master: 0.8, effects: 0.8, muted: false },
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
      const isSaved = (a) => typeof saved.bindings?.[a.id] === 'string' && !RESERVED_KEYS.includes(saved.bindings[a.id]);
      for (const a of ACTIONS) if (isSaved(a)) state.bindings[a.id] = saved.bindings[a.id];
      // A newly added action whose default key you already use elsewhere starts unbound.
      for (const a of ACTIONS) {
        if (isSaved(a)) continue;
        if (ACTIONS.some((b) => b !== a && isSaved(b) && state.bindings[b.id] === state.bindings[a.id])) {
          state.bindings[a.id] = null;
        }
      }
      if (saved.sensitivity !== undefined) state.sensitivity = clampSensitivity(saved.sensitivity);
      if (SCOPE_MODES.includes(saved.scopeMode)) state.scopeMode = saved.scopeMode;
      if (typeof saved.showStats === 'boolean') state.showStats = saved.showStats;
      if (saved.graphicsPicked === true && GRAPHICS_MODES.includes(saved.graphics)) {
        state.graphics = saved.graphics;
        state.graphicsPicked = true;
      }
      if (typeof saved.showFps === 'boolean') state.showFps = saved.showFps;
      if (saved.sound && typeof saved.sound === 'object') state.sound = cleanSound(saved.sound, state.sound);
      if (typeof saved.shadows === 'boolean') state.shadows = saved.shadows;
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
  if (!code) return undefined;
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

export function getScopeMode() {
  return state.scopeMode;
}

/** Show stats: health bars over enemies you've hit, and damage numbers. */
export function getShowStats() {
  return state.showStats;
}

export function setShowStats(on) {
  state.showStats = !!on;
  save();
}

/** Graphics: 'simple' (plain shapes, the default) or 'models' (enemies built from many shapes, with faces and motion). */
export function getGraphics() {
  return state.graphics;
}

export function setGraphics(mode) {
  if (!GRAPHICS_MODES.includes(mode) || mode === state.graphics) return;
  state.graphics = mode;
  state.graphicsPicked = true;
  save();
}

// (Function declarations: load() runs before this part of the file.)
function vol(v, d) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d;
}
function cleanSound(v, d) {
  return { master: vol(v.master, d.master), effects: vol(v.effects, d.effects), muted: typeof v.muted === 'boolean' ? v.muted : d.muted };
}

/** Sound: { master, effects (0-1), muted }. */
export function getSound() {
  return { ...state.sound };
}

export function setSound(changes) {
  state.sound = cleanSound({ ...state.sound, ...changes }, state.sound);
  save();
}

/** Show FPS: a frames-per-second number under the coins. */
export function getShowFps() {
  return state.showFps;
}

export function setShowFps(on) {
  state.showFps = !!on;
  save();
}

/** Shadows: on or off (off to start). They only show with Graphics on Models; Simple keeps the saved choice. */
export function getShadows() {
  return state.shadows;
}

export function setShadows(on) {
  state.shadows = !!on;
  save();
}

export function setScopeMode(mode) {
  if (!SCOPE_MODES.includes(mode)) return;
  state.scopeMode = mode;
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
