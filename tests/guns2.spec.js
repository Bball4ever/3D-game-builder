// Step 20 part 1: the Toaster Zapper, Chili Pepper Popper and Croissant
// Boomerang. Stepped by hand in open test arenas, so the numbers are exact.
// Shots aim at the enemy's exact center, so direct hits get the ×1.25 center
// bonus; zap jumps, burns and croissants never do.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom, play } from './helpers.js';
import { CONFIG } from '../src/config.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
// A wall down the middle (column 11), a box and a counter on the east side.
const ARENA2 = fs.readFileSync(new URL('./maps/arena2.txt', import.meta.url), 'utf8');
const Z = CONFIG.guns.zapper;
const C = CONFIG.guns.chili;
const K = CONFIG.guns.croissant;
const CENTER = CONFIG.centerHits.centerDamage;
const r2 = (v) => Math.round(v * 100) / 100;

async function arena(p, text = ARENA, name = 'Enemy Arena') {
  await setCustomLevels(p, [{ id: 'arena', text }]);
  await openCustom(p, name);
  await freezeSim(p);
}

const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const setup = (gun, col, row, yaw = Math.PI / 2) => {
    g.run.screen = null; g.enemies.clear(); g.burns.clear(); g.croissants.clear(); g.shots.clear();
    g.run.health = 1000; g.run.maxHealth = 1000; g.run.armor = 0;
    g.guns.equip(gun); g.guns.select(1);
    g.player.reset(cc(col, row), yaw); step(20);
  };
  // A target dummy: stands still, does no harm, lots of health.
  const dummy = (col, row, type = 'moldyDough') => {
    const e = g.enemies.spawn(type, cc(col, row), { awake: true });
    e.cfg = { ...e.cfg, speed: 0, damage: 0, attackRange: 0 }; e.health = 1000; return e;
  };
  const lost = (e) => 1000 - e.health;
  const shootAt = (e) => {
    const a = g.player.aim().origin; const d = e.pos.map((v, i) => v - a[i]); const L = Math.hypot(...d);
    g.shots.spawn(a, d.map((v) => v / L), g.guns.carried[1].stats, a);
  };
  const r2 = (v) => Math.round(v * 100) / 100;
`;

test('Toaster Zapper: the zap jumps to 2 more enemies close by, never through a wall, never twice', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    // Four in a row, 4 m apart: the first three are hit, the fourth isn't.
    setup('zapper', 3, 8);
    const a = dummy(8, 8), b = dummy(10, 8), c = dummy(12, 8), d = dummy(14, 8);
    shootAt(a);
    for (let i = 0; i < 60 && !lost(c); i++) step();
    out.lines = g.zapLines.live.length; // the crackle lines show right after the zap...
    step(30);
    out.row = [a, b, c, d].map((e) => r2(lost(e)));
    out.linesLater = g.zapLines.live.length;
    // Two enemies only: the second jump has no one new to go to.
    setup('zapper', 3, 8);
    const e1 = dummy(8, 8), e2 = dummy(10, 8);
    shootAt(e1); step(30);
    out.two = [r2(lost(e1)), r2(lost(e2))];
    // Out of range: 8 m away.
    setup('zapper', 3, 8);
    const f1 = dummy(8, 8), f2 = dummy(12, 8);
    shootAt(f1); step(30);
    out.far = [r2(lost(f1)), r2(lost(f2))];
    return out;
  })()`);
  const hit = Z.damage * CENTER;
  expect(r).toEqual({
    row: [hit, Z.damage * Z.jumpShare, +(Z.damage * Z.jumpShare ** 2).toFixed(2), 0],
    lines: 2,
    linesLater: 0,
    two: [hit, Z.damage * Z.jumpShare],
    far: [hit, 0],
  });

  // A wall between: the jump goes to the one on this side instead.
  await arena(p, ARENA2);
  const w = await p.evaluate(`(() => { ${H}
    setup('zapper', 3, 8);
    const a = dummy(9, 8), behind = dummy(12, 8), side = dummy(9, 10);
    shootAt(a); step(30);
    return [r2(lost(a)), r2(lost(behind)), r2(lost(side))];
  })()`);
  expect(w).toEqual([Z.damage * CENTER, 0, Z.damage * Z.jumpShare]);
});

