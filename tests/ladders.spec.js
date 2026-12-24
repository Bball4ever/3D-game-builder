// Step 20-1: ladder controls. Grab only from the floor at the foot, step off
// the top the way you face, jump or dash off (pointing at it just drops you),
// slows slow climbing, guns work on a ladder, and enemies can still reach you
// low on one (melee, shockwaves), and see you peeking over an edge.
// Uses Level 1's east ladder (cell 35,12, leaning east on a 6 m counter) and
// Level 3's tall ladder (to the 18 m boss platform). Stepped by hand.
import { test, expect, play, freezeSim, cell } from './helpers.js';
import { CONFIG } from '../src/config.js';

const LV = CONFIG.level;
const H = `
  const g = window.game, s = g.player.state;
  const E = Math.PI / 2, W = -Math.PI / 2;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const run = (n, held = [], press = []) => { g.__held = new Set(held); for (const a of press) g.__press.add(a); for (let i = 0; i < n; i++) g.update(1 / 60); g.__held = new Set(); };
  const place = (lv, c, r, yaw, feet = 0) => { if (g.lvl.index !== lv) g.startLevel(lv); g.run.screen = null; g.enemies.clear(); g.run.health = 1e9; const p = cc(c, r); p[1] = feet; g.player.reset(p, yaw); run(5); };
  // Grab Level 1's east ladder and climb (or not) to about feet height h, then let go of the keys.
  const onLadder = (h = 0.6) => { place(0, 34, 12, E); let n = 0; while (!s.climbing && n++ < 120) run(1, ['forward']); while (g.player.feetY < h && n++ < 600) run(1, ['forward']); run(2); return Boolean(s.climbing); };
  const feet = () => +g.player.feetY.toFixed(2);
`;

test.beforeEach(async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
});

test('grabbing: only from the floor; falling past it while holding forward never grabs', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    const grabbed = onLadder(0.3);
    // Off the counter top: walk off its edge backward (west, over the ladder), then hold forward toward it while falling.
    place(0, 36, 12, E, 6);
    let ever = false, n = 0;
    run(1, ['back']);
    while (!(s.grounded && g.player.feetY < 0.1) && n++ < 240) { run(1, n < 25 ? ['back'] : ['forward']); ever = ever || Boolean(s.climbing); }
    return { grabbed, ever, landed: feet() };
  })()`);
  expect(r.grabbed).toBe(true);
  expect(r.ever).toBe(false);
  expect(r.landed).toBe(0);
});

test('the top: facing it you step off onto it, even 80° off; facing away you fall to the floor', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    const top = (yawOff) => {
      onLadder(0.3);
      s.yaw = E + yawOff;
      let n = 0;
      while (s.climbing && n++ < 300) run(1, ['forward']);
      run(90);
      return { feet: feet(), grounded: s.grounded, climbing: Boolean(s.climbing), x: +s.position[0].toFixed(2) };
    };
    return { straight: top(0), eighty: top((80 * Math.PI) / 180), away: top(Math.PI) };
  })()`);
  expect(r.straight).toMatchObject({ feet: 6, grounded: true, climbing: false });
  expect(r.straight.x).toBeGreaterThan(72);
  expect(r.eighty).toMatchObject({ feet: 6, grounded: true, climbing: false });
  expect(r.away).toMatchObject({ feet: 0, grounded: true, climbing: false });
});

test('jumping: pointing at the ladder drops you straight down; looking away jumps that way', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    onLadder(3);
    const x0 = s.position[0];
    run(1, [], ['jump']);
    const let1 = !s.climbing;
    run(90);
    const drop = { let1, feet: feet(), moved: +Math.abs(s.position[0] - x0).toFixed(2) };
    onLadder(3);
    const x1 = s.position[0];
    s.yaw = W;
    run(1, [], ['jump']);
    run(90);
    return { drop, away: { feet: feet(), dx: +(s.position[0] - x1).toFixed(2) } };
  })()`);
  expect(r.drop).toMatchObject({ let1: true, feet: 0 });
  expect(r.drop.moved).toBeLessThan(0.1);
  expect(r.away.feet).toBe(0);
  expect(r.away.dx).toBeLessThan(-2);
});

test('dashing: a cooling dash does nothing on a ladder, whichever way you point', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    onLadder(2);
    s.dashWait = 1; // cooling down
    const d0 = s.dashes;
    run(1, [], ['dash']);
    const pointing = { climbing: Boolean(s.climbing), dashed: s.dashes - d0 };
    s.yaw = W;
    run(1, [], ['dash']);
    return { pointing, away: { climbing: Boolean(s.climbing), dashed: s.dashes - d0 } };
  })()`);
  expect(r.pointing).toEqual({ climbing: true, dashed: 0 });
  expect(r.away).toEqual({ climbing: true, dashed: 0 });
});

