// Guns in a fight: shotgun spread, running out of ammo, ammo pickups, the
// whisk, the baguette's splash, armor and upgrades, and shot travel time.
// The game is stepped by hand (sim), so timing doesn't depend on the machine.
import { test, expect, play, freezeSim, sim, cell } from './helpers.js';

const SHOP = { guns: ['pistol', 'shotgun', 'whisk', 'baguette'], gunUpgrades: {}, health: 0, speed: 0, armor: 0, loadout: 'shotgun' };

async function setUp(p, shop = {}) {
  await p.evaluate((s) => localStorage.setItem('doughm.shop.v1', s), JSON.stringify({ ...SHOP, ...shop }));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await freezeSim(p);
}

/** A still, harmless 1000-health dough `dist` m east of you in Level 1's start room, aimed at. */
const arena = (p, dist, at = cell(4, 23)) =>
  p.evaluate(
    ([pos, dist]) => {
      const g = window.game;
      g.enemies.clear();
      g.crumbs.clear();
      g.rockets.clear();
      g.shots.clear();
      g.player.reset(pos, Math.PI / 2);
      const e = g.enemies.spawn('moldyDough', [pos[0] + dist, 0, pos[2]], { id: 'target' });
      e.cfg = { ...e.cfg, speed: 0, damage: 0 };
      e.health = 1000;
      const a = g.player.aim();
      g.player.state.pitch = -Math.atan2(e.pos[1] - a.origin[1], dist);
    },
    [at, dist],
  );
const taken = (p, id = 'target') => p.evaluate((id) => 1000 - (window.game.enemies.list.find((e) => e.id === id)?.health ?? 1000), id);
const fire = async (p, after = 40) => {
  await sim(p, 1, ['shoot'], ['shoot']);
  await sim(p, after);
};
const select = (p, i) => p.evaluate((i) => window.game.guns.select(i), i).then(() => sim(p, 30));

test('shotgun: strong up close, weak far away', async ({ game: p }) => {
  await setUp(p);
  await select(p, 1);
  const avg = {};
  for (const d of [3, 16]) {
    let total = 0;
    for (let i = 0; i < 3; i++) {
      await arena(p, d);
      await fire(p, 60);
      total += await taken(p);
    }
    avg[d] = total / 3;
  }
  // (Pellets spread at random.)
  expect(avg[3]).toBeGreaterThan(50);
  expect(avg[16]).toBeLessThan(45);
  expect(avg[3]).toBeGreaterThan(avg[16] * 2);
});

test('an empty gun switches to the pistol; ammo pickups refill it', async ({ game: p }) => {
  await setUp(p);
  await select(p, 1);
  await p.evaluate(() => {
    window.game.guns.carried[1].mag = 1;
    window.game.guns.carried[1].reserve = 0;
  });
  await arena(p, 5);
  await fire(p, 80);
  expect(await p.evaluate(() => [window.game.guns.carried[1].reserve, window.game.guns.active.id])).toEqual([0, 'pistol']);
  // Pickups: +8 shells, and a full gun leaves the pickup where it is.
  const pk = await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    g.guns.carried[1].reserve = 5;
    return g.pickups.live.filter((x) => x.kind === 'ammo').map((x) => x.pos);
  });
  expect(pk.length).toBe(2);
  await p.evaluate((pos) => window.game.player.reset([pos[0], 0, pos[2]], 0), pk[0]);
  await sim(p, 30);
  expect(await p.evaluate(() => [window.game.guns.carried[1].reserve, window.game.pickups.live.filter((x) => x.kind === 'ammo').length])).toEqual([13, 1]);
  await expect(p.locator('#waveBanner')).toHaveText('Sprinkle Shotgun ammo +8');
  await p.evaluate(() => {
    const g = window.game;
    g.guns.carried[1].reserve = 20;
    const pk = g.pickups.live.find((x) => x.kind === 'ammo');
    g.player.reset([pk.pos[0], 0, pk.pos[2]], 0);
  });
  await sim(p, 30);
  // (20 + the 2 in the magazine is a full 22, so it's left... unless it isn't full.)
  const left = await p.evaluate(() => window.game.pickups.live.filter((x) => x.kind === 'ammo').length);
  expect(left).toBeLessThanOrEqual(1);
  // A new life: pickups back, full ammo.
  await p.evaluate(() => {
    window.game.damagePlayer(999);
    window.game.respawn();
  });
  expect(await p.evaluate(() => [window.game.pickups.live.filter((x) => x.kind === 'ammo').length, window.game.guns.carried[1].reserve])).toEqual([2, 22]);
});

test('whisk: hold to fire', async ({ game: p }) => {
  await setUp(p, { loadout: 'whisk' });
  await select(p, 1);
  await arena(p, 6);
  const ammo = () => p.evaluate(() => window.game.guns.active.mag + (window.game.guns.active.reserve ?? 0));
  const before = await ammo();
  await sim(p, 90, ['shoot'], ['shoot']);
  await sim(p, 20);
  const shots = before - (await ammo());
  expect(shots).toBeGreaterThanOrEqual(10);
  expect(shots).toBeLessThanOrEqual(20);
  expect(await taken(p)).toBeGreaterThan(150);
});

