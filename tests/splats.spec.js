// Splats and effects: where shots leave splats, the kill splats each gun
// makes, fading, the caps on shots, splats and particles (for Chromebooks),
// and draw calls staying low. The draw-call count uses real frames, so this
// file gets one retry.
import { test, expect, play, cell } from './helpers.js';

test.describe.configure({ retries: 1 });

async function setUp(p) {
  await p.evaluate(() => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'shotgun', 'whisk', 'baguette'], loadout: 'whisk' })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await p.evaluate((c) => {
    const g = window.game;
    g.enemies.clear();
    g.player.reset(c, Math.PI / 2);
    g.player.state.pitch = 0;
  }, cell(14, 19));
}

const fire = (p, gunId, dir) =>
  p.evaluate(
    ([gunId, dir]) => {
      const g = window.game;
      const a = g.player.aim();
      const st = g.guns.carried.find((c) => c.id === gunId)?.stats || { ...g.guns.carried[0].stats };
      g.shots.spawn(a.origin, dir || a.dir, st, g.guns.muzzleWorld());
    },
    [gunId, dir],
  );
const settle = (p) =>
  p.evaluate(() => {
    const g = window.game;
    for (let i = 0; i < 120; i++) g.shots.tick(1 / 60, (o, d) => g.enemies.raycastEnemies(o, d));
  });

test('splats on floors and walls; cream sticks to an enemy and goes when it dies', async ({ game: p }) => {
  await setUp(p);
  await p.evaluate(() => window.game.guns.equip('whisk'));
  await fire(p, 'pistol', [1, 0, 0]);
  await fire(p, 'pistol', [0.6, -0.8, 0]);
  await fire(p, 'whisk', [1, 0.05, 0.05]);
  await fire(p, 'whisk', [0.5, -0.86, 0.1]);
  await settle(p);
  const splats = await p.evaluate(() => window.game.splats.live.map((s) => ({ look: s.look, y: s.mesh.position.y, wall: Math.abs(s.mesh.rotation.z - Math.PI / 2) < 0.01 })));
  const floor = splats.filter((s) => s.y < 0.05 && !s.wall).map((s) => s.look).sort();
  const wall = splats.filter((s) => s.wall).map((s) => s.look).sort();
  expect(floor).toEqual(['splat_cream', 'splat_dough']);
  expect(wall).toEqual(['splat_cream', 'splat_dough']);
  // Whisk cream on an enemy follows it, and goes when it dies.
  await p.evaluate(() => {
    const g = window.game;
    const pl = g.player.state.position;
    const e = g.enemies.spawn('moldyDough', [pl[0] + 6, 0, pl[2]], { id: 'w' });
    e.cfg = { ...e.cfg, speed: 0, damage: 0 };
    e.health = 1000;
  });
  const dir = await p.evaluate(() => {
    const g = window.game;
    const a = g.player.aim();
    const d = g.enemies.list[0].pos.map((v, i) => v - a.origin[i]);
    const l = Math.hypot(...d);
    return d.map((v) => v / l);
  });
  await fire(p, 'whisk', dir);
  await settle(p);
  const followed = await p.evaluate(() => {
    const g = window.game;
    const s = g.splats.live.find((x) => x.look === 'splat_dollop');
    const z0 = s.mesh.position.z;
    g.enemies.list[0].pos[2] += 2;
    g.splats.tick(0.01);
    return s.mesh.position.z - z0;
  });
  expect(followed).toBeCloseTo(2, 2);
  await p.evaluate(() => {
    const g = window.game;
    g.enemies.damage(g.enemies.list[0], 9999);
    g.splats.tick(0.01);
  });
  expect(await p.evaluate(() => window.game.splats.live.some((x) => x.look === 'splat_dollop'))).toBe(false);
});

