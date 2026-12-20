// Level Builder: runs the same checks as `npm run check-levels` on the
// editor's level and finds the cell each problem is about.
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../config.js';
import { ENEMY_TYPES, LevelError, checkLevel, parseLevel } from '../levels/parseLevel.js';
import { modelToText, safeFileName } from './mapText.js';

/** A parsed and checked custom level (or null), from level file text. Used to play one. */
export function levelFromText(text, file = 'custom.txt') {
  try {
    const level = parseLevel(text, file, PARSE_OPTIONS);
    return checkLevel(level, CONFIG.levelLimits, NAV_OPTIONS).length ? null : level;
  } catch {
    return null;
  }
}

/**
 * Check an editor level. Returns { level (parsed, or null if it can't be read),
 * problems: [{ text, row, col }] (row/col null for whole-level problems),
 * enemies }.
 */
export function checkModel(model) {
  const file = safeFileName(model.name);
  const { text, rowOfLine } = modelToText(model, { legend: false });
  const toProblem = (msg) => {
    // "<file>, line N, column C: what's wrong" or "<file>: what's wrong"
    const at = /^[^,:]*, line (\d+)(?:, column (\d+))?: ([\s\S]*)$/.exec(msg);
    if (at) {
      const row = rowOfLine(Number(at[1]));
      const col = at[2] ? Number(at[2]) - 1 : null;
      const where = row !== null && col !== null ? `Row ${row + 1}, column ${col + 1}: ` : '';
      return { text: `${where}${cap(at[3])}`, row: col === null ? null : row, col };
    }
    return { text: cap(msg.startsWith(`${file}:`) ? msg.slice(file.length + 1).trim() : msg), row: null, col: null };
  };
  let level;
  try {
    level = parseLevel(text, file, PARSE_OPTIONS);
  } catch (e) {
    if (!(e instanceof LevelError)) throw e;
    return { level: null, problems: [toProblem(e.message)], warnings: [], enemies: 0 };
  }
  const problems = checkLevel(level, CONFIG.levelLimits, NAV_OPTIONS).map(toProblem);
  const enemies = enemyCount(level);
  return { level, problems, warnings: enemyWarnings(enemies), enemies };
}

/** Enemies in a parsed level; each Sprinkle Swarm counts as its whole group. */
export function enemyCount(level) {
  return (
    level.things.filter((t) => ENEMY_TYPES.includes(t.type)).length +
    level.things.filter((t) => t.type === 'sprinkleSwarm').length * (CONFIG.sprinkle.groupSize - 1)
  );
}

/** Warnings never block playing or publishing: just a heads-up. */
export function enemyWarnings(enemies) {
  return enemies > CONFIG.builder.enemyWarning
    ? [`${enemies} enemies. That many might run slow on a Chromebook (over ${CONFIG.builder.enemyWarning}).`]
    : [];
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
