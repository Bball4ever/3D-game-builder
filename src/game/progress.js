// Which level you're on, saved in the browser so a reload continues there.
const STORAGE_KEY = 'doughm.progress.v1';

export function loadLevelIndex(levelCount) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    const i = Number(saved?.level);
    return Number.isInteger(i) && i >= 0 && i < levelCount ? i : 0;
  } catch {
    return 0;
  }
}

export function saveLevelIndex(index) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ level: index }));
  } catch {
    // Storage unavailable: progress lasts for this session only.
  }
}
