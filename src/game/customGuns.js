// Step 23 part 2: your Gun Workshop's custom guns, saved with the edit sets
// under 'doughm.workshop.v1' as 'guns'. They only work in the Sandbox and
// custom levels: never in the shop, never owned, never your main-game pick.
import { setWorkshopList, workshopList } from './edits.js';
import { MAX_CUSTOM_GUNS, cleanGun } from './gunRecipe.js';

const load = () =>
  workshopList('guns')
    .slice(0, MAX_CUSTOM_GUNS)
    .map((g) => (g && typeof g.id === 'string' ? { id: g.id, ...cleanGun(g) } : null))
    .filter((g) => g && g.base);
let guns = load();
const save = () => setWorkshopList('guns', guns);
const newId = () => `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Your custom guns: [{ id, name, base, color, values }]. */
export const customGuns = () => guns;
export const getCustomGun = (id) => guns.find((g) => g.id === id) ?? null;

/** A new custom gun on this base. Returns it, or null when you have 12. */
export function createGun(base, { name, color = 'red', values = {} } = {}) {
  if (guns.length >= MAX_CUSTOM_GUNS) return null;
  const clean = cleanGun({ base, name, color, values });
  if (!clean) return null;
  const g = { id: newId(), ...clean };
  guns.push(g);
  save();
  return g;
}
/** Change a custom gun's name, color or numbers (values merge; null puts a number back to normal). */
export function updateGun(id, { name, color, values } = {}) {
  const g = getCustomGun(id);
  if (!g) return null;
  const merged = { ...g.values };
  for (const [k, v] of Object.entries(values ?? {})) {
    if (v === null) delete merged[k];
    else merged[k] = v;
  }
  Object.assign(g, cleanGun({ base: g.base, name: name ?? g.name, color: color ?? g.color, values: merged }));
  save();
  return g;
}
export function deleteGun(id) {
  guns = guns.filter((g) => g.id !== id);
  save();
}
/** For tests: read the saved list again. */
export function reloadGunsForTests() {
  guns = load();
}
