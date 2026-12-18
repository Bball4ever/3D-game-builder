// Checks every level map in src/levels: run with `npm run check-levels`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from '../src/config.js';
import { ENEMY_TYPES, checkLevel, parseLevel } from '../src/levels/parseLevel.js';

const dir = new URL('../src/levels/', import.meta.url).pathname;
const files = readdirSync(dir).filter((f) => f.endsWith('.txt')).sort();
let failed = false;

for (const file of files) {
  try {
    const level = parseLevel(readFileSync(join(dir, file), 'utf8'), file);
    const problems = checkLevel(level, CONFIG.levelLimits);
    const count = (type) => level.things.filter((t) => t.type === type).length;
    const enemies = level.things.filter((t) => ENEMY_TYPES.includes(t.type)).length;
    if (problems.length) {
      failed = true;
      console.log(`✗ ${file} (${level.name})`);
      for (const p of problems) console.log(`    ${p}`);
    } else {
      console.log(
        `✓ ${file} (${level.name}): ${level.width}×${level.height} cells, ` +
          `${count('moldyDough')} Moldy Dough, ${count('crumbSpitter')} Crumb Spitters (${enemies} enemies), ` +
          `${count('checkpoint')} checkpoints, ${count('donut')} donuts, ${count('ammo')} ammo`,
      );
    }
  } catch (err) {
    failed = true;
    console.log(`✗ ${file}\n    ${err.message}`);
  }
}
process.exit(failed ? 1 : 0);