test('baguette: direct hit, splash, walls block splash, self damage', async ({ game: p }) => {
  await setUp(p, { loadout: 'baguette' });
  await select(p, 1);
  await arena(p, 10);
  await p.evaluate(() => {
    const g = window.game;
    const t = g.enemies.list[0];
    for (const [id, dz] of [
      ['side', -2.5],
      ['far', 7],
    ]) {
      const s = g.enemies.spawn('moldyDough', [t.pos[0], 0, t.pos[2] + dz], { id });
      s.cfg = { ...s.cfg, speed: 0, damage: 0 };
      s.health = 1000;
    }
  });
  await fire(p, 60);
  // (Where it lands has a little random spread.)
  expect(await taken(p)).toBeGreaterThan(80);
  expect(await taken(p)).toBeLessThan(95);
  const side = await taken(p, 'side');
  expect(side).toBeGreaterThan(40);
  expect(side).toBeLessThan(75);
  expect(await taken(p, 'far')).toBe(0);
  expect(await p.evaluate(() => [window.game.run.health, window.game.guns.active.mag + window.game.guns.active.reserve])).toEqual([100, 7]);
  // The wall between the start room and the hall stops the splash; the doorway doesn't.
  const wall = await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    g.player.reset([3, 0, -39], 0);
    const mk = () => {
      const e = g.enemies.spawn('moldyDough', [46.5, 0, -27], { id: 'behind' });
      e.cfg = { ...e.cfg, speed: 0, damage: 0 };
      e.health = 1000;
      return e;
    };
    const stats = { ...g.guns.carried[1].stats };
    let e = mk();
    g.explode([50.2, 0.5, -27], stats);
    const blocked = 1000 - e.health;
    g.enemies.clear();
    e = mk();
    g.explode([44.4, 0.5, -27], stats);
    return { blocked, open: 1000 - e.health };
  });
  expect(wall.blocked).toBe(0);
  expect(wall.open).toBeCloseTo(64.7, 0);
  const self = await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    g.run.health = 100;
    const pp = g.player.state.position;
    const st = g.guns.carried[1].stats;
    g.explode([pp[0] + 1 + g.player.half[0], pp[1], pp[2]], st);
    return { health: g.run.health, want: 100 - st.damage * (1 + (st.splashMin - 1) * (1 / st.splashRadius)) * st.selfDamageScale };
  });
  expect(self.health).toBeCloseTo(self.want, 3);
});

test('armor soaks hits first; health and speed upgrades', async ({ game: p }) => {
  await setUp(p, { armor: 1, speed: 1, health: 2 });
  const armor = await p.evaluate(() => {
    const g = window.game;
    const r = [];
    const s = () => r.push([+g.run.armor.toFixed(1), +g.run.health.toFixed(1)]);
    s();
    g.damagePlayer(15);
    s();
    g.damagePlayer(30);
    s();
    g.damagePlayer(15);
    s();
    return { r, max: g.run.maxHealth };
  });
  expect(armor).toEqual({
    r: [
      [25, 150],
      [15, 145],
      [0, 130],
      [0, 115],
    ],
    max: 150,
  });
  await p.evaluate((pos) => window.game.player.reset(pos, Math.PI / 2), cell(4, 23));
  await sim(p, 40, ['forward']);
  await sim(p, 1, ['forward']);
  expect(await p.evaluate(() => Math.hypot(window.game.player.state.velocity[0], window.game.player.state.velocity[2]))).toBeCloseTo(6.5, 1);
});

test('shots take time to fly: lead a moving target', async ({ game: p }) => {
  await setUp(p);
  await p.evaluate((pos) => window.game.player.reset(pos, Math.PI / 2), cell(2, 9));
  const r = await p.evaluate(() => {
    const g = window.game;
    const out = {};
    // Straight at a still dough 30 m away: lands after 20 steps.
    g.enemies.clear();
    const pl = g.player.state.position;
    let e = g.enemies.spawn('moldyDough', [pl[0] + 30, 0, pl[2]]);
    e.health = 1000;
    let a = g.player.aim();
    let dy = e.pos[1] - a.origin[1];
    let len = Math.hypot(30, dy);
    g.shots.spawn(a.origin, [30 / len, dy / len, 0], { ...g.guns.carried[0].stats }, a.origin);
    let steps = 0;
    while (e.health === 1000 && steps < 200) {
      g.shots.tick(1 / 60, (o, d) => g.enemies.raycastEnemies(o, d));
      steps++;
    }
    out.steps = steps;
    out.damage = 1000 - e.health;
    // Walking sideways at 3.5 m/s: aiming straight misses, leading 1.2 m hits.
    for (const [name, lead] of [
      ['straight', 0],
      ['lead', 1.2],
    ]) {
      g.enemies.clear();
      g.shots.clear();
      e = g.enemies.spawn('moldyDough', [pl[0] + 30, 0, pl[2]]);
      e.health = 1000;
      a = g.player.aim();
      dy = e.pos[1] - a.origin[1];
      len = Math.hypot(30, dy, lead);
      g.shots.spawn(a.origin, [30 / len, dy / len, lead / len], { ...g.guns.carried[0].stats }, a.origin);
      for (let i = 0; i < 60; i++) {
        e.pos[2] += 3.5 / 60;
        g.shots.tick(1 / 60, (o, d) => g.enemies.raycastEnemies(o, d));
      }
      out[name] = 1000 - e.health;
    }
    return out;
  });
  expect(r).toEqual({ steps: 20, damage: 27.5, straight: 0, lead: 27.5 });
});
