// Checks the retune goals (PLAN.md, Step 20 part 2b) against the bench results:
// `node scripts/gunBench/goals.js [results dir]`. Prints every goal that fails, per upgrade state.
//
// - "Better": at least 10% better for "fastest", at least 5% for "beats".
// - A gun that scores 0 in a setup (can't reach, no damage, never cleared) isn't ranked there.
// - General setups: crowd, hallway, tough one, long fight, both bosses.
//   No gun is fastest in more than 2 of them.
// - Every gun but the Pistol beats the Pistol in at least 2 of all 9 setups. The job guns only
//   need to beat it in their own setup (your pick). Where the Pistol scores 0, beating it means
//   clearing in at least half the runs.
// - Sniper (long range), Cookie Cutter (around the corner), Mortar (over the cover): top 3 in their
//   setup and clear it in at least 8 of 10; in the 4 close fights never fastest and no better
//   than the median gun (the Sniper may be, against the Tough one: your pick).
// - Croissant: crowd, hallway, long fight no better than 3rd (fully upgraded, 2nd in the hallway is
//   fine: your pick); bosses no better than the median gun.
import fs from 'node:fs';
import { SETUPS } from './setups.js';
import { PLAY } from './aim.js';
import { summary, median } from './summary.js';

const src = process.argv[2] || 'bench-results';
const rows = fs.readdirSync(src).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${src}/${f}`, 'utf8')));
const GUNS = Object.keys(PLAY);
const GENERAL = ['crowd', 'hallway', 'tough', 'longFight', 'burntLoaf', 'fruitcake'];
const CLOSE = ['crowd', 'hallway', 'tough', 'longFight'];
const ALL = Object.keys(SETUPS);
const JOB = { sniper: 'longRange', cutter: 'corner', mortar: 'cover' };

let failures = 0;
for (const up of ['0', 'max']) {
  const mine = rows.filter((r) => r.up === up);
  if (!mine.length) continue;
  const out = [];
  const fail = (msg) => { out.push(msg); failures++; };

  /** { score, higher, cleared, runs } or null when it scores 0 there. */
  const get = (gun, s) => {
    const r = mine.find((x) => x.setup === s && x.gun === gun);
    if (!r || r.cantReach) return null;
    const m = r.summary ?? summary(r);
    const higher = m.scoreKind === 'dps';
    if (higher ? m.score <= 0 : !m.cleared) return null;
    return { score: m.score, higher, cleared: m.cleared, runs: m.runs };
  };
  const better = (a, b, by) => (a.higher ? a.score >= b.score * (1 + by) : a.score <= b.score * (1 - by));
  const ranked = (s) => GUNS.map((g) => [g, get(g, s)]).filter(([, v]) => v)
    .sort((a, b) => (a[1].higher ? b[1].score - a[1].score : a[1].score - b[1].score));
  const rankOf = (gun, s) => ranked(s).findIndex(([g]) => g === gun) + 1; // 0 when unranked
  const fastest = (s) => {
    const r = ranked(s);
    return r.length > 1 && better(r[0][1], r[1][1], 0.1) ? r[0][0] : r.length === 1 ? r[0][0] : null;
  };
  const medianScore = (s) => median(ranked(s).map(([, v]) => v.score));
  const beatsMedian = (gun, s) => {
    const v = get(gun, s);
    if (!v) return false;
    const m = medianScore(s);
    return v.higher ? v.score > m : v.score < m;
  };

  // No gun fastest in more than 2 of the 6 general setups.
  const wins = {};
  for (const s of GENERAL) { const f = fastest(s); if (f) (wins[f] ??= []).push(s); }
  for (const [g, ss] of Object.entries(wins)) if (ss.length > 2) fail(`${g} is fastest in ${ss.length} general setups (${ss.join(', ')})`);

  // Every gun beats the Pistol in at least 2 setups.
  for (const g of GUNS.filter((x) => x !== 'pistol')) {
    const beat = ALL.filter((s) => {
      const v = get(g, s);
      if (!v) return false;
      const p = get('pistol', s);
      return p ? better(v, p, 0.05) : v.cleared * 2 >= v.runs;
    });
    if (!JOB[g] && beat.length < 2) fail(`${g} beats the Pistol in only ${beat.length} (${beat.join(', ') || 'none'})`);
    if (JOB[g] && !beat.includes(JOB[g])) fail(`${g} doesn't beat the Pistol in its own setup (${JOB[g]})`);
  }

  // Job guns.
  for (const [g, s] of Object.entries(JOB)) {
    const v = get(g, s);
    const rank = rankOf(g, s);
    if (!v || rank > 3) fail(`${g} is ${rank ? `#${rank}` : 'unranked'} in its own setup ${s} (needs top 3)`);
    if (v && v.cleared < 8 * (v.runs / 10)) fail(`${g} clears its own setup ${s} in only ${v.cleared}/${v.runs}`);
    for (const c of CLOSE) {
      if (g === 'sniper' && c === 'tough') continue; // a single big, slow enemy is fair game for a sniper
      if (fastest(c) === g) fail(`${g} is fastest in close fight ${c}`);
      else if (beatsMedian(g, c)) fail(`${g} is better than the median gun in close fight ${c} (${get(g, c).score.toFixed(1)} vs ${medianScore(c).toFixed(1)})`);
    }
  }

  // The Croissant.
  for (const s of ['crowd', 'hallway', 'longFight']) {
    if (up === 'max' && s === 'hallway') continue; // 2nd is fine there: two croissants kill a line about as fast as it walks in (your pick)
    const r = rankOf('croissant', s);
    if (r && r < 3) fail(`croissant is #${r} in ${s} (needs 3rd or lower)`);
  }
  for (const s of ['burntLoaf', 'fruitcake']) if (beatsMedian('croissant', s)) fail(`croissant beats the median gun on ${s}`);

  console.log(`\n${up === '0' ? 'Unupgraded' : 'Fully upgraded'}: ${out.length ? `${out.length} failing` : 'all goals met'}`);
  for (const m of out) console.log(`  - ${m}`);
}
process.exitCode = failures ? 1 : 0;
