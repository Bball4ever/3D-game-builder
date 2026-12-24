// The gun bench (scripts/gunBench): a quick run works, and the Over the cover
// setup really is one only lobbed shots get past.
import { test, expect } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { SETUPS } from '../scripts/gunBench/setups.js';
import { openSetup, runOnce } from '../scripts/gunBench/run.js';

test('the bench plays a short crowd fight with the pistol and records it', async ({ game: p }) => {
  await openSetup(p, 'crowd', 'pistol', false);
  const r = await runOnce(p, 'crowd', 'pistol', 1000, 10);
  for (const k of ['done', 'cleared', 'time', 'dps', 'damage', 'lost', 'selfLost', 'deaths', 'ammoUsed', 'ammoLeft', 'switches']) expect(r, k).toHaveProperty(k);
  expect(r.done).toBe(true);
  expect(r.time).toBeLessThanOrEqual(10);
  expect(r.damage).toBeGreaterThan(0); // it hit something
  expect(r.switches).toBe(0); // the pistol never runs out
});

test('over the cover: you can\'t see a spitter over the 4 m counter, even at the top of a jump, but every Mortar shell at the edges of its spread clears it', async ({ game: p }) => {
  const S = SETUPS.cover;
  const M = CONFIG.guns.mortar;
  await openSetup(p, 'cover', 'mortar', false);
  const out = await p.evaluate(
    ([S, M, jump, eye]) => {
      const g = window.game;
      g.enemies.clear();
      g.player.reset([S.start[0], 0.05, S.start[1]], S.start[2]);
      for (let i = 0; i < 20; i++) g.update(1 / 60);
      const o = g.player.aim().origin;
      // The closest spitter spot.
      const spots = S.enemies.map((e) => e.pos);
      const flat = (a) => Math.hypot(a[0] - o[0], a[2] - o[2]);
      const near = spots.reduce((a, b) => (flat(b) < flat(a) ? b : a));
      // Seen from the top of a jump (eyes 4 m up)? The spitter's head is 1.6 m up.
      const top = [o[0], jump + eye, o[2]];
      const hidden = spots.every((s) => !g.bot.sees(top, [s[0], 1.6, s[2]]) && !g.bot.sees(o, [s[0], 0.8, s[2]]));
      // The bench's aim: pitch from distance, (d - 8) / 22 x 45 degrees up.
      const d = flat(near);
      const up = (Math.min(1, (d - M.minRange) / (M.maxRange - M.minRange)) * M.maxRangePitch * Math.PI) / 180;
      const yaw = Math.atan2(near[0] - o[0], near[2] - o[2]);
      // The widest spread standing still: standing + the most bloom.
      const edge = ((M.accuracy.standing + M.accuracy.max) * Math.PI) / 180;
      const shells = [];
      for (const [dy, dp] of [[0, 0], [edge, 0], [-edge, 0], [0, edge], [0, -edge]]) {
        const y = yaw + dy, u = up + dp;
        const dir = [Math.sin(y) * Math.cos(u), Math.sin(u), Math.cos(y) * Math.cos(u)];
        const land = g.mortarLanding(o, dir);
        const s = g.mortars.fire(o.map((v, i) => v + dir[i] * 0.5), land, g.guns.carried[1].stats);
        let last = [...s.mesh.position.asArray()];
        let lowest = Infinity; // lowest height while over the counter
        for (let i = 0; i < 200 && g.mortars.live.includes(s); i++) {
          last = s.mesh.position.asArray();
          if (last[2] <= S.counter.max[2] && last[2] >= S.counter.min[2]) lowest = Math.min(lowest, last[1]);
          g.mortars.tick(1 / 60);
        }
        shells.push({ land: land.map((v) => +v.toFixed(2)), burst: last.map((v) => +v.toFixed(2)), lowest: +lowest.toFixed(2) });
      }
      return { d: +d.toFixed(1), hidden, shells };
    },
    [S, M, CONFIG.move.jumpHeight, CONFIG.move.eyeHeight],
  );
  console.log(JSON.stringify(out));
  expect(out.hidden).toBe(true);
  expect(out.shells).toHaveLength(5);
  for (const s of out.shells) {
    expect(s.lowest, 'over the counter, above its top').toBeGreaterThan(S.counter.max[1] + M.size);
    expect(s.burst[2], 'it lands past the counter').toBeGreaterThan(S.counter.max[2]);
    expect(Math.hypot(s.burst[0] - s.land[0], s.burst[2] - s.land[2]), 'where it was aimed').toBeLessThan(0.5);
  }
});
