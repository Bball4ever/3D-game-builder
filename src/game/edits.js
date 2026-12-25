// Step 23 part 1b: edit sets, and the one place that decides which numbers the
// game uses. At startup it keeps a copy of every editable normal value. Starting
// the Sandbox or a custom level writes the active set's values into CONFIG
// (only the numbers themselves change, never the objects that hold them, so
// every part of the game sees them); starting a main level writes the normal
// values back. The main game and the shop always use normal numbers.
//
// Saved under 'doughm.workshop.v1': { sets: [{ id, name, values: { id: n } }], active }.
// Custom guns (Step 23 part 2) are kept here too, as 'guns' (see customGuns.js).
import { CONFIG } from '../config.js';
import { CHANCE_SUMS, CYCLES, PAIRS, buildEntries } from './editLimits.js';

const STORAGE_KEY = 'doughm.workshop.v1';
export const MAX_SETS = 20;
export const MAX_NAME = 24;

const { entries: ENTRIES, leftOut: LEFT_OUT } = buildEntries();
const BY_ID = new Map(ENTRIES.map((e) => [e.id, e]));
const listeners = new Set();

/** Every editable number (with its normal value and limits), and what was left out and why. */
export const editEntries = () => ENTRIES;
export const leftOutNumbers = () => LEFT_OUT;
export const entryFor = (id) => BY_ID.get(id) ?? null;

// --- Saved sets ----------------------------------------------------------------
function fresh() {
  return { sets: [], active: null };
}

/** Keep only known numbers, each clamped to its limits, and keep pairs and cycles in order. */
export function cleanValues(values) {
  const out = {};
  if (!values || typeof values !== 'object') return out;
  for (const [id, v] of Object.entries(values)) {
    const e = BY_ID.get(id);
    const n = Number(v);
    if (!e || !Number.isFinite(n)) continue;
    let c = Math.min(e.max, Math.max(e.min, n));
    if (e.whole) c = Math.round(c);
    if (c !== e.normal) out[id] = c;
  }
  const val = (id) => out[id] ?? BY_ID.get(id)?.normal;
  for (const [a, b] of PAIRS) {
    if (!BY_ID.has(a) || !BY_ID.has(b)) continue;
    if (val(a) >= val(b)) out[a] = Math.max(BY_ID.get(a).min, val(b) * 0.9); // the first gives way
    if (val(a) >= val(b)) out[b] = Math.min(BY_ID.get(b).max, val(a) / 0.9);
  }
  for (const { cycle, parts } of CYCLES) {
    const need = parts.reduce((s, p) => s + val(p), 0) + 0.5;
    if (val(cycle) < need) out[cycle] = need; // a cycle always keeps its warning (it may go past 4× to do it)
  }
  for (const ids of CHANCE_SUMS) {
    const sum = ids.reduce((s, id) => s + val(id), 0);
    if (sum > 1) for (const id of ids) out[id] = val(id) / sum;
  }
  return out;
}

function load() {
  const state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object' && Array.isArray(saved.sets)) {
      for (const s of saved.sets.slice(0, MAX_SETS)) {
        if (!s || typeof s.id !== 'string' || typeof s.name !== 'string') continue;
        state.sets.push({ id: s.id, name: s.name.slice(0, MAX_NAME) || 'Edits', values: cleanValues(s.values) });
      }
      if (state.sets.some((s) => s.id === saved.active)) state.active = saved.active;
      // (Later parts keep their own lists here: carry them over untouched.)
      for (const k of Object.keys(saved)) if (!['sets', 'active'].includes(k)) state[k] = saved[k];
    }
  } catch {
    // A broken saved file: start over with no sets.
  }
  return state;
}

let state = load();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be unavailable; sets still work this session.
  }
  for (const fn of listeners) fn();
}

