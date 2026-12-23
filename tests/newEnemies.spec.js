// Step 19 part 1: the Pretzel Roller, Waffle Guard, Sourdough Starter and
// Popcorn Kernel. Each one's warning always comes before its attack. Stepped
// by hand in an open test arena, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom, aimAt } from './helpers.js';
import { CONFIG } from '../src/config.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const PR = CONFIG.pretzelRoller;
const WG = CONFIG.waffleGuard;
const SD = CONFIG.sourdoughStarter;
const PK = CONFIG.popcornKernel;

async function arena(p) {
  await setCustomLevels(p, [{ id: 'arena', text: ARENA }]);
  await openCustom(p, 'Enemy Arena');
  await freezeSim(p);
}

// Shared helpers, put into each page's evaluate.
const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const P = () => g.player.state.position;
  const setup = (col, row, yaw = 0) => { g.run.screen = null; g.enemies.clear(); g.crumbs.clear(); g.run.health = 100; g.run.armor = 0; g.player.reset(cc(col, row), yaw); for (let i = 0; i < 10; i++) g.update(1 / 60); };
  const at = (t, col, row, extra = {}) => g.enemies.spawn(t, cc(col, row), { awake: true, ...extra });
  const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
`;

test('Pretzel Roller: coils with a lane stripe, then rolls, hits and sits dizzy; a wall stops it', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(4, 8, Math.PI / 2);
    const e = at('pretzelRoller', 9, 8); // 10 m away, straight along the row
    let coilAt = null, rollAt = null, hitAt = null, laneOn = false, glow = 0;
    for (let i = 0; i < 400 && hitAt === null; i++) {
      step();
      const t = i / 60;
      if (e.mode === 'coil' && coilAt === null) coilAt = t;
      if (e.mode === 'coil') { laneOn ||= e.lane.isEnabled(); glow = Math.max(glow, e.ownMat.emissiveColor.r); }
      if (e.mode === 'roll' && rollAt === null) rollAt = t;
      if (g.run.health < 100) hitAt = t;
    }
    const dmg = 100 - g.run.health;
    const afterHit = e.mode;
    // A wall stops it: step out of its lane once it starts to coil.
    setup(1, 8, Math.PI / 2);
    const w = at('pretzelRoller', 6, 8);
    let n = 0; while (w.mode !== 'coil' && n++ < 400) step();
    g.player.reset(cc(4, 3), 0);
    n = 0; while (w.mode !== 'dizzy' && n++ < 400) step();
    return { coilAt, rollAt, hitAt, laneOn, glow: +glow.toFixed(2), dmg, afterHit, wallStopped: w.rolled < ${PR.rollDistance}, wallX: +w.pos[0].toFixed(2), laneAfter: w.lane.isEnabled(), health: g.run.health };
  })()`);
  expect(r.coilAt).not.toBeNull();
  expect(r.laneOn).toBe(true);
  expect(r.glow).toBeGreaterThan(0.5);
  expect(r.rollAt - r.coilAt).toBeCloseTo(PR.coilTime, 1); // the warning comes first, every time
  expect(r.hitAt).toBeGreaterThan(r.rollAt);
  expect(r.dmg).toBe(PR.damage);
  expect(r.afterHit).toBe('dizzy');
  // Rolled from column 6 toward column 1, it stops at the room's west wall (x = 2) before its 12 m are up.
  expect(r.wallStopped).toBe(true);
  expect(r.wallX).toBeLessThan(3);
  expect(r.wallX).toBeGreaterThan(2);
  expect(r.laneAfter).toBe(false);
  expect(r.health).toBe(100); // you'd stepped out of its lane
});

test('Waffle Guard: front shots blocked, side and back shots and blasts not; lifts its shield before it swings', async ({ game: p }) => {
  await arena(p);
  // Shoot it with the pistol from in front, then from behind.
  const shot = async (faceAway) => {
    await p.evaluate(`(() => { ${H}
      setup(10, 10, 0);
      const e = g.enemies.spawn('waffleGuard', cc(10, 6), { awake: false });
      e.yaw = ${faceAway} ? 0 : Math.PI; // facing you (south, toward the player) or away
      e.cfg = { ...e.cfg, speed: 0 };
    })()`);
    await aimAt(p);
    return p.evaluate(`(() => { ${H}
      const e = g.enemies.list[0];
      e.yaw = ${faceAway} ? 0 : Math.PI;
      const before = e.health;
      g.__press.add('shoot');
      for (let i = 0; i < 30 && e.health === before; i++) { e.yaw = ${faceAway} ? 0 : Math.PI; g.update(1 / 60); }
      return +(before - e.health).toFixed(2);
    })()`);
  };
  const front = await shot(false);
  const back = await shot(true);
  expect(back).toBeGreaterThan(0);
  expect(front / back).toBeCloseTo(WG.shieldShare, 2);

  const r = await p.evaluate(`(() => { ${H}
    setup(10, 10, 0);
    const e = at('waffleGuard', 10, 7);
    e.yaw = Math.PI; // it faces south, toward you
    // Shots going north hit its front; going south, its back.
    const blocks = { front: g.enemies.shieldBlocks(e, [0, 0, 1]), side: g.enemies.shieldBlocks(e, [1, 0, 0]), back: g.enemies.shieldBlocks(e, [0, 0, -1]) };
    // A blast ignores it.
    const h0 = e.health; g.enemies.damage(e, 30); const blast = h0 - e.health;
    let liftAt = null, hitAt = null, lift = 0, openWhileLifted = null;
    for (let i = 0; i < 600 && hitAt === null; i++) {
      step();
      if (e.windup > 0 && liftAt === null) { liftAt = i / 60; }
      if (e.windup > 0) { lift = Math.min(lift, e.shield.rotation.x); openWhileLifted ??= !g.enemies.shieldBlocks(e, [0, 0, 1]); }
      if (g.run.health < 100) hitAt = i / 60;
    }
    return { blocks, blast, liftAt, hitAt, lift: +lift.toFixed(2), openWhileLifted, dmg: 100 - g.run.health };
  })()`);
  expect(r.blocks).toEqual({ front: true, side: false, back: false });
  expect(r.blast).toBe(30);
  expect(r.hitAt - r.liftAt).toBeCloseTo(WG.attackWindup, 1);
  expect(r.lift).toBeLessThan(-1);
  expect(r.openWhileLifted).toBe(true);
  expect(r.dmg).toBe(WG.damage);
});

