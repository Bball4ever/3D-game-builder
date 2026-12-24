// Checks the Step 20 part 3 goals for 2-gun pairs and smack only, and prints
// their tables:
//   node scripts/gunBench/pairGoals.js <single-gun results> <pair results> [smack-only results]
// - Pairs: no pair is fastest (at least 10% better than the next pair) in more
//   than 2 of the 6 general setups. Also shows how much better each pair is
//   than its better gun alone (for information).
// - Smack only (crowd, hallway, tough one, long fight; unupgraded and fully
//   upgraded): never fastest and no better than the median gun, among the
//   single guns. Shows its health lost.
import fs from 'node:fs';
import { summary, median } from './summary.js';

const [singleDir, pairDir, smackDir] = process.argv.slice(2);
const load = (dir) => (dir && fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))) : []);
const singles = load(singleDir);
const pairs = load(pairDir);
const smack = load(smackDir);
const GENERAL = ['crowd', 'hallway', 'tough', 'longFight', 'burntLoaf', 'fruitcake'];
const CLOSE = ['crowd', 'hallway', 'tough', 'longFight'];

/** { score, higher } or null when it scores 0 there (as goals.js). */
function get(rows, name, s, up) {
  const r = rows.find((x) => x.setup === s && x.gun === name && x.up === up);
  if (!r || r.cantReach) return null;
  const m = summary(r);
  const higher = m.scoreKind === 'dps';
  if (higher ? m.score <= 0 : !m.cleared) return null;
  return { score: m.score, higher, lost: m.lost, cleared: m.cleared, runs: m.runs };
}
const better = (a, b, by) => (a.higher ? a.score >= b.score * (1 + by) : a.score <= b.score * (1 - by));
const fmt = (v) => (v ? v.score.toFixed(1) : '-');

let failures = 0;
for (const up of ['0', 'max']) {
  const out = [];
  const fail = (m) => { out.push(m); failures++; };
  const names = [...new Set(pairs.filter((r) => r.up === up && r.gun.includes('+')).map((r) => r.gun))].sort();
  if (names.length) {
    console.log(`\nPairs, ${up === '0' ? 'unupgraded' : 'fully upgraded'} (time to clear in s, lower is better; bosses: boss damage a second)`);
    console.log(['Pair', ...GENERAL, 'vs better gun alone'].join(' | '));
    const wins = {};
    for (const s of GENERAL) {
      const r = names.map((n) => [n, get(pairs, n, s, up)]).filter(([, v]) => v).sort((a, b) => (a[1].higher ? b[1].score - a[1].score : a[1].score - b[1].score));
      if (r.length && (r.length === 1 || better(r[0][1], r[1][1], 0.1))) (wins[r[0][0]] ??= []).push(s);
    }
    for (const n of names) {
      const gain = GENERAL.map((s) => {
        const v = get(pairs, n, s, up);
        const alone = n.split('+').map((g) => get(singles, g, s, up)).filter(Boolean).sort((a, b) => (a.higher ? b.score - a.score : a.score - b.score))[0];
        if (!v || !alone) return null;
        return v.higher ? v.score / alone.score - 1 : alone.score / v.score - 1;
      }).filter((x) => x !== null);
      console.log([n, ...GENERAL.map((s) => fmt(get(pairs, n, s, up))), gain.length ? `${(median(gain) * 100).toFixed(0)}% (median)` : '-'].join(' | '));
    }
    for (const [n, ss] of Object.entries(wins)) if (ss.length > 2) fail(`pair ${n} is fastest in ${ss.length} general setups (${ss.join(', ')})`);
  }
  if (smack.some((r) => r.up === up)) {
    console.log(`\nSmack only, ${up === '0' ? 'unupgraded' : 'fully upgraded'}: time to clear (s) | median gun | fastest gun | cleared | health lost (median)`);
    for (const s of CLOSE) {
      const r = smack.find((x) => x.setup === s && x.gun === 'smack' && x.up === up);
      if (!r) continue;
      const m = summary(r);
      const guns = [...new Set(singles.filter((x) => x.up === up && x.setup === s).map((x) => x.gun))].map((g) => get(singles, g, s, up)).filter(Boolean);
      const scores = guns.map((v) => v.score).sort((a, b) => a - b);
      const med = median(scores);
      const v = get(smack, 'smack', s, up);
      console.log(`${s}: ${v ? v.score.toFixed(1) : 'not cleared'} | ${med.toFixed(1)} | ${scores[0]?.toFixed(1) ?? '-'} | ${m.cleared}/${m.runs} | ${m.lost}`);
      if (v && scores.length && v.score <= scores[0]) fail(`smack only is fastest in ${s} (${v.score.toFixed(1)} s)`);
      else if (v && v.score < med) fail(`smack only is better than the median gun in ${s} (${v.score.toFixed(1)} vs ${med.toFixed(1)} s)`);
    }
  }
  console.log(`${up === '0' ? 'Unupgraded' : 'Fully upgraded'}: ${out.length ? `${out.length} failing` : 'all goals met'}`);
  for (const m of out) console.log(`  - ${m}`);
}
process.exitCode = failures ? 1 : 0;
