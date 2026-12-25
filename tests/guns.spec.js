// Guns from the shop: the sniper's reach and damage, the frosting thrower's
// range and slow, ammo pickups, and frost on the boss.
import { test, expect, play, freezeSim, menuClick, startClick } from './helpers.js';

async function setUp(p) {
  await p.evaluate(() => localStorage.setItem('doughm.coins.v1', '300'));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await p.evaluate(() => window.game.damagePlayer(1e9));
  await menuClick(p, '#shopBtn');
  for (const id of ['frosting', 'sniper', 'cutter']) await p.click(`button[data-item="gun:${id}"]`);
  await p.click('.tab[data-tab=upgrades]');
  await p.click('button[data-item="up:sniper:damage"]');
  await expect(p.locator('#shopCoins')).toHaveText('125');
  await p.click('#shopBackBtn');
  // Try Again keeps the level's guns; leave the level, and Play on the Main Menu picks 2 of the 4.
  await startClick(p, '#tryAgainBtn');
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => c.id))).toEqual(['pistol']);
  await p.evaluate(() => document.exitPointerLock());
  await menuClick(p, '#pauseMainMenuBtn');
  await menuClick(p, '#leaveYesBtn');
  await menuClick(p, '#playBtn');
  const list = () => p.$$eval('#loadoutList button', (bs) => bs.map((b) => `${b.dataset.gun}:${b.querySelector('.slot').textContent}`));
  expect(await list()).toEqual(['pistol:1', 'frosting:2', 'sniper:', 'cutter:']); // (your first gun was picked for you)
  await menuClick(p, '#loadoutList button[data-gun=frosting]');
  await menuClick(p, '#loadoutList button[data-gun=sniper]');
  expect(await list()).toEqual(['pistol:1', 'frosting:', 'sniper:2', 'cutter:']);
  await startClick(p, '#loadoutStartBtn');
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => c.id))).toEqual(['pistol', 'sniper']);
  await p.waitForTimeout(300);
  await freezeSim(p);
}

// Fire carried gun `gunIdx` straight at a dough `dist` m away; how long the shot takes and what it does.
const fireAt = (p, dist, gunIdx = 1) =>
  p.evaluate(
    ([dist, gunIdx]) => {
      const g = window.game;
      g.enemies.clear();
      g.shots.clear();
      g.run.health = 1e6;
      g.player.reset([5, 0, -19], Math.PI / 2);
      const e = g.enemies.spawn('moldyDough', [5 + dist, 0, -19], { id: 't' });
      e.cfg = { ...e.cfg, speed: 0, damage: 0 };
      e.health = 1000;
      const a = g.player.aim();
      const dy = e.pos[1] - a.origin[1];
      const L = Math.hypot(dist, dy);
      g.shots.spawn(a.origin, [dist / L, dy / L, 0], g.guns.carried[gunIdx].stats, a.origin);
      let steps = 0;
      while (g.shots.live.length && steps < 400) {
        g.shots.tick(1 / 60, (o, d) => g.enemies.raycastEnemies(o, d));
        steps++;
      }
      return { steps, damage: +(1000 - e.health).toFixed(1), frostTime: +(e.frostTime ?? 0).toFixed(2) };
    },
    [dist, gunIdx],
  );

test('sniper and pistol at 60 m; frosting range', async ({ game: p }) => {
  await setUp(p);
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => `${c.id} ${c.stats.damage.toFixed(1)} ${c.mag}/${c.reserve}`))).toEqual(['pistol 22.0 15/null', 'sniper 78.2 3/9']);
  // Center hits on a still target: 125% of the gun's damage.
  expect(await fireAt(p, 60)).toEqual({ steps: 15, damage: 97.8, frostTime: 0 });
  expect(await fireAt(p, 60, 0)).toEqual({ steps: 40, damage: 27.5, frostTime: 0 });
  await p.evaluate(() => window.game.guns.equip('frosting'));
  expect(await fireAt(p, 8)).toEqual({ steps: 18, damage: 7.5, frostTime: 2 });
  expect((await fireAt(p, 12)).damage).toBe(0); // out of range
});

