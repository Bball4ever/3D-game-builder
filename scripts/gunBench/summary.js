// The numbers for one gun in one setup: medians of its runs.
import { SETUPS } from './setups.js';

export const median = (xs) => {
  const v = [...xs].sort((a, b) => a - b);
  return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : 0;
};

/**
 * score: seconds to clear for charging fights (the cap when not cleared),
 * damage per second to the boss for bosses, damage per second for job setups.
 */
export function summary(row) {
  const rs = row.runs;
  const s = SETUPS[row.setup];
  const dps = s.kind === 'job' || s.boss;
  const one = (r) => (s.boss ? r.bossDps : dps ? r.dps : r.cleared ? r.time : s.cap);
  return {
    score: median(rs.map(one)),
    scoreKind: dps ? 'dps' : 'time',
    cleared: rs.filter((r) => r.cleared).length,
    runs: rs.length,
    lost: median(rs.map((r) => r.lost)),
    selfLost: median(rs.map((r) => r.selfLost)),
    deaths: rs.reduce((t, r) => t + r.deaths, 0),
    switches: median(rs.map((r) => r.switches)),
    assists: rs.reduce((t, r) => t + (r.assists ?? 0), 0),
    spread: rs.length > 1 ? [Math.min(...rs.map(one)), Math.max(...rs.map(one))] : null,
  };
}
