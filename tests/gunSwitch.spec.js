// Step 29 (audit C, FIX 6 and 7): one gun switch per wheel swipe, and each gun
// has its own wait between shots (plus a short switch time).
import { test, expect, play, freezeSim } from './helpers.js';
import { CONFIG } from '../src/config.js';

const GAP = CONFIG.guns.wheelSwipeGap;
const SWITCH = CONFIG.guns.switchTime;

test('30 tiny scrolls in half a second switch guns once; a new swipe after a pause switches again', async ({ game: p }) => {
  await play(p);
  // (No freezeSim: this needs the game's real wheel handling.)
  const r = await p.evaluate((GAP) => {
    const g = window.game;
    g.engine.stopRenderLoop();
    g.input._setEnabled(true);
    g.run.screen = null;
    g.guns.equip(['pistol', 'shotgun']);
    let last = g.guns.active.id;
    let switches = 0;
    const step = () => {
      g.update(1 / 60);
      if (g.guns.active.id !== last) { switches++; last = g.guns.active.id; }
    };
    const wheel = (dy) => window.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true }));
    // A touchpad swipe: 30 tiny scrolls, one every step for 30 steps (0.5 s).
    // (Input forced on before each scroll: a late mouse-lock event can't switch it off mid-test.)
    for (let i = 0; i < 30; i++) { g.input._setEnabled(true); wheel(2); step(); }
    const first = switches;
    for (let i = 0; i < Math.ceil(GAP * 60) + 6; i++) step(); // a pause a bit longer than the swipe gap
    for (let i = 0; i < 30; i++) { g.input._setEnabled(true); wheel(-2); step(); }
    return { first, total: switches };
  }, GAP);
  expect(r.first).toBe(1);
  expect(r.total).toBe(2);
});

// Step the guns by hand (no level input): `plan(t)` says whether Shoot is held
// and which slot should be in hand at time t. Returns the times each gun fired.
const run = (p, { guns, seconds, swapEvery = 0, holdFrom = 0 }) =>
  p.evaluate(
    ({ guns, seconds, swapEvery, holdFrom }) => {
      const g = window.game;
      g.guns.equip(guns);
      const shots = {};
      const dt = 1 / 60;
      let held = false;
      for (let i = 0; i < seconds * 60; i++) {
        const t = i * dt;
        if (swapEvery && i > 0 && i % swapEvery === 0) g.guns.cycle(1);
        const press = t >= holdFrom && !held;
        held = t >= holdFrom;
        const fired = g.guns.tick(dt, press || held, held);
        if (fired) (shots[g.guns.active.id] ??= []).push(i); // (step numbers: no rounding)
      }
      return shots;
    },
    { guns, seconds, swapEvery, holdFrom },
  );
const gaps = (steps = []) => steps.slice(1).map((s, i) => (s - steps[i]) / 60);

test('a Mortar shot doesn\'t lock the Pistol: after a switch it fires in about the switch time', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    g.guns.equip(['mortar', 'pistol']);
    const dt = 1 / 60;
    let t = 0;
    let fired = g.guns.tick(dt, true, true); // the Mortar fires
    const mortarFired = fired?.id ?? fired?.name ?? !!fired;
    g.guns.cycle(1); // to the Pistol
    let pistolAt = null;
    for (let i = 1; i < 180 && pistolAt === null; i++) {
      t = i * dt;
      if (g.guns.tick(dt, true, true)) pistolAt = t;
    }
    return { mortarFired: !!mortarFired, pistolAt, active: g.guns.active.id };
  });
  console.log('mortar lock', JSON.stringify(r));
  expect(r.mortarFired).toBe(true);
  expect(r.active).toBe('pistol');
  expect(r.pistolAt).toBeLessThanOrEqual(SWITCH + 3 / 60); // (the switch time, plus a step or two of rounding)
  expect(r.pistolAt).toBeLessThan(CONFIG.guns.mortar.fireInterval);
});

test('swapping back and forth never makes a gun fire faster than it does alone', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const M = CONFIG.guns.mortar.fireInterval;
  const P = CONFIG.guns.pistol.fireInterval;
  for (const swapEvery of [3, 10, 20, 31]) {
    const s = await run(p, { guns: ['mortar', 'pistol'], seconds: 8, swapEvery });
    console.log('swap', swapEvery, JSON.stringify(s));
    for (const gap of gaps(s.mortar)) expect(gap).toBeGreaterThanOrEqual(M - 1e-9);
    for (const gap of gaps(s.pistol)) expect(gap).toBeGreaterThanOrEqual(P - 1e-9);
    // And in all, never more shots than the Pistol alone would fire.
    const total = (s.mortar?.length ?? 0) + (s.pistol?.length ?? 0);
    expect(total).toBeLessThanOrEqual(Math.floor(8 / P) + 1);
  }
  // Two guns slower than the switch time: each keeps its own pace.
  const S = CONFIG.guns.sniper.fireInterval;
  for (const swapEvery of [15, 40, 70]) {
    const s = await run(p, { guns: ['mortar', 'sniper'], seconds: 10, swapEvery });
    console.log('slow pair', swapEvery, JSON.stringify(s));
    for (const gap of gaps(s.mortar)) expect(gap).toBeGreaterThanOrEqual(M - 1e-9);
    for (const gap of gaps(s.sniper)) expect(gap).toBeGreaterThanOrEqual(S - 1e-9);
  }
});
