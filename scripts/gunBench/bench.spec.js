// The gun bench. Every gun, in every setup (see setups.js), unupgraded and
// fully upgraded, played by a bot that misses about half its shots (aim.js).
// Each (gun, upgrades, setup) is one test: it opens the setup once and plays
// seeded runs. In a job setup, a gun that does no damage in its first run
// can't reach there: it's recorded as 0 with no more runs.
//
// Settings (environment):
//   BENCH_GUNS=pistol,sniper   (default: all 12; each with the Pistol as its backup)
//   BENCH_PAIRS=shotgun+whisk,sniper+whisk   2-gun loadouts instead of BENCH_GUNS
//   BENCH_SMACK=1              smack only instead (it carries the Pistol but never shoots)
//   BENCH_DIR=bench-results    where results go
//   BENCH_SETUPS=crowd,corner  (default: all 9; see setups.js for the ids)
//   BENCH_RUNS=10              runs per gun and setup
//   BENCH_UPGRADES=both        0, max or both
//   BENCH_CAP=10               a shorter time cap in seconds, for quick checks
//   BENCH_OUT=file.json        save every run
//   BENCH_WORKERS=2
// Results go to test-results/gunBench/*.json as they finish, and a table is printed at the end.
import fs from 'node:fs';
import { test } from '../../tests/helpers.js';
import { SETUPS, SETUP_IDS } from './setups.js';
import { PLAY } from './aim.js';
import { openSetup, runOnce, loadoutName } from './run.js';
import { summary } from './summary.js';

const GUNS = process.env.BENCH_SMACK
  ? ['smack']
  : process.env.BENCH_PAIRS
    ? process.env.BENCH_PAIRS.split(',').map((x) => x.split('+'))
    : (process.env.BENCH_GUNS || Object.keys(PLAY).join(',')).split(',');
const SETS = (process.env.BENCH_SETUPS || SETUP_IDS.join(',')).split(',');
const RUNS = Number(process.env.BENCH_RUNS || 10);
const UPS = { 0: [false], max: [true], both: [false, true] }[process.env.BENCH_UPGRADES || 'both'];
const CAP = process.env.BENCH_CAP ? Number(process.env.BENCH_CAP) : null;
const DIR = process.env.BENCH_DIR || 'bench-results'; // (not test-results: Playwright empties that at the start of every run)

for (const setupId of SETS) {
  for (const gun of GUNS) {
    for (const up of UPS) {
      const name = loadoutName(gun);
      test(`${setupId} · ${name} · ${up ? 'max' : '0'}`, async ({ game: p }) => {
        const t0 = Date.now();
        await openSetup(p, setupId, gun, up);
        const runs = [];
        for (let i = 0; i < RUNS; i++) {
          const r = await runOnce(p, setupId, gun, 1000 + i * 7919, CAP);
          runs.push(r);
          if (i === 0 && SETUPS[setupId].kind === 'job' && r.damage === 0) break; // can't reach
        }
        const row = { setup: setupId, gun: name, up: up ? 'max' : '0', seconds: (Date.now() - t0) / 1000, cantReach: runs.length === 1 && RUNS > 1 && runs[0].damage === 0 && SETUPS[setupId].kind === 'job', runs };
        fs.mkdirSync(DIR, { recursive: true });
        fs.writeFileSync(`${DIR}/${setupId}.${name}.${row.up}.json`, JSON.stringify(row));
        console.log(JSON.stringify({ ...row, runs: undefined, ...summary(row) }));
      });
    }
  }
}

test.afterAll(() => {
  if (!fs.existsSync(DIR)) return;
  const rows = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')));
  if (process.env.BENCH_OUT) fs.writeFileSync(process.env.BENCH_OUT, JSON.stringify(rows, null, 1));
});
