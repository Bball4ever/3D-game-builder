// Level Builder: your custom levels, saved in this browser. Each level is
// saved under its own hidden id, never its name, so two levels with the same
// name never overwrite each other.
const STORAGE_KEY = 'doughm.customLevels.v1';

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((l) => l && typeof l.id === 'string' && typeof l.text === 'string') : [];
  } catch {
    return [];
  }
}

function store(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false; // storage full or blocked
  }
}

/** The name line of a level file. */
export function nameOf(text) {
  return /^\s*name:\s*(.+)$/m.exec(text)?.[1].trim() || 'Untitled';
}

export function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `lvl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** All saved levels, newest change first: [{ id, name, text, updated }]. */
export function listLevels() {
  return load()
    .map((l) => ({ ...l, name: nameOf(l.text) }))
    .sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
}

export function getLevel(id) {
  return listLevels().find((l) => l.id === id) ?? null;
}

/** Save (or update) a level by id. Returns false if the browser refused. */
export function saveLevel(id, text) {
  const list = load();
  const i = list.findIndex((l) => l.id === id);
  const entry = { id, text, updated: Date.now() };
  if (i >= 0) list[i] = entry;
  else list.push(entry);
  return store(list);
}

export function deleteLevel(id) {
  store(load().filter((l) => l.id !== id));
}

/** Other saved levels with this name (any case), for the same-name warning. */
export function sameName(id, name) {
  const key = name.trim().toLowerCase();
  return listLevels().filter((l) => l.id !== id && l.name.toLowerCase() === key);
}
