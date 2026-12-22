// Kitchen hazards on Level 1: burners, ovens, the walk-in fridge, grease,
// the mixer and pressure cookers. Stepped by hand, so the numbers are exact.
import { test, expect, play, freezeSim, sim, cell } from './helpers.js';

const E = Math.PI / 2;
const N = 0;

async function setUp(p) {
  await play(p);
  await freezeSim(p);
}
const put = (p, c, feet, yaw = 0) =>
  p.evaluate(
    ([pos, yaw]) => {
      const g = window.game;
      if (g.lvl.index !== 0) g.startLevel(0);
      g.enemies.clear();
      g.player.reset(pos, yaw);
      g.run.health = 1000;
      g.run.armor = 0;
      g.hazards.reset();
    },
    [[cell(...c)[0], feet, cell(...c)[2]], yaw],
  );
const hp = (p) => p.evaluate(() => window.game.run.health);

test('burners flare on a timer and hurt you and enemies on them', async ({ game: p }) => {
  await setUp(p);
  await put(p, [12, 2], 6);
  const log = await p.evaluate(() => {
    const g = window.game;
    const out = [];
    let last = g.run.health;
    for (let i = 0; i < 480; i++) {
      g.update(1 / 60);
      if (g.run.health !== last) {
        out.push([+(i / 60).toFixed(2), +(last - g.run.health).toFixed(1)]);
        last = g.run.health;
      }
    }
    return out;
  });
  expect(log).toEqual([
    [0.98, 20],
    [5, 20],
  ]);
  const enemy = await p.evaluate(() => {
    const g = window.game;
    g.player.reset([60, 0, -20], 0);
    const b = g.lvl.built.burners[3];
    const e = g.enemies.spawn('moldyDough', [b.pos[0], b.pos[1], b.pos[2]], { id: 'z' });
    for (let i = 0; i < 300; i++) g.update(1 / 60);
    return e.health;
  });
  expect(enemy).toBe(30);
});

test('oven heat is strong at the door and fades with distance', async ({ game: p }) => {
  await setUp(p);
  const got = [];
  for (const r of [4, 5, 6, 7]) {
    await put(p, [12, r], 0);
    const h0 = await hp(p);
    await sim(p, 120);
    got.push(+(h0 - (await hp(p))).toFixed(1));
  }
  expect(got).toEqual([17.8, 9.6, 1.2, 0]);
});

test('the fridge chills you and enemies, and it wears off after you leave', async ({ game: p }) => {
  await setUp(p);
  await put(p, [10, 19], 0, N);
  await sim(p, 360);
  expect(await p.evaluate(() => [+window.game.hazards.cold.toFixed(2), +window.game.player.state.speedScale.toFixed(2)])).toEqual([1, 0.5]);
  await p.evaluate(([x, z]) => {
    const s = window.game.player.state;
    s.position[0] = x;
    s.position[2] = z;
  }, [cell(16, 19)[0], cell(16, 19)[2]]);
  await sim(p, 60);
  expect(await p.evaluate(() => +window.game.player.state.speedScale.toFixed(2))).toBe(0.75);
  await sim(p, 60);
  expect(await p.evaluate(() => +window.game.player.state.speedScale.toFixed(2))).toBe(1);
  const enemy = await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    g.player.reset([20.5, 0, -37], 0);
    const e = g.enemies.spawn('moldyDough', [21, 0, -39], { id: 'f', awake: true });
    for (let i = 0; i < 360; i++) g.update(1 / 60);
    return [+(e.cold ?? 0).toFixed(2), +(e.speedScale ?? 1).toFixed(2)];
  });
  expect(enemy).toEqual([1, 0.5]);
});

test('grease makes you slide', async ({ game: p }) => {
  await setUp(p);
  const slide = async (c) => {
    await put(p, c, 0, E);
    await sim(p, 5);
    await sim(p, 40, ['forward']);
    const a = await sim(p, 1);
    const b = await sim(p, 40);
    return b.pos[0] - a.pos[0];
  };
  expect(await slide([20, 22])).toBeCloseTo(2.8, 1);
  expect(await slide([18, 25])).toBeLessThan(0.3);
});