test('slows slow climbing (the strongest one wins); back at the foot walks you off', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    onLadder(1);
    const a = g.player.feetY;
    s.slows = { frost: 0.5, other: 0.8 };
    run(60, ['forward']);
    const frosted = +(g.player.feetY - a).toFixed(2);
    s.slows = {};
    // Down to the foot, then keep holding back: you let go and walk off backward.
    let n = 0;
    while (g.player.feetY > 0.01 && n++ < 300) run(1, ['back']);
    const x0 = s.position[0];
    run(30, ['back']);
    return { frosted, off: !s.climbing, back: +(x0 - s.position[0]).toFixed(2) };
  })()`);
  expect(r.frosted).toBeCloseTo(LV.climbSpeed * 0.5, 1);
  expect(r.off).toBe(true);
  expect(r.back).toBeGreaterThan(1);
});

test('guns on a ladder: shooting, reloading, switching and the smack all work', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    g.guns.equip(['pistol', 'shotgun']);
    onLadder(2);
    g.guns.select(0);
    run(20);
    const m0 = g.guns.carried[0].mag;
    run(1, [], ['shoot']); run(5);
    const shot = m0 - g.guns.carried[0].mag;
    run(1, [], ['reload']); run(2);
    const reloading = g.guns.active.reload !== null;
    run(120);
    run(1, [], ['gun2']); run(30);
    const switched = g.guns.active.id;
    run(1, [], ['smack']); run(2);
    return { shot, reloading, switched, swinging: g.guns.swinging, still: Boolean(s.climbing) };
  })()`);
  expect(r).toEqual({ shot: 1, reloading: true, switched: 'shotgun', swinging: true, still: true });
});

test('enemies: one still climbs on its own; a Moldy Dough at the foot bites you 0.7 m up, not 3 m up', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    const bites = (h) => {
      onLadder(h);
      g.run.health = 100; g.run.maxHealth = 100; g.run.armor = 0;
      g.enemies.spawn('moldyDough', cc(34, 12), { awake: true });
      run(240);
      return 100 - g.run.health;
    };
    const low = bites(0.7);
    const high = bites(3);
    // An enemy climbs this ladder on its own (it paths up to you on the counter).
    place(0, 37, 12, W, 6);
    const e = g.enemies.spawn('moldyDough', cc(33, 12), { awake: true });
    let maxY = 0;
    for (let i = 0; i < 60 * 12; i++) { g.run.health = 1e9; run(1); maxY = Math.max(maxY, e.pos[1] - e.half[1]); }
    return { low, high, climbed: +maxY.toFixed(1) };
  })()`);
  expect(r.low).toBeGreaterThan(0);
  expect(r.high).toBe(0);
  expect(r.climbed).toBeGreaterThanOrEqual(5.9);
});

test('shockwaves: a Jelly Bouncer landing hits you 0.3 m up the ladder, not 1 m up', async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    const hit = (h) => {
      onLadder(h);
      g.run.health = 100; g.run.maxHealth = 100; g.run.armor = 0;
      g.enemies.spawn('jellyBouncer', cc(31, 12), { awake: true });
      let landed = 0;
      for (let i = 0; i < 60 * 8 && landed < 2; i++) { const e = g.enemies.list[0]; const was = Boolean(e?.hop); run(1); if (was && !g.enemies.list[0]?.hop) landed++; if (g.run.health < 100) break; }
      return 100 - g.run.health;
    };
    return { low: hit(0.3), high: hit(1) };
  })()`);
  expect(r.low).toBe(CONFIG.jellyBouncer.damage);
  expect(r.high).toBe(0);
});

test("peeking: on Level 3's tall ladder with your eyes over the platform edge, the boss sees you", async ({ game: p }) => {
  const r = await p.evaluate(`(() => { ${H}
    place(2, 6, 9, 0);
    let n = 0;
    while (!s.climbing && n++ < 600) run(1, ['forward']);
    // Feet 16.6 m: your middle (17.5) is under the 18 m edge, your eyes (18.2) over it.
    while (g.player.feetY < 16.6 && n++ < 600) run(1, ['forward']);
    run(2);
    const p0 = [...s.position];
    const onIt = Boolean(s.climbing);
    const seen = g.boss.canSee(p0);
    // The same spot, not on the ladder: only your middle counts, so it can't see you.
    const lad = s.climbing; s.climbing = null; run(1); s.position[0] = p0[0]; s.position[1] = p0[1]; s.position[2] = p0[2]; s.velocity.fill(0);
    const notOn = g.boss.canSee(s.position);
    s.climbing = lad;
    return { onIt, feet: +p0[1].toFixed(1), seen, notOn };
  })()`);
  expect(r.onIt).toBe(true);
  expect(r.seen).toBe(true);
  expect(r.notOn).toBe(false);
});
