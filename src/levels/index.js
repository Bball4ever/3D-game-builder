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