export const onEditsChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const editSets = () => state.sets;
/** Other workshop lists kept under the same saved key ('guns', 'enemies'): read and replace. */
export const workshopList = (key) => (Array.isArray(state[key]) ? state[key] : []);
export function setWorkshopList(key, list) {
  state[key] = list;
  save();
}
export const getSet = (id) => state.sets.find((s) => s.id === id) ?? null;
export const activeSet = () => getSet(state.active);
/** Is a set with at least one edit active? (Then even Zane's Levels pay no coins.) */
export const editsOn = () => Object.keys(activeSet()?.values ?? {}).length > 0;

const newId = () => `set${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const cleanName = (name, fallback) => (String(name ?? '').trim().slice(0, MAX_NAME) || fallback);

/** A new empty set (or null at the limit). */
export function createSet(name) {
  if (state.sets.length >= MAX_SETS) return null;
  const set = { id: newId(), name: cleanName(name, `Edits ${state.sets.length + 1}`), values: {} };
  state.sets.push(set);
  save();
  return set;
}
export function copySet(id) {
  const from = getSet(id);
  if (!from || state.sets.length >= MAX_SETS) return null;
  const set = { id: newId(), name: cleanName(`${from.name} copy`, 'Edits'), values: { ...from.values } };
  state.sets.push(set);
  save();
  return set;
}
export function renameSet(id, name) {
  const set = getSet(id);
  if (!set) return;
  set.name = cleanName(name, set.name);
  save();
}
export function deleteSet(id) {
  state.sets = state.sets.filter((s) => s.id !== id);
  if (state.active === id) state.active = null;
  save();
}
/** One active set (or none: null). */
export function setActive(id) {
  state.active = id && getSet(id) ? id : null;
  save();
}
/** Change one number in a set (clamped; the normal value removes the edit). */
export function setValue(setId, id, value) {
  const set = getSet(setId);
  if (!set || !BY_ID.has(id)) return;
  set.values = cleanValues({ ...set.values, [id]: value });
  save();
}
export function resetValue(setId, id) {
  const set = getSet(setId);
  if (!set) return;
  const { [id]: _, ...rest } = set.values;
  set.values = cleanValues(rest);
  save();
}
/** Reset to defaults: every edit in the set, or only those of one thing (a gun, an enemy...). */
export function resetSet(setId, thing = null) {
  const set = getSet(setId);
  if (!set) return;
  set.values = thing ? cleanValues(Object.fromEntries(Object.entries(set.values).filter(([id]) => BY_ID.get(id)?.thing !== thing))) : {};
  save();
}
/** The value a set gives a number (its normal value if the set doesn't change it). */
export const valueIn = (setId, id) => getSet(setId)?.values[id] ?? BY_ID.get(id)?.normal;

/** Reset Progress: no active set. Saved sets stay, like your custom levels. */
export function clearActive() {
  setActive(null);
}

// --- Applying ------------------------------------------------------------------
function write(path, value) {
  let o = CONFIG;
  for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
  o[path[path.length - 1]] = value;
}
let applied = 'normal';

/**
 * Pick the numbers for what's starting: 'main' (normal numbers) or 'custom'
 * (the Sandbox or a custom level: the active set, if any). Returns the set used.
 */
export function applyFor(kind) {
  for (const e of ENTRIES) write(e.path, e.normal);
  applied = 'normal';
  if (kind !== 'custom') return null;
  const set = activeSet();
  if (!set) return null;
  for (const [id, v] of Object.entries(cleanValues(set.values))) write(BY_ID.get(id).path, v);
  applied = set.id;
  return set;
}
/** For tests: which set's numbers are in CONFIG ('normal' or a set id). */
export const appliedSet = () => applied;
/** For tests: does every editable number match its normal value? */
export function allNormal() {
  return ENTRIES.every((e) => {
    let o = CONFIG;
    for (const k of e.path) o = o?.[k];
    return o === e.normal || (o === undefined && e.path[e.path.length - 1] === 'noticeDistance');
  });
}
/** For tests: forget everything (as if the saved data were gone). */
export function reloadForTests() {
  state = load();
}