test('Chili Pepper Popper: a hit, then a burn in ticks that resets and never stacks; spreads to at most 3 and only once deep; a miss lights nothing', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    // One hit and a full burn, tick by tick.
    setup('chili', 3, 8);
    const e = dummy(8, 8);
    shootAt(e);
    let before = 1000; const drops = [];
    for (let i = 0; i < 300; i++) { step(); if (e.health < before) { drops.push(r2(before - e.health)); before = e.health; } }
    out.drops = drops;
    out.total = r2(lost(e));
    out.burningAfter = g.burns.isBurning(e);
    // A second hit 1.5 s in: back to the full time, the same rate.
    setup('chili', 3, 8);
    const f = dummy(8, 8);
    shootAt(f); step(90);
    const h1 = f.health; shootAt(f); step(15);
    out.leftAfterSecond = r2(g.burns.left(f));
    const h2 = f.health; step(60);
    out.perSecondAfter = r2(h2 - f.health);
    // Spreading: of 4 neighbors within 3.5 m, 3 catch it (every 0.5 s, at most 3); one 4 m away,
    // next to a neighbor, never does (spread burns can't spread again).
    setup('chili', 3, 8);
    const s = dummy(8, 8), n1 = dummy(8, 7), n2 = dummy(8, 9), n3 = dummy(9, 8), n4 = dummy(9, 7), far = dummy(8, 6);
    shootAt(s); step(300);
    out.spread = [n1, n2, n3, n4].map((x) => r2(lost(x))).sort((a, b) => a - b);
    out.far = r2(lost(far));
    // A miss: no burn anywhere.
    setup('chili', 3, 8);
    const m = dummy(8, 12);
    const a = g.player.aim().origin; g.shots.spawn(a, [1, 0, 0], g.guns.carried[1].stats, a); step(120);
    out.miss = [r2(lost(m)), g.burns.size];
    // Respawn clears burns.
    setup('chili', 3, 8);
    const q = dummy(8, 8); shootAt(q); step(20);
    const was = g.burns.size; g.respawn();
    out.respawn = [was, g.burns.size];
    return out;
  })()`);
  const tick = C.burnDps / C.burnTicks;
  // The second pepper lands about 15 steps after it's fired: the burn is back to nearly the full
  // 3 s (not the 1.5 s left of the first one, and not 4.5 s stacked).
  expect(r.leftAfterSecond).toBeGreaterThan(C.burnTime - 0.3);
  expect(r.leftAfterSecond).toBeLessThanOrEqual(C.burnTime);
  delete r.leftAfterSecond;
  expect(r).toEqual({
    drops: [C.damage * CENTER, ...Array(C.burnTime * C.burnTicks).fill(tick)],
    total: C.damage * CENTER + C.burnDps * C.burnTime,
    burningAfter: false,
    perSecondAfter: C.burnDps,
    spread: [0, ...Array(C.spreadMax).fill(C.burnDps * C.spreadTime)],
    far: 0,
    miss: [0, 0],
    respawn: [1, 0],
  });
});

test('Chili Pepper Popper: the boss burns at half rate', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate((rate) => {
    const g = window.game;
    g.run.screen = null; g.startLevel(2); g.input.enabled = true; g.enemies.clear(); g.run.health = 1000; g.run.maxHealth = 1000;
    const B = g.boss.boss; B.state = 'fight';
    const h = B.health;
    g.burns.ignite(B, rate, true);
    for (let i = 0; i < 240; i++) { g.run.health = 1000; g.update(1 / 60); }
    return Math.round((h - B.health) * 100) / 100;
  }, C.burnDps);
  expect(r).toBe(C.burnDps * C.bossBurnScale * C.burnTime);
});

test('Croissant Boomerang: hits going out and coming back, comes back to your hand, turns at walls, and is never lost', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    const throwAt = (target) => {
      const a = g.player.aim().origin; const d = target.map((v, i) => v - a[i]); g.player.state.yaw = Math.atan2(d[0], d[2]);
      g.player.state.pitch = -Math.atan2(d[1], Math.hypot(d[0], d[2])); g.__press.add('shoot'); step();
    };
    // An enemy 10 m away: hit going out and again coming back.
    setup('croissant', 3, 8);
    const e = dummy(8, 8);
    const gun = g.guns.carried[1];
    out.ready = [gun.mag, gun.stats.mag];
    throwAt(e.pos);
    out.inAir = [g.croissants.live.length, gun.mag];
    // Can't throw again or reload while it's out.
    g.__press.add('shoot'); step(); g.__press.add('reload'); step();
    out.whileOut = [g.croissants.live.length, gun.mag, gun.reloadLeft];
    let steps = 0; while (g.croissants.live.length && steps < 400) { step(); steps++; }
    out.flight = r2(steps / 60);
    out.damage = r2(lost(e));
    out.caught = [gun.mag, gun.catching.length];
    step(${Math.ceil(K.reloadTime * 60) + 5}); // the catch time, and a little more
    out.readyAgain = gun.mag;
    // A miss into the open: it comes back with nothing hit.
    setup('croissant', 3, 8);
    const m = dummy(8, 12);
    throwAt([30, 1.5, -17]);
    steps = 0; while (g.croissants.live.length && steps < 400) { step(); steps++; }
    step(${Math.ceil(K.reloadTime * 60) + 5});
    out.miss = [r2(lost(m)), gun.mag];
    return out;
  })()`);
  expect(r).toMatchObject({
    ready: [1, 1],
    inAir: [1, 0],
    whileOut: [1, 0, 0],
    damage: K.damage * 2,
    caught: [0, 1],
    readyAgain: 1,
    miss: [0, 1],
  });
  // Out and back at 26 m/s (thrown down at the dough's middle it reaches the floor at about 16 m and comes back from there).
  expect(r.flight).toBeGreaterThan(1);
  expect(r.flight).toBeLessThan(1.5);

  // A wall turns it back early; walking away round a wall, it still comes back.
  await arena(p, ARENA2);
  const w = await p.evaluate(`(() => { ${H}
    const out = {};
    setup('croissant', 5, 8);
    const gun = g.guns.carried[1];
    g.player.state.pitch = 0; g.__press.add('shoot'); step();
    let maxX = 0, steps = 0;
    while (g.croissants.live.length && steps < 400) { step(); steps++; maxX = Math.max(maxX, g.croissants.live[0]?.pos[0] ?? 0); }
    out.turnedAt = maxX < 22;
    out.back = steps < 400;
    step(${Math.ceil(K.reloadTime * 60) + 5});
    out.mag = gun.mag;
    // Throw, then jump to the far side of the wall: it can't reach you, but it's never lost.
    setup('croissant', 5, 8);
    g.player.state.pitch = 0; g.__press.add('shoot'); step(10);
    g.player.reset(cc(16, 13), 0);
    steps = 0; while (g.croissants.live.length && steps < 400) { step(); steps++; }
    out.stuckSeconds = r2(steps / 60);
    step(${Math.ceil(K.reloadTime * 60) + 5});
    out.magAfterStuck = gun.mag;
    return out;
  })()`);
  expect(w.turnedAt).toBe(true);
  expect(w.back).toBe(true);
  expect(w.mag).toBe(1);
  expect(w.stuckSeconds).toBeLessThanOrEqual(K.maxFlight);
  expect(w.magAfterStuck).toBe(1);
});

