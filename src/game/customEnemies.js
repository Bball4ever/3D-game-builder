// Step 23 part 3: your Enemy Workshop's custom enemies, saved with the edit sets
// under 'doughm.workshop.v1' as 'enemies'. They only appear in the Sandbox and
// custom levels, never drop coins or donuts, and can't be bosses.
import { setWorkshopList, workshopList } from './edits.js';
import { MAX_CUSTOM_ENEMIES, cleanEnemy } from './enemyRecipe.js';

const load = () =>
  workshopList('enemies')
    .slice(0, MAX_CUSTOM_ENEMIES)
    .map((r) => (r && typeof r.id === 'string' ? { id: r.id, ...cleanEnemy(r) } : null))
    .filter((r) => r && r.base);
let enemies = load();
const save = () => setWorkshopList('enemies', enemies);
const newId = () => `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Your custom enemies: [{ id, name, base, color, values }]. */
export const customEnemies = () => enemies;
export const getCustomEnemy = (id) => enemies.find((r) => r.id === id) ?? null;

/** A new custom enemy on this base. Returns it, or null when you have 24. */
export function createEnemy(base, { name, color = 'red', values = {} } = {}) {
  if (enemies.length >= MAX_CUSTOM_ENEMIES) return null;
  const clean = cleanEnemy({ base, name, color, values });
  if (!clean) return null;
  const r = { id: newId(), ...clean };
  enemies.push(r);
  save();
  return r;
}
/** Change a custom enemy's name, color or numbers (values merge; null puts a number back to normal). */
export function updateEnemy(id, { name, color, values } = {}) {
  const r = getCustomEnemy(id);
  if (!r) return null;
  const merged = { ...r.values };
  for (const [k, v] of Object.entries(values ?? {})) {
    if (v === null) delete merged[k];
    else merged[k] = v;
  }
  Object.assign(r, cleanEnemy({ base: r.base, name: name ?? r.name, color: color ?? r.color, values: merged }));
  save();
  return r;
}
export function deleteEnemy(id) {
  enemies = enemies.filter((r) => r.id !== id);
  save();
}
