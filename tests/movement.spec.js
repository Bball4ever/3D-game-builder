// Walking up and down stairs and ramps, and ladders (grab, climb up and down, step off, jump off).
import { test, expect, play, freezeSim, sim, cell } from './helpers.js';

const E = Math.PI / 2;
const W = -Math.PI / 2;
const N = 0;
const S = Math.PI;

const place = (p, lv, c, feet, yaw) =>
  p.evaluate(
    ([lv, pos, yaw]) => {
      const g = window.game;
      if (g.lvl.index !== lv) g.startLevel(lv);
      g.enemies.clear();
      g.player.reset(pos, yaw);
      g.run.health = 1e9;
    },
    [lv, [cell(...c)[0], feet, cell(...c)[2]], yaw],
  );

/** Walk `n` steps: where you end up, and whether you ever left the ground. */
const walk = (p, n, held = ['forward']) =>
  p.evaluate(
    ([n, held]) => {
      const g = window.game;
      g.__held = new Set(held);
      let air = 0;
      for (let i = 0; i < n; i++) {
        g.update(1 / 60);
        if (!g.player.state.grounded) air++;
      }
      g.__held = new Set();
      return { feet: +g.player.feetY.toFixed(2), air };
    },
    [n, held],
  );

test('stairs and ramps on Levels 1-3, never leaving the ground', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const trips = [
    ['L1 stairs up to the counter', 0, [6, 9], 0, N, 120, 6],
    ['L1 stairs down to the floor', 0, [6, 2], 6, S, 120, 0],
    ['L1 ramp up to the tower', 0, [35, 20], 0, W, 120, 4],
    ['L1 ramp down from the tower', 0, [29, 20], 4, E, 120, 0],
    ['L2 north stairs', 1, [12, 9], 0, N, 120, 6],
    ['L2 stairs to the shelf', 1, [36, 6], 6, W, 140, 10],
    ['L3 strip stairs to the middle shelf', 2, [15, 17], 6, N, 120, 10],
    ['L3 fridge stairs to the top shelf', 2, [33, 8], 12, N, 120, 16],
    ['L3 ramp to the landing', 2, [17, 16], 0, E, 90, 4],
    ['L3 landing stairs to the counter', 2, [23, 17], 4, S, 90, 6],
    ['L1 into the side of a ramp (blocked)', 0, [30, 22], 0, N, 60, 0],
  ];
  for (const [name, lv, c, feet, yaw, n, want] of trips) {
    await place(p, lv, c, feet, yaw);
    await sim(p, 10);
    expect(await walk(p, n), name).toEqual({ feet: want, air: 0 });
  }
});

test('ladders: grab at the foot, forward up, back down, hold still, step off the top, jump off', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const look = (yaw, pitch) =>
    p.evaluate(
      ([y, pt]) => {
        const s = window.game.player.state;
        s.yaw = y;
        s.pitch = pt;
      },
      [yaw, pitch],
    );
  const everClimb = (n, held) =>
    p.evaluate(
      ([n, held]) => {
        const g = window.game;
        g.__held = new Set(held);
        let c = false;
        for (let i = 0; i < n; i++) {
          g.update(1 / 60);
          c = c || Boolean(g.player.state.climbing);
        }
        g.__held = new Set();
        return c;
      },
      [n, held],
    );
  // Walk into Level 1's east ladder: it grabs you. Forward climbs at 3 m/s.
  await place(p, 0, [34, 12], 0, E);
  await sim(p, 5);
  expect((await sim(p, 30, ['forward'])).climbing).toBe(true);
  const a = await sim(p, 30, ['forward']);
  const b = await sim(p, 30, ['forward']);
  expect(b.feet - a.feet).toBeCloseTo(1.5, 1);
  // No key: you hold still, with no gravity.
  expect(await sim(p, 120)).toMatchObject({ feet: b.feet, climbing: true });
  // Back climbs down at 3 m/s; the side keys do nothing.
  expect((await sim(p, 20, ['back'])).feet).toBeCloseTo(b.feet - 1, 1);
  const side = await sim(p, 30, ['left']);
  expect(side).toMatchObject({ feet: +(b.feet - 1).toFixed(2), climbing: true });
  expect((await sim(p, 30, ['right'])).pos).toEqual(side.pos);
  // Over the top facing it: you step off onto the counter.
  await sim(p, 150, ['forward']);
  const top = await sim(p, 60);
  expect(top).toMatchObject({ feet: 6, grounded: true, climbing: false });
  expect(top.pos[0]).toBeGreaterThan(72);
  // Jump off partway looking away: you drop to the floor.
  await place(p, 0, [34, 12], 0, E);
  await sim(p, 5);
  await sim(p, 60, ['forward']);
  await look(W, 0);
  await sim(p, 1, [], ['jump']);
  const drop = await sim(p, 90);
  expect(drop).toMatchObject({ feet: 0, grounded: true, climbing: false });
  expect(drop.pos[0]).toBeLessThan(70);
  // Walking past it, strafing past it, or backing into it doesn't grab it.
  await place(p, 0, [35, 14], 0, N);
  await sim(p, 5);
  expect(await everClimb(80, ['forward'])).toBe(false);
  await place(p, 0, [35, 14], 0, E);
  await sim(p, 5);
  expect(await everClimb(80, ['left'])).toBe(false);
  await place(p, 0, [34, 12], 0, W);
  await sim(p, 5);
  expect(await everClimb(40, ['back'])).toBe(false);
  // Level 3's tall ladder: hold forward and it takes you all the way up to the boss platform's level.
  await place(p, 2, [6, 9], 0, N);
  await sim(p, 5);
  let atTop = await sim(p, 460, ['forward']);
  expect(atTop.maxFeet).toBeGreaterThanOrEqual(18);
  for (let i = 0; i < 6 && !atTop.grounded; i++) atTop = await sim(p, 10);
  expect(atTop).toMatchObject({ feet: 18, grounded: true, climbing: false });
});
