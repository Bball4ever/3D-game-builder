// Enemies find their way: up and down stairs, ramps and ladders to reach
// you, never inside walls or below the floor, and a crowd around you on a
// counter settles down instead of jittering.
import { test, expect, play, freezeSim, sim, cell } from './helpers.js';

async function trial(p, lv, pc, py, ec, ey, seconds, type = 'moldyDough') {
  await p.evaluate(
    ([lv, pc, py, ec, ey, type]) => {
      const g = window.game;
      if (g.lvl.index !== lv) g.startLevel(lv);
      g.enemies.clear();
      g.crumbs.clear();
      g.player.reset([pc[0], py, pc[2]], 0);
      g.run.health = 1e9;
      g.run.armor = 0;
      g.enemies.spawn(type, [ec[0], ey, ec[2]], { id: 'x', awake: true });
    },
    [lv, cell(...pc), py, cell(...ec), ey, type],
  );
  return p.evaluate((n) => {
    const g = window.game;
    let maxFeet = -99;
    let minFeet = 99;
    for (let i = 0; i < n; i++) {
      g.update(1 / 60);
      const e = g.enemies.list[0];
      maxFeet = Math.max(maxFeet, e.pos[1] - e.half[1]);
      minFeet = Math.min(minFeet, e.pos[1] - e.half[1]);
    }
    const e = g.enemies.list[0];
    const pl = g.player.state.position;
    const inside = g.lvl.built.colliders.some((c) => [0, 1, 2].every((k) => e.pos[k] - e.half[k] < c.max[k] - 0.02 && e.pos[k] + e.half[k] > c.min[k] + 0.02));
    return { feet: +(e.pos[1] - e.half[1]).toFixed(1), dist: Math.hypot(e.pos[0] - pl[0], e.pos[2] - pl[2]), inside, hurtYou: g.run.health < 1e9, minFeet: +minFeet.toFixed(1), maxFeet: +maxFeet.toFixed(1) };
  }, seconds * 60);
}

const CHASES = [
  ['L1 floor enemy takes the long stairs up to the counter', 0, [9, 2], 6, [10, 10], 0, 16, 6, 0],
  ['L1 counter enemy comes down to you', 0, [6, 12], 0, [8, 2], 6, 12, 0, 0],
  ['L1 floor enemy walks up the ramp to the tower', 0, [28, 20], 4, [34, 16], 0, 12, 4, 0],
  ['L1 tower enemy walks down the ramp', 0, [36, 24], 0, [28, 21], 4, 12, 0, 0],
  ['L2 floor enemy up the north stairs', 1, [12, 2], 6, [14, 8], 0, 16, 6, 0],
  ['L2 counter enemy up the stairs to the shelf', 1, [27, 5], 10, [36, 8], 6, 16, 10, 6],
  ['L3 counter enemy up the strip stairs to the middle shelf', 2, [14, 11], 10, [15, 22], 6, 14, 10, 6],
  ['L3 fridge enemy up the stairs to the top shelf', 2, [30, 2], 16, [33, 12], 12, 14, 16, 12],
  ['L3 floor enemy: ramp, landing, stairs to the counter', 2, [23, 23], 6, [18, 14], 0, 18, 6, 0],
];

for (const [name, lv, pc, py, ec, ey, secs, feet, minFeet] of CHASES) {
  test(name, async ({ game: p }) => {
    await play(p);
    await freezeSim(p);
    const r = await trial(p, lv, pc, py, ec, ey, secs);
    expect(r).toMatchObject({ feet, minFeet, inside: false, hurtYou: true });
    expect(r.dist).toBeLessThan(1.6);
  });
}

test('a Crumb Spitter on the tower stays up there and shoots', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await trial(p, 0, [36, 20], 0, [28, 21], 4, 10, 'crumbSpitter');
  expect(r).toMatchObject({ feet: 4, minFeet: 4, maxFeet: 4, inside: false, hurtYou: true });
});

test('enemies chasing you around Levels 1-3 never end up inside walls or under the floor', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  for (let lv = 0; lv < 3; lv++) {
    await p.evaluate((lv) => {
      const g = window.game;
      g.startLevel(lv);
      g.run.health = 1e9;
      g.enemies.list.forEach((e) => (g.enemies.wake ? g.enemies.wake(e) : (e.awake = true)));
    }, lv);
    for (let i = 0; i < 10; i++) await sim(p, 120, i % 2 ? ['forward'] : ['left']);
    const r = await p.evaluate(() => {
      const g = window.game;
      const cols = g.lvl.built.colliders;
      const bad = g.enemies.list.filter((e) => cols.some((c) => [0, 1, 2].every((k) => e.pos[k] - e.half[k] < c.max[k] - 0.05 && e.pos[k] + e.half[k] > c.min[k] + 0.05)));
      const fell = g.enemies.list.filter((e) => e.pos[1] - e.half[1] < -0.05);
      return { enemies: g.enemies.list.length, inside: bad.map((e) => e.id), below: fell.map((e) => e.id) };
    });
    expect(r.enemies, `level ${lv + 1}`).toBeGreaterThan(0);
    expect(r.inside, `level ${lv + 1} inside walls`).toEqual([]);
    expect(r.below, `level ${lv + 1} under the floor`).toEqual([]);
  }
});

test('a crowd around you on a counter settles down (no jitter)', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(
    ([top, spots]) => {
      const g = window.game;
      g.enemies.clear();
      g.crumbs.clear();
      g.player.reset([top[0], 1.0, top[2]], Math.PI);
      g.run.health = 100;
      spots.forEach((s, i) => g.enemies.spawn('moldyDough', s, { id: `t${i}`, awake: true }));
      const frames = [];
      for (let i = 0; i < 9 * 60; i++) {
        g.update(1 / 60);
        if (i >= 6 * 60) frames.push(g.enemies.list.map((e) => [e.pos[0], e.pos[2]]));
      }
      const pl = g.player.state.position;
      const cols = g.lvl.built.colliders;
      return {
        feet: +g.player.feetY.toFixed(2),
        health: g.run.health,
        enemies: g.enemies.list.map((e, i) => {
          let path = 0;
          for (let k = 1; k < frames.length; k++) path += Math.hypot(frames[k][i][0] - frames[k - 1][i][0], frames[k][i][1] - frames[k - 1][i][1]);
          return {
            dist: Math.hypot(e.pos[0] - pl[0], e.pos[2] - pl[2]),
            inside: cols.some((c) => [0, 1, 2].every((k) => e.pos[k] - e.half[k] < c.max[k] - 0.01 && e.pos[k] + e.half[k] > c.min[k] + 0.01)),
            path,
          };
        }),
      };
    },
    [cell(9, 8), [cell(5, 10), cell(14, 10), cell(7, 12), cell(13, 6)]],
  );
  // You stand on a 1 m counter: they crowd close but can't bite.
  expect(r.feet).toBe(1);
  expect(r.health).toBe(100);
  for (const e of r.enemies) {
    expect(e.inside).toBe(false);
    expect(e.dist).toBeLessThan(2.2);
    expect(e.path).toBeLessThan(0.5); // barely moving over the last 3 s
  }
});