test('Sourdough Starter: rattles before each dough, 3 at once, 8 in all, doughs drop nothing, only while you are near', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const jar = at('sourdoughStarter', 8, 8);
    let firstRattle = null, firstDough = null, maxAlive = 0, killed = 0;
    for (let i = 0; i < 60 * 120; i++) {
      g.run.health = 100; // (the doughs bite: keep you alive)
      step();
      const t = i / 60;
      if (jar.lid.rotation.z !== 0 && firstRattle === null) firstRattle = t;
      const doughs = g.enemies.list.filter((e) => e.type === 'moldyDough');
      if (doughs.length && firstDough === null) firstDough = t;
      maxAlive = Math.max(maxAlive, doughs.length);
      // Every 20 s, kill one, so the jar keeps going.
      if (i % 1200 === 1199 && doughs.length) { g.enemies.damage(doughs[0], 999); killed++; }
    }
    for (let i = 0; i < 30; i++) step(); // let any coins land
    const coins = g.pickups.live.filter((x) => x.kind === 'coin').length;
    // Too far away: nothing.
    setup(19, 8, Math.PI / 2);
    const far = at('sourdoughStarter', 2, 13);
    for (let i = 0; i < 60 * 20; i++) step();
    return { firstRattle, firstDough, maxAlive, made: jar.made, killed, coins, farMade: far.made, moved: +Math.hypot(jar.pos[0] - cc(8, 8)[0], jar.pos[2] - cc(8, 8)[2]).toFixed(2) };
  })()`);
  expect(r.firstDough - r.firstRattle).toBeCloseTo(SD.rattleTime, 1);
  expect(r.firstDough).toBeCloseTo(SD.spawnInterval, 1);
  expect(r.maxAlive).toBe(SD.maxAlive);
  expect(r.made).toBe(SD.maxTotal);
  expect(r.killed).toBeGreaterThan(4);
  expect(r.made).toBeLessThanOrEqual(SD.maxTotal);
  expect(r.coins).toBe(0);
  expect(r.farMade).toBe(0);
  expect(r.moved).toBeLessThan(0.01);
});

test('Popcorn Kernel: puffs, then pops into hot kernels; shot first, it just bursts', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(4, 8, Math.PI / 2);
    const e = at('popcornKernel', 9, 8);
    let puffAt = null, popAt = null, hitAt = null, kernels = 0;
    for (let i = 0; i < 600 && hitAt === null; i++) {
      step();
      const t = i / 60;
      if (e.fuse !== null && puffAt === null) puffAt = t;
      if (e.dead && popAt === null) { popAt = t; kernels = g.crumbs.live.length; }
      if (g.run.health < 100) hitAt = t;
    }
    for (let i = 0; i < 90; i++) step();
    const dmg = 100 - g.run.health;
    // Shot halfway through its puff: it bursts, and nothing hits you.
    setup(4, 8, Math.PI / 2);
    const s = at('popcornKernel', 9, 8);
    let n = 0; while (s.fuse === null && n++ < 600) step();
    step(Math.round(${PK.puffTime} * 30));
    const oneShot = g.enemies.damage(s, 20);
    for (let i = 0; i < 120; i++) step();
    return { puffAt, popAt, hitAt, kernels, dmg, oneShot, after: 100 - g.run.health, live: g.crumbs.live.length };
  })()`);
  expect(r.popAt - r.puffAt).toBeCloseTo(PK.puffTime, 1);
  expect(r.hitAt).toBeGreaterThanOrEqual(r.popAt);
  expect(r.kernels).toBe(PK.kernels);
  expect(r.dmg % PK.kernelDamage).toBe(0);
  expect(r.dmg).toBeGreaterThan(0);
  expect(r.oneShot).toBe(true);
  expect(r.after).toBe(0);
  expect(r.live).toBe(0);
});
