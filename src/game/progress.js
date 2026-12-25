// Your place in the game, saved in the browser so a reload continues there:
//   unlocked  how many worlds you can play (World 1 is always open)
//   at        the level you're on in each world (0 = its first level)
//   last      the world you played last (Play continues there)
//   cleared   which worlds you've beaten
// Older saves (doughm.progress.v1, just a level number) move over to World 1.
const STORAGE_KEY = 'doughm.progress.v2';
const OLD_KEY = 'doughm.progress.v1';

/** Fresh progress for `worlds` (the WORLDS list). */
export function newProgress(worlds) {
  return { unlocked: 1, at: worlds.map(() => 0), last: 0, cleared: worlds.map(() => false) };
}

/** Load saved progress, fixed up to fit `worlds` (levels and worlds can change between versions). */
export function loadProgress(worlds) {
  const p = newProgress(worlds);
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved) {
      const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
      const i = Number(old?.level);
      // The old levels were World 1's, in order.
      if (Number.isInteger(i) && i >= 0 && i < worlds[0].levels.length) saved = { at: [i] };
    }
  } catch {
    saved = null;
  }
  if (!saved || typeof saved !== 'object') return p;
  const int = (v, min, max, fallback) => (Number.isInteger(v) && v >= min && v <= max ? v : fallback);
  p.unlocked = int(saved.unlocked, 1, worlds.length, 1);
  worlds.forEach((w, i) => {
    p.at[i] = int(saved.at?.[i], 0, w.levels.length - 1, 0);
    p.cleared[i] = saved.cleared?.[i] === true;
  });
  // One world past the highest one you've beaten is always open, so a save from
  // before a new world was added (Step 25: World 3) opens it once World 2 is beaten.
  const beaten = p.cleared.lastIndexOf(true);
  if (beaten >= 0) p.unlocked = Math.max(p.unlocked, Math.min(worlds.length, beaten + 2));
  p.last = int(saved.last, 0, p.unlocked - 1, 0);
  return p;
}

export function saveProgress(p) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Storage unavailable: progress lasts for this session only.
  }
}
