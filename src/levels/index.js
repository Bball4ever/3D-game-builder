// The levels, in order. To add a level, make a new .txt map (copy one of
// these for the legend), add it to this list and to its world in
// CONFIG.worlds (src/config.js).
import level1 from './level1.txt?raw';
import level2 from './level2.txt?raw';
import level3 from './level3.txt?raw';
import level4 from './level4.txt?raw';
import level5 from './level5.txt?raw';
import level6 from './level6.txt?raw';
import level7 from './level7.txt?raw';
import level8 from './level8.txt?raw';
import sandbox from './sandbox.txt?raw';
import { checkLevel, parseLevel } from './parseLevel.js';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../config.js';

const SOURCES = [
  ['level1.txt', level1],
  ['level2.txt', level2],
  ['level3.txt', level3],
  ['level4.txt', level4],
  ['level5.txt', level5],
  ['level6.txt', level6],
  ['level7.txt', level7],
  ['level8.txt', level8],
];

export const LEVELS = SOURCES.map(([file, text]) => parseLevel(text, file, PARSE_OPTIONS));

/** The Sandbox's test kitchen (Main Menu → Sandbox). It isn't in any world; only it may have a 'boss spot:' line. */
export const SANDBOX_LEVEL = parseLevel(sandbox, 'sandbox.txt', { ...PARSE_OPTIONS, allowBossSpot: true });

/**
 * Worlds, in order: { number, name, levels: [indexes into LEVELS] }.
 * Every level is in exactly one world, in the same order as LEVELS.
 */
export const WORLDS = CONFIG.worlds.map((w, i) => ({
  number: i + 1,
  name: w.name,
  levels: w.levels.map((file) => {
    const index = SOURCES.findIndex(([f]) => f === file);
    if (index < 0) throw new Error(`CONFIG.worlds: ${file} isn't in the levels list (src/levels/index.js).`);
    return index;
  }),
}));

/** Which world level `index` is in, and where: { world, place } (both from 0). */
export function worldOf(index) {
  for (let w = 0; w < WORLDS.length; w++) {
    const place = WORLDS[w].levels.indexOf(index);
    if (place >= 0) return { world: w, place };
  }
  return { world: 0, place: 0 };
}

/**
 * Zane's Levels: approved custom levels in src/levels/custom/. Drop a .txt
 * there and it shows up in the Level Builder menu (they never give coins).
 * `npm run check-levels` checks them too. A file that can't be read or fails
 * the checks for any reason is kept with `level: null` and an `error`, so the
 * menu can show it as broken instead of the game crashing.
 * Each entry: { file, name, text, level, error }.
 */
const CUSTOM_SOURCES = import.meta.glob('./custom/*.txt', { query: '?raw', import: 'default', eager: true });

export const CUSTOM_LEVELS = Object.entries(CUSTOM_SOURCES)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, raw]) => {
    const file = path.replace('./custom/', '').replace('./', '');
    const text = typeof raw === 'string' ? raw : '';
    const name = /^\s*name:\s*(.+)$/m.exec(text)?.[1].trim() || file;
    try {
      const level = parseLevel(text, file, PARSE_OPTIONS);
      const problems = checkLevel(level, CONFIG.levelLimits, NAV_OPTIONS);
      if (problems.length) throw new Error(problems[0]);
      return { file, name: level.name, text, level, error: null };
    } catch (e) {
      const error = String(e?.message ?? e).replace(/^[^:]*\.txt(, line \d+(, column \d+)?)?: /, (m, at) => (at ? `${at.slice(2)}: ` : ''));
      console.warn(`Zane's Levels: skipping ${file}: ${error}`);
      return { file, name, text, level: null, error };
    }
  });
