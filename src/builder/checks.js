// Level Builder: runs the same checks as `npm run check-levels` on the
// editor's level and finds the cell each problem is about.
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../config.js';
import { ENEMY_TYPES, LevelError, checkLevel, parseLevel } from '../levels/parseLevel.js';
import { modelToText, safeFileName } from './mapText.js';

/** An editor level, parsed but not checked (or null if it can't be read). Used by the 3D view. */
export function parseModel(model) {
  try {
    return parseLevel(modelToText(model, { legend: false }).text, safeFileName(model.name), PARSE_OPTIONS);
  } catch {
    return null;
  }
}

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
 * problems: [{ text, row, col, layer }] (row/col null for whole-level problems;
 * layer 0 is the floor, k is the model's layer k: a shelf or a layer with no board),
 * enemies }.
 */
export function checkModel(model) {
  const file = safeFileName(model.name);
  const { text, rowOfLine, layerOfLine } = modelToText(model, { legend: false });
  const toProblem = (msg) => {
    // "<file>, line N, column C: what's wrong" or "<file>: what's wrong"
    // (on a floating shelf: "<file>, line N, column C (shelf layer K): what's wrong";
    // on a layer with no board: "... (layer K): ...").
    const at = /^[^,:]*, line (\d+)(?:, column (\d+))?(?: \((?:shelf )?layer (\d+)\))?: ([\s\S]*)$/.exec(msg);
    if (at) {
      const row = rowOfLine(Number(at[1]));
      const col = at[2] ? Number(at[2]) - 1 : null;
      const layer = at[3] ? Number(at[3]) : layerOfLine(Number(at[1]));
      const shelf = layer ? `${layerLabel(model, layer)}, row` : 'Row';
      const where = row !== null && col !== null ? `${shelf} ${row + 1}, column ${col + 1}: ` : '';
      return { text: `${where}${cap(at[4])}`, row: col === null ? null : row, col, layer };
    }
    return { text: cap(msg.startsWith(`${file}:`) ? msg.slice(file.length + 1).trim() : msg), row: null, col: null, layer: 0 };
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

/** Enemies in a parsed level; each Sprinkle Swarm counts as its whole group, and each Fortune Cookie as its shards. */
export function enemyCount(level) {
  return (
    level.things.filter((t) => ENEMY_TYPES.includes(t.type)).length +
    level.things.filter((t) => t.type === 'sprinkleSwarm').length * (CONFIG.sprinkle.groupSize - 1) +
    level.things.filter((t) => t.type === 'fortuneCookie').length * (CONFIG.fortuneCookie.shards - 1)
  );
}

/** Warnings never block playing or publishing: just a heads-up. */
export function enemyWarnings(enemies) {
  return enemies > CONFIG.builder.enemyWarning
    ? [`${enemies} enemies. That many might run slow on a Chromebook (over ${CONFIG.builder.enemyWarning}).`]
    : [];
}

/** A layer's name in the builder: 'Shelf 1' or 'Layer 2' (numbered in stack order, from 1). */
export function layerLabel(model, k) {
  return k === 0 ? 'Floor' : `${model.layers?.[k - 1]?.kind === 'things' ? 'Layer' : 'Shelf'} ${k}`;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