test('each gun leaves its own kill splat; splats fade', async ({ game: p }) => {
  await setUp(p);
  const want = {
    pistol: { splat_bigDough: 1 },
    whisk: { splat_bigCream: 1 },
    baguette: { splat_flour: 1, splat_crumb: 4 },
  };
  for (const gun of ['pistol', 'shotgun', 'whisk', 'baguette']) {
    const r = await p.evaluate((gun) => {
      const g = window.game;
      g.splats.clear();
      g.particles.clear();
      const pl = g.player.state.position;
      const e = g.enemies.spawn('moldyDough', [pl[0] + 5, 0, pl[2]]);
      e.health = 1;
      if (gun === 'baguette') g.explode([e.pos[0] - 0.5, 0.5, e.pos[2]], { ...g.guns.carried[1].stats, id: 'baguette', splashRadius: 4, splashMin: 0.25, damage: 90, selfDamageScale: 0 });
      else {
        const a = g.player.aim();
        const d = e.pos.map((v, i) => v - a.origin[i]);
        const l = Math.hypot(...d);
        const stats = {
          pistol: { id: 'pistol', damage: 20, projectileSpeed: 90, range: 100 },
          shotgun: { id: 'shotgun', damage: 12, projectileSpeed: 60, range: 40, falloffEnd: 0 },
          whisk: { id: 'whisk', damage: 12, projectileSpeed: 70, range: 100 },
        }[gun];
        g.shots.spawn(a.origin, d.map((v) => v / l), stats, a.origin);
        for (let i = 0; i < 60; i++) g.shots.tick(1 / 60, (o, dd) => g.enemies.raycastEnemies(o, dd));
      }
      const count = {};
      for (const s of g.splats.live) count[s.look] = (count[s.look] || 0) + 1;
      return { killed: !g.enemies.list.includes(e), count, particles: g.particles.live.length };
    }, gun);
    expect(r.killed, gun).toBe(true);
    if (want[gun]) expect(r.count, gun).toEqual(want[gun]);
    else {
      // Shotgun: 10 sprinkles of random colors, and some particles.
      const looks = Object.keys(r.count);
      expect(looks.every((k) => k.startsWith('splat_sprinkle'))).toBe(true);
      expect(Object.values(r.count).reduce((a, b) => a + b, 0)).toBe(10);
      expect(r.particles).toBeGreaterThan(0);
    }
  }
  const after = await p.evaluate(() => {
    const g = window.game;
    g.splats.tick(9.1);
    return g.splats.live.length;
  });
  expect(after).toBe(0);
});

test('caps: shots, splats and particles never go over their limits', async ({ game: p }) => {
  await setUp(p);
  const caps = await p.evaluate(() => {
    const g = window.game;
    let maxShots = 0;
    let maxSplats = 0;
    let maxParts = 0;
    const st = { id: 'whisk', damage: 12, projectileSpeed: 70, range: 100 };
    for (let i = 0; i < 300; i++) {
      const a = g.player.aim();
      const th = Math.random() - 0.5;
      g.shots.spawn(a.origin, [Math.cos(th), -0.2, Math.sin(th)], st, a.origin);
      if (i % 3 === 0) g.particles.burst('bit_crumb', [20, 1, -26], 5);
      g.shots.tick(1 / 60, (o, d) => g.enemies.raycastEnemies(o, d));
      g.particles.tick(1 / 60);
      maxShots = Math.max(maxShots, g.shots.live.length);
      maxSplats = Math.max(maxSplats, g.splats.live.length);
      maxParts = Math.max(maxParts, g.particles.live.length);
    }
    return { maxShots, maxSplats, maxParts };
  });
  expect(caps.maxShots).toBeLessThanOrEqual(60);
  expect(caps.maxSplats).toBe(60);
  expect(caps.maxParts).toBe(80);
});

test('draw calls stay low with lots of splats and shots on screen', async ({ game: p }) => {
  await setUp(p);
  await p.evaluate(() => {
    const gl = window.game.engine._gl;
    window.__dc = 0;
    window.__frames = [];
    for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = gl[fn].bind(gl);
      gl[fn] = (...a) => {
        window.__dc++;
        return o(...a);
      };
    }
    window.game.scene.onAfterRenderObservable.add(() => {
      window.__frames.push(window.__dc);
      window.__dc = 0;
    });
  });
  const drawCalls = async () => {
    await p.evaluate(() => {
      window.__frames = [];
    });
    await p.waitForFunction(() => window.__frames.length > 5);
    return p.evaluate(() => Math.max(...window.__frames.slice(1)));
  };
  const before = await drawCalls();
  await p.evaluate(() => {
    const g = window.game;
    g.player.state.pitch = 0.5;
    const pl = g.player.state.position;
    for (let i = 0; i < 50; i++) g.splats.onFloor(i % 2 ? 'splat_cream' : 'splat_dough', [pl[0] + 2 + (i % 10) * 0.6, 0, pl[2] - 2 + Math.floor(i / 10) * 0.8]);
    const st = { id: 'whisk', damage: 12, projectileSpeed: 0.001, range: 100 };
    for (let i = 0; i < 20; i++) g.shots.spawn([pl[0] + 3, 1 + i * 0.05, pl[2] - 1 + i * 0.1], [1, 0, 0], st, [pl[0] + 3, 1 + i * 0.05, pl[2] - 1 + i * 0.1]);
  });
  const busy = await drawCalls();
  // Splats and shots are instanced: a few draw calls for any number of them.
  expect(busy - before).toBeLessThanOrEqual(12);
});
