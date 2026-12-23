// Dash aimed where you look (the Step 13 follow-up): up lifts you at most
// dash.lift, like a double jump in the air; down drives you down in the air
// but stays flat on the ground; one air dash per jump; jump + dash gets over
// a row of 2.8 m cereal boxes a plain jump can't. Plus the level checker's
// dash moves and the wall height. Stepped by hand, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom } from './helpers.js';
import { parseLevel } from '../src/levels/parseLevel.js';
import { createNav } from '../src/levels/navigation.js';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../src/config.js';

const DASH_MAP = fs.readFileSync(new URL('./maps/dash.txt', import.meta.url), 'utf8');
const OVER_MAP = fs.readFileSync(new URL('./maps/dashOver.txt', import.meta.url), 'utf8');
const LIFT = CONFIG.move.dash.lift;
const JUMP = CONFIG.move.jumpHeight;

test('dash where you look: up, down, flat on the ground, once per jump', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'dash', text: DASH_MAP }]);
  await openCustom(p, 'Dash Test');
  await freezeSim(p);
  const o = await p.evaluate(() => {
    const g = window.game, s = g.player.state, o = {};
    const C = (c, r) => [(c + 0.5) * 2, 0, -(r + 0.5) * 2];
    let top = 0;
    const run = (n, held = [], press = []) => { g.__held = new Set(held); for (const a of press) g.__press.add(a); for (let i = 0; i < n; i++) { g.update(1 / 60); top = Math.max(top, g.player.feetY); } };
    const at = (c, r, yaw, pitch = 0) => { g.player.reset(C(c, r), yaw); s.pitch = pitch; g.player.setDashCooldown(2); run(20); top = 0; };
    const flat = () => [s.position[0], s.position[2]];
    const moved = (a) => +Math.hypot(s.position[0] - a[0], s.position[2] - a[1]).toFixed(2);
    const toApex = () => { let n = 0; do { run(1); n++; } while (s.velocity[1] > 0 && n < 100); };
    const land = () => { let n = 0; while (!s.grounded && n < 300) { run(1); n++; } return n; };
    // 1. Straight up at the top of a jump: about dash.lift higher, hardly any sideways.
    at(4, 2, Math.PI / 2, -1.55); run(1, [], ['jump']); toApex();
    const apex = g.player.feetY; let a = flat();
    run(1, [], ['dash']); run(40);
    o.up = { apex: +apex.toFixed(2), rise: +(top - apex).toFixed(2), sideways: moved(a), dashes: s.dashes };
    land();
    // 2. 45° up from the ground: lifted dash.lift and pushed forward (5 m × cos 45°).
    at(4, 6, Math.PI / 2, -Math.PI / 4); a = flat();
    run(1, [], ['dash']); run(11);
    o.up45 = { top: +top.toFixed(2), forward: moved(a), x: +(s.position[0] - a[0]).toFixed(2) };
    land();
    // 3. On the ground looking down: flat, full distance, feet stay on the floor.
    at(4, 6, Math.PI / 2, 1.0); a = flat();
    run(1, [], ['dash']); run(11);
    o.downOnGround = { moved: moved(a), top: +top.toFixed(2), grounded: s.grounded };
    // 4. In the air looking down: you land much sooner than just falling.
    const fall = (dash) => {
      at(4, 2, Math.PI / 2, 1.4); run(1, [], ['jump']); toApex();
      if (dash) run(1, [], ['dash']);
      return land();
    };
    o.fallFrames = { plain: fall(false), dashDown: fall(true) };
    // 5. One air dash per jump, even with no cooldown left; landing gives it back.
    at(4, 2, Math.PI / 2, -1.55); g.player.setDashCooldown(0.05);
    run(1, [], ['jump']); run(3);
    const d0 = s.dashes; run(1, [], ['dash']); run(12);
    const d1 = s.dashes; run(1, [], ['dash']); run(12);
    o.air = { first: d1 - d0, second: s.dashes - d1 };
    land(); run(10); const d2 = s.dashes; run(1, [], ['dash']); o.air.afterLanding = s.dashes - d2;
    // 6. The highest a jump + dash gets you: the jump plus dash.lift.
    at(4, 2, Math.PI / 2, -1.55); run(1, [], ['jump']); toApex(); run(1, [], ['dash']); run(40);
    o.highest = +top.toFixed(2);
    return o;
  });
  expect(o.up.apex).toBeGreaterThan(JUMP - 0.15); // (stepped at 1/60 s, the top frame is a little under it)
  expect(o.up.rise).toBeGreaterThan(LIFT - 0.1);
  expect(o.up.rise).toBeLessThanOrEqual(LIFT + 0.05);
  expect(o.up.sideways).toBeLessThan(0.5); // (88.8° up still drifts a little while you fall back)
  expect(o.up45.top).toBeGreaterThan(LIFT - 0.1);
  expect(o.up45.top).toBeLessThanOrEqual(LIFT + 0.05);
  expect(o.up45.x).toBeGreaterThan(3.3); // 5 × cos 45° = 3.54
  expect(o.up45.x).toBeLessThan(3.8);
  expect(o.downOnGround).toEqual({ moved: 5, top: 0, grounded: true });
  expect(o.fallFrames.dashDown).toBeLessThan(o.fallFrames.plain * 0.6);
  expect(o.air).toEqual({ first: 1, second: 0, afterLanding: 1 });
  expect(o.highest).toBeLessThanOrEqual(JUMP + LIFT + 0.05);
  expect(o.highest).toBeGreaterThan(JUMP + LIFT - 0.15);
});