test('Croissant Boomerang upgrades: a second croissant at Ammo 1, never more; then more range', async ({ game: p }) => {
  await p.evaluate(() => {
    localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'croissant'], loadout: 'croissant', gunUpgrades: { croissant: { damage: 0, fireRate: 0, ammo: 1, reload: 0, accuracy: 0 } } }));
  });
  await p.reload();
  await arena(p);
  const one = await p.evaluate(() => { const g = window.game; g.guns.equip('croissant'); const s = g.guns.carried[1].stats; return [s.mag, s.outRange]; });
  await p.evaluate(() => {
    localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'croissant'], loadout: 'croissant', gunUpgrades: { croissant: { damage: 0, fireRate: 3, ammo: 3, reload: 0, accuracy: 0 } } }));
  });
  await p.reload();
  await arena(p);
  const three = await p.evaluate(() => { const g = window.game; g.guns.equip('croissant'); const s = g.guns.carried[1].stats; return [s.mag, s.outRange, Math.round(s.flySpeed * 100) / 100, s.fireInterval]; });
  expect(one).toEqual([2, K.outRange]);
  expect(three).toEqual([K.maxCount, K.outRange + 2 * K.rangeStep, Math.round(K.flySpeed * (1 + 3 * K.speedStep) * 100) / 100, K.fireInterval]);
});