test('frost halves an enemy, the fridge halves it, and together the strongest wins (Step 25: slows never stack); frost wears off', async ({ game: p }) => {
  await setUp(p);
  const slow = await p.evaluate(() => {
    const g = window.game;
    const H = g.hazards;
    const realTick = H.tick;
    H.tick = () => {};
    const speed = (setup) => {
      g.enemies.clear();
      g.run.health = 1e6;
      g.player.reset([5, 0, -19], Math.PI / 2);
      const e = g.enemies.spawn('moldyDough', [35, 0, -19], { awake: true });
      e.cfg = { ...e.cfg, damage: 0 };
      setup(e);
      for (let i = 0; i < 5; i++) g.update(1 / 60);
      const x0 = e.pos[0];
      for (let i = 0; i < 30; i++) g.update(1 / 60);
      return +((x0 - e.pos[0]) / 0.5).toFixed(2);
    };
    const normal = speed(() => {});
    const frosted = speed((e) => {
      e.frostTime = 2;
    });
    const fridge = speed(() => {
      H.tick = (dt, pl, en) => {
        for (const x of en.list) x.speedScale = 0.5;
      };
    });
    const both = speed((e) => {
      e.frostTime = 2;
    });
    H.tick = () => {};
    g.enemies.clear();
    g.player.reset([5, 0, -19], Math.PI / 2);
    const e = g.enemies.spawn('moldyDough', [60, 0, -19], { awake: true });
    e.frostTime = 2;
    const at = [];
    for (let i = 0; i < 130; i++) {
      g.update(1 / 60);
      if (i === 60 || i === 125) at.push(+e.frostTime.toFixed(2));
    }
    H.tick = realTick;
    return { normal, frosted, fridge, both, at };
  });
  expect(slow).toEqual({ normal: 3.5, frosted: 1.75, fridge: 1.75, both: 1.75, at: [0.98, 0] });
});

test('frosting spray, ammo pickups, and frost on the boss', async ({ game: p }) => {
  await setUp(p);
  await p.evaluate(() => window.game.guns.equip('frosting'));
  const spray = await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    g.shots.clear();
    g.player.reset([5, 0, -19], Math.PI / 2);
    const e = g.enemies.spawn('moldyDough', [11, 0, -19], { id: 's' });
    e.cfg = { ...e.cfg, speed: 0, damage: 0 };
    e.health = 1000;
    const a = g.player.aim();
    g.player.state.pitch = -Math.atan2(e.pos[1] - a.origin[1], 6);
    g.guns.select(1);
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    g.__held = new Set(['shoot']);
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    g.__held = new Set();
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    return { damage: 1000 - e.health, frosted: e.frostTime > 0, dollops: g.splats.live.filter((s) => s.look === 'splat_frostDollop').length };
  });
  // (Spray pellets go out in a random spread: about 58 damage.)
  expect(spray.damage).toBeGreaterThan(35);
  expect(spray.damage).toBeLessThan(80);
  expect(spray.frosted).toBe(true);
  expect(spray.dollops).toBeGreaterThanOrEqual(1);
  const ammo = await p.evaluate(() => {
    const g = window.game;
    g.guns.carried[1].reserve = 10;
    const { added } = g.guns.addAmmo(1 / 3);
    return { added, after: g.guns.carried[1].reserve, max: g.guns.carried[1].stats.reserve };
  });
  expect(ammo).toEqual({ added: 40, after: 50, max: 120 });
  const boss = await p.evaluate(() => {
    const g = window.game;
    g.startLevel(2);
    const bo = g.boss.boss;
    g.run.health = 1e9;
    g.player.reset([bo.home[0] + 10, bo.home[1] - bo.half[1], bo.home[2]], 0);
    for (let i = 0; i < 10; i++) g.update(1 / 60);
    const fight = bo.state;
    const meas = (frost) => {
      bo.pos = [...bo.home];
      bo.attack = null;
      bo.attackTimer = 99;
      bo.frostTime = 0;
      if (frost) g.boss.frost(2);
      g.player.reset([bo.home[0] + 10, bo.home[1] - bo.half[1], bo.home[2]], 0);
      const x0 = bo.pos[0];
      for (let i = 0; i < 20; i++) {
        bo.attackTimer = 99;
        g.boss.tick(1 / 60, g.player);
      }
      return bo.pos[0] - x0;
    };
    const a = meas(false);
    const f = meas(true);
    return { fight, ratio: +(f / a).toFixed(2) };
  });
  expect(boss).toEqual({ fight: 'fight', ratio: 0.8 });
});
