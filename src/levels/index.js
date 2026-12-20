// The levels, in order. To add a level, make a new .txt map (copy one of
// these for the legend) and add it to this list.
import level1 from './level1.txt?raw';
import level2 from './level2.txt?raw';
import level3 from './level3.txt?raw';
import { parseLevel } from './parseLevel.js';
import { PARSE_OPTIONS } from '../config.js';

const SOURCES = [
  ['level1.txt', level1],
  ['level2.txt', level2],
  ['level3.txt', level3],
];

export const LEVELS = SOURCES.map(([file, text]) => parseLevel(text, file, PARSE_OPTIONS));

/**
 * Zane's Levels: approved custom levels in src/levels/custom/. Drop a .txt
 * there and it shows up in the Level Builder menu (they never give coins).
 * `npm run check-levels` checks them too, so a broken one is skipped here.
 */
const CUSTOM_SOURCES = import.meta.glob('./custom/*.txt', { query: '?raw', import: 'default', eager: true });

export const CUSTOM_LEVELS = Object.entries(CUSTOM_SOURCES)
  .sort(([a], [b]) => a.localeCompare(b))
  .flatMap(([path, text]) => {
    const file = path.replace('./', '');
    try {
      return [{ file, text, level: parseLevel(text, file, PARSE_OPTIONS) }];
    } catch (e) {
      console.warn(`Skipping ${file}: ${e.message}`);
      return [];
    }
  });