test('the mixer hits and knocks back you and enemies, but not over its blades', async ({ game: p }) => {
  await setUp(p);
  const m = await p.evaluate(() => window.game.lvl.built.mixers[0].pos);
  const at = (dz) =>
    p.evaluate(
      ([m, dz]) => {
        const g = window.game;
        g.enemies.clear();
        g.player.reset([m[0], 0, m[2] + dz], 0);
        g.run.health = 1000;
        g.hazards.reset();
      },
      [m, dz],
    );
  await at(-1.5);
  await sim(p, 3);
  const hit = await p.evaluate(() => {
    const g = window.game;
    const h0 = g.run.health;
    for (let i = 0; i < 180; i++) g.update(1 / 60);
    const s = g.player.state.position;
    const mx = g.lvl.built.mixers[0].pos;
    return { dmg: h0 - g.run.health, endDist: Math.hypot(s[0] - mx[0], s[2] - mx[2]) };
  });
  expect(hit.dmg).toBe(15);
  expect(hit.endDist).toBeGreaterThan(3);
  await at(-1.5);
  const air = await p.evaluate(() => {
    const g = window.game;
    const h0 = g.run.health;
    const s = g.player.state;
    for (let i = 0; i < 120; i++) {
      s.position[1] = 1.2 + 0.9;
      s.velocity[1] = 0;
      g.update(1 / 60);
    }
    return h0 - g.run.health;
  });
  expect(air).toBe(0);
  const enemy = await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    g.player.reset([20, 0, -20], 0);
    const mx = g.lvl.built.mixers[0];
    const e = g.enemies.spawn('moldyDough', [mx.pos[0] + 1.3, 0, mx.pos[2]], { id: 'mx' });
    for (let i = 0; i < 90; i++) g.update(1 / 60);
    return { health: e.health, dist: Math.hypot(e.pos[0] - mx.pos[0], e.pos[2] - mx.pos[2]) };
  });
  expect(enemy.health).toBe(55);
  expect(enemy.dist).toBeGreaterThan(1.8);
});

test('pressure cookers: shot, blast range, chain reactions, back after a reset', async ({ game: p }) => {
  await setUp(p);
  const c0 = await p.evaluate(() => window.game.lvl.built.cookers[0].center);
  const aimAtCooker = () =>
    p.evaluate((c) => {
      const g = window.game;
      const a = g.player.aim();
      const dx = c[0] - a.origin[0];
      const dy = c[1] - a.origin[1];
      const dz = c[2] - a.origin[2];
      g.player.state.yaw = Math.atan2(dx, dz);
      g.player.state.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
    }, c0);
  const putAt = (dz) =>
    p.evaluate(
      ([c, dz]) => {
        const g = window.game;
        g.enemies.clear();
        g.player.reset([c[0], 0, c[2] - dz], 0);
        g.run.health = 1000;
        g.run.armor = 0;
        g.hazards.reset();
      },
      [c0, dz],
    );
  // One pistol shot from 8 m: it goes off, and 8 m is outside its 5 m blast.
  await putAt(8);
  await sim(p, 3);
  await aimAtCooker();
  await sim(p, 1, ['shoot'], ['shoot']);
  await sim(p, 40);
  expect(
    await p.evaluate(() => {
      const g = window.game;
      return { alive: g.lvl.built.cookers.map((c) => c.alive), colliderGone: !g.lvl.built.colliders.includes(g.lvl.built.cookers[0].box), health: g.run.health };
    }),
  ).toEqual({ alive: [false, true], colliderGone: true, health: 1000 });
  // Reset brings it back. From 3 m the blast hurts you and an enemy beside it.
  await putAt(3);
  expect(await p.evaluate(() => window.game.lvl.built.cookers[0].alive)).toBe(true);
  await p.evaluate((c) => window.game.enemies.spawn('moldyDough', [c[0] + 2, 0, c[2]], { id: 'ck' }), c0);
  await aimAtCooker();
  await sim(p, 1, ['shoot'], ['shoot']);
  await sim(p, 20);
  const r = await p.evaluate(() => ({ you: 1000 - window.game.run.health, enemy: window.game.enemies.list[0]?.health ?? 0 }));
  expect(r.you).toBeCloseTo(36.6, 1);
  expect(r.enemy).toBeGreaterThan(20);
  expect(r.enemy).toBeLessThan(25);
  // A cooker 3 m from another one goes off about 0.15 s later.
  await p.evaluate(() => window.game.player.reset([40, 0, -40], 0));
  await p.evaluate(() => window.game.hazards.reset());
  const chain = await p.evaluate(() => {
    const g = window.game;
    const [a, b] = g.lvl.built.cookers;
    const dx = a.center[0] + 3 - b.center[0];
    const dz = a.center[2] - b.center[2];
    for (const v of [b.pos, b.center]) {
      v[0] += dx;
      v[2] += dz;
    }
    b.box.min[0] += dx;
    b.box.max[0] += dx;
    b.box.min[2] += dz;
    b.box.max[2] += dz;
    b.box.min[1] = a.box.min[1];
    b.box.max[1] = a.box.max[1];
    g.hazards.damageCooker(a, 100);
    const t = [];
    for (let i = 0; i < 30; i++) {
      g.update(1 / 60);
      t.push(b.alive);
    }
    return { a: a.alive, bSteps: t.indexOf(false) + 1 };
  });
  expect(chain).toEqual({ a: false, bSteps: 10 });
});