test('jump + dash up gets over 2.8 m cereal boxes; a plain jump does not', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'over', text: OVER_MAP }]);
  await openCustom(p, 'Dash Over');
  await freezeSim(p);
  const o = await p.evaluate(() => {
    const g = window.game, s = g.player.state;
    const C = (c, r) => [(c + 0.5) * 2, 0, -(r + 0.5) * 2];
    const run = (n, held = [], press = []) => { g.__held = new Set(held); for (const a of press) g.__press.add(a); for (let i = 0; i < n; i++) g.update(1 / 60); };
    // Run north (toward the boxes on row 3) from row 5, jump, then (maybe) dash 45° up at the top.
    const go = (dash) => {
      g.player.reset(C(3, 5), 0); s.pitch = 0; g.player.setDashCooldown(2); run(20);
      run(8, ['forward']); run(1, ['forward'], ['jump']);
      let n = 0; do { run(1, ['forward']); n++; } while (s.velocity[1] > 0 && n < 100);
      if (dash) { s.pitch = -Math.PI / 4; run(1, ['forward'], ['dash']); }
      run(90, ['forward']);
      return +(-s.position[2] / 2 - 0.5).toFixed(1); // the row you end up on
    };
    return { plain: go(false), dash: go(true) };
  });
  expect(o.plain).toBeGreaterThan(3); // stopped by the boxes (row 3), still on the start side
  expect(o.dash).toBeLessThan(2.6); // over them (row 2 side)
});

test('the level checker knows the dash: higher jumps, wider gaps, taller walls', async ({ game: p }) => {
  // Two 2-cell counter tops (6 m) on row 1 with a gap of `gap` floor cells
  // (0 m) between them, and a ladder up the first one.
  const gapMap = (gap) => {
    const w = 4 + gap + 4;
    const row = (s) => `#${s}#`;
    const inner = w - 2;
    const lines = ['#'.repeat(w), row('.'.repeat(inner)), row('L' + '.'.repeat(inner - 1)), row('P' + '.'.repeat(inner - 2) + 'R'), `#E${'#'.repeat(w - 2)}`];
    const top = `.${'3'.repeat(2)}${'.'.repeat(gap)}${'3'.repeat(2)}`;
    const heights = ['.', top, '.', '.', '.'];
    return `name: Gap\npar: 60, bonus 0\n\n${lines.join('\n')}\n\nheights:\n${heights.join('\n')}\n`;
  };
  const reach = (gap, opts) => {
    const level = parseLevel(gapMap(gap), 'gap', PARSE_OPTIONS);
    const nav = createNav(level, { ...NAV_OPTIONS, ...opts });
    const r = nav.reachable(level.start.col, level.start.row);
    const far = 3 + gap; // the far counter's first cell (row 1)
    return r.has(1 * level.width + far);
  };
  const noDash = { dashLift: 0, dashCells: 2 };
  // A plain jump crosses a 1-cell gap only; with the dash, a 2-cell gap too, but not 3.
  expect([reach(1, noDash), reach(2, noDash)]).toEqual([true, false]);
  expect([reach(1, {}), reach(2, {}), reach(3, {})]).toEqual([true, true, false]);
  expect(NAV_OPTIONS.dashLift).toBe(CONFIG.move.dash.lift);
  expect(NAV_OPTIONS.dashCells).toBe(CONFIG.move.dash.gapCells);

  // The walls are taller than a toaster launch from the highest floor plus a dash at the top of it.
  const walls = await p.evaluate(async () => {
    const g = window.game, out = [];
    for (const i of [0, 1, 2]) {
      g.startLevel?.(i);
      const lvl = g.lvl;
      const level = lvl.built.level;
      let maxFloor = 0;
      for (const grid of [level.heights, ...(level.layers ?? []).map((l) => l.heights)]) for (const r of grid) for (const h of r) maxFloor = Math.max(maxFloor, h);
      out.push({ wall: lvl.built.wallHeight, maxFloor });
    }
    return out;
  });
  const L = CONFIG.level;
  for (const w of walls) expect(w.wall).toBeCloseTo(Math.max(L.wallHeight, w.maxFloor + L.toasterHeight + CONFIG.move.dash.lift + L.wallMargin), 5);
});
