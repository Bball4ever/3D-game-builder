// Prints the gun bench's results as tables: `node scripts/gunBench/table.js [results dir or json]`.
// One table per upgrade state: each gun in each setup (median of its runs).
//   Charging fights: seconds to clear (lower is better), and how many runs cleared.
//   Bosses: damage per second to the boss, and deaths.
//   Job setups: damage per second, and how many runs cleared; "can't reach" when the first run did nothing.
import fs from 'node:fs';
import { SETUPS, SETUP_IDS } from './setups.js';
import { PLAY } from './aim.js';
import { summary } from './summary.js';

const src = process.argv[2] || 'bench-results';
const rows = fs.statSync(src).isDirectory()
  ? fs.readdirSync(src).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${src}/${f}`, 'utf8')))
  : JSON.parse(fs.readFileSync(src, 'utf8'));

const NAMES = { pistol: 'Pistol', shotgun: 'Sprinkle Shotgun', whisk: 'Whisk Blaster', baguette: 'Baguette', frosting: 'Frosting', sniper: 'Piping Bag Sniper', cutter: 'Cookie Cutter', zapper: 'Toaster Zapper', chili: 'Chili Popper', croissant: 'Croissant', gumdrop: 'Gumdrop Mines', mortar: 'Marshmallow Mortar' };
const sets = SETUP_IDS.filter((s) => rows.some((r) => r.setup === s));

for (const up of ['0', 'max']) {
  const mine = rows.filter((r) => r.up === up);
  if (!mine.length) continue;
  console.log(`\n### ${up === '0' ? 'Unupgraded' : 'Fully upgraded'}\n`);
  console.log(`| Gun | ${sets.map((s) => `${SETUPS[s].n}. ${SETUPS[s].label}`).join(' | ')} |`);
  console.log(`| --- |${sets.map(() => ' --- |').join('')}`);
  for (const gun of Object.keys(PLAY)) {
    const cells = sets.map((s) => {
      const r = mine.find((x) => x.setup === s && x.gun === gun);
      if (!r) return '';
      if (r.cantReach) return "can't reach";
      const m = r.summary ?? summary(r); // (rows rebuilt from a log keep only their summary)
      const extra = [];
      if (m.deaths) extra.push(`${m.deaths}†`);
      if (m.switches) extra.push('P');
      if (m.assists) extra.push(`${m.assists}A`);
      const tail = extra.length ? ` ${extra.join(' ')}` : '';
      if (m.scoreKind === 'time') return `${m.cleared ? m.score.toFixed(1) + ' s' : '—'} (${m.cleared}/${m.runs})${tail}`;
      if (SETUPS[s].boss) return `${m.score.toFixed(1)}${tail}`;
      return `${m.score.toFixed(1)} (${m.cleared}/${m.runs})${tail}`;
    });
    console.log(`| ${NAMES[gun]} | ${cells.join(' | ')} |`);
  }
}
console.log('\nCharging fights (1-4): median seconds to clear, (runs cleared). Bosses (8-9): damage per second to the boss. Job setups (5-7): damage per second, (runs cleared).');
console.log("†: deaths over all runs. P: it ran out and used the backup Pistol. A: times it was stuck 3 s and moved on a cell, over all runs. can't reach: no damage in its first run, so no more runs.");
