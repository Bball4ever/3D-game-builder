// Step 23 part 1a: the Sandbox (test kitchen).
import { test, expect, freezeSim, startSettled } from './helpers.js';

/** Open the Sandbox from the Main Menu (it skips the gun pick: its menu has its own). */
async function openSandbox(p) {
  await p.click('#mainSandboxBtn');
  await startSettled(p);
  await p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
  });
}

const SPAWNABLE = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkleSwarm', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie'];

test('Main Menu → Sandbox opens the test kitchen as a no-coins custom level; B opens and closes its menu', async ({ game: p }) => {
  await expect(p.locator('#mainSandboxBtn')).toBeVisible();
  await openSandbox(p);
  const info = await p.evaluate(() => {
    const g = window.game;
    return { source: g.lvl.custom?.source, name: g.lvl.custom?.level.name, spot: g.lvl.custom?.level.bossSpot, on: g.sandbox.on, enemies: g.enemies.list.length };
  });
  expect(info).toEqual({ source: 'sandbox', name: 'Test Kitchen', spot: { col: 25, row: 17 }, on: true, enemies: 0 });
  await expect(p.locator('#hud')).toContainText('Sandbox');
  // B frees the mouse and shows the Sandbox menu (not the pause menu).
  await p.keyboard.press('KeyB');
  await expect(p.locator('#sandboxPanel')).toBeVisible();
  await expect(p.locator('#startPanel')).toBeHidden();
  expect(await p.evaluate(() => document.pointerLockElement)).toBeNull();
  // B again (or Back to the kitchen) goes back to playing.
  await p.keyboard.press('KeyB');
  await startSettled(p);
  await expect(p.locator('#sandboxPanel')).toBeHidden();
  // The key is listed in Settings, and B does nothing outside the Sandbox.
  await p.evaluate(() => window.game.leaveCustom());
  expect(await p.evaluate(() => window.game.sandbox.on)).toBe(false);
  await p.keyboard.press('KeyB');
  await expect(p.locator('#sandboxPanel')).toBeHidden();
  await p.evaluate(() => document.exitPointerLock());
  await expect(p.locator('#startPanel')).toBeVisible();
  await p.click('#settingsBtn');
  await expect(p.locator('#settingsPanel')).toContainText('Sandbox menu');
});

test('spawning: every enemy (a swarm is its whole group), 1 to 10 at a time, in front of you on open floor', async ({ game: p }) => {
  await openSandbox(p);
  await freezeSim(p);
  const counts = await p.evaluate((types) => {
    const g = window.game;
    const out = {};
    for (const t of types) {
      g.sandbox.clear();
      const made = g.sandbox.spawn(t, 1, false);
      out[t] = [made, g.enemies.list.length, g.enemies.list.every((e) => !e.awake)];
    }
    return out;
  }, SPAWNABLE);
  const swarm = 5; // CONFIG.sprinkle.groupSize
  for (const t of SPAWNABLE) {
    expect(counts[t][0], t).toBe(1);
    expect(counts[t][1], t).toBe(t === 'sprinkleSwarm' ? swarm : 1);
  }
  const many = await p.evaluate(() => {
    const g = window.game;
    g.sandbox.clear();
    const made = g.sandbox.spawn('moldyDough', 25, true);
    const L = g.lvl.custom.level;
    const p0 = g.player.state.position;
    const onFloor = g.enemies.list.every((e) => {
      const c = Math.floor(e.pos[0] / 2);
      const r = Math.floor(-e.pos[2] / 2);
      return L.cells[r][c] === 'floor';
    });
    const ahead = g.enemies.list.every((e) => Math.hypot(e.pos[0] - p0[0], e.pos[2] - p0[2]) < 14);
    return { made, n: g.enemies.list.length, onFloor, ahead, awake: g.enemies.list.every((e) => e.awake) };
  });
  expect(many).toEqual({ made: 10, n: 10, onFloor: true, ahead: true, awake: true });
});

test('the Sandbox menu: spawn, a boss on the platform (one at a time), clear, Can\'t die and Refill', async ({ game: p }) => {
  await openSandbox(p);
  await p.keyboard.press('KeyB');
  await expect(p.locator('#sandboxPanel')).toBeVisible();
  await p.selectOption('#sbEnemy', 'staleLoaf');
  await p.fill('#sbCount', '3');
  await p.click('#sbSpawnBtn');
  await expect(p.locator('#sbMessage')).toContainText('Stale Loaf / Toy Brick Golem × 3');
  expect(await p.evaluate(() => window.game.enemies.list.filter((e) => e.type === 'staleLoaf').length)).toBe(3);
  // Bosses stand on the platform at the boss spot; a second one replaces the first.
  await p.click('#sbBurntBtn');
  const b1 = await p.evaluate(() => ({ kind: window.game.boss.boss?.kind, x: window.game.boss.boss?.home[0], z: window.game.boss.boss?.home[2] }));
  expect(b1).toEqual({ kind: 'burntLoaf', x: 51, z: -35 });
  await p.click('#sbFruitBtn');
  expect(await p.evaluate(() => window.game.boss.boss?.kind)).toBe('fruitcake');
  await p.click('#sbClearBtn');
  expect(await p.evaluate(() => [window.game.enemies.list.length, window.game.boss.boss])).toEqual([0, null]);
  // Can't die: hits show but health stays full.
  await p.check('#sbCantDie');
  const hp = await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    for (let k = 0; k < 20; k++) g.damagePlayer(50);
    return [g.run.health, g.run.maxHealth, g.run.screen];
  });
  expect(hp).toEqual([hp[1], hp[1], null]);
  await p.uncheck('#sbCantDie');
  // Refill: health, ammo and 3 bombs (the Sandbox's own count, never your saved one).
  const refill = await p.evaluate(() => {
    const g = window.game;
    const before = JSON.parse(localStorage.getItem('doughm.shop.v1') || '{}').bombs ?? 0;
    g.damagePlayer(30);
    g.setBombCount(0);
    const gun = g.guns.carried[0];
    gun.mag = 0;
    document.getElementById('sbRefillBtn').click();
    return { health: g.run.health === g.run.maxHealth, bombs: g.bombCount(), mag: g.guns.carried[0].mag === g.guns.carried[0].stats.mag, saved: (JSON.parse(localStorage.getItem('doughm.shop.v1') || '{}').bombs ?? 0) - before };
  });
  expect(refill).toEqual({ health: true, bombs: 3, mag: true, saved: 0 });
  // Leaving resets Can't die.
  await p.check('#sbCantDie');
  await p.click('#sbMainMenuBtn');
  expect(await p.evaluate(() => [window.game.sandbox.on, window.game.sandbox.cantDie, window.game.lvl.custom])).toEqual([false, false, null]);
});

test('Sandbox guns: any 2, owned or not, with no upgrades; your owned guns and main-game pick never change', async ({ game: p }) => {
  await p.evaluate(() => {
    localStorage.setItem(
      'doughm.shop.v1',
      JSON.stringify({ guns: ['pistol', 'shotgun'], gunUpgrades: { pistol: { damage: 3, fireRate: 0, ammo: 0, reload: 0, accuracy: 0 } }, loadout: ['pistol', 'shotgun'] }),
    );
  });
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await openSandbox(p);
  // Even the guns you start with have no upgrades here.
  const start = await p.evaluate(() => {
    const g = window.game;
    return { ids: g.guns.carried.map((c) => c.id), damage: g.guns.carried[0].stats.damage };
  });
  expect(start.ids).toEqual(['pistol', 'shotgun']);
  await p.keyboard.press('KeyB');
  await p.selectOption('#sbGun1', 'sniper');
  await p.selectOption('#sbGun2', 'mortar');
  await p.click('#sbGunsBtn');
  await expect(p.locator('#sbMessage')).toContainText('Carrying');
  const after = await p.evaluate(() => {
    const g = window.game;
    const shop = JSON.parse(localStorage.getItem('doughm.shop.v1'));
    return { ids: g.guns.carried.map((c) => c.id), owned: shop.guns, pick: shop.loadout };
  });
  expect(after).toEqual({ ids: ['sniper', 'mortar'], owned: ['pistol', 'shotgun'], pick: ['pistol', 'shotgun'] });
  // A death keeps the Sandbox pick.
  await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    g.damagePlayer(9999);
    g.respawn();
  });
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => c.id))).toEqual(['sniper', 'mortar']);
  // The lists hold the 12 guns and nothing else.
  expect(await p.locator('#sbGun1 option').count()).toBe(12);
  expect(await p.evaluate(() => window.game.sandbox.guns(['shotBuffer']))).toBe(false);
  // Pistol damage with no upgrades vs. back in the main game with your Damage upgrade.
  const sandboxPistol = await p.evaluate(() => {
    window.game.sandbox.guns(['pistol', 'shotgun']);
    return window.game.guns.carried[0].stats.damage;
  });
  await p.evaluate(() => window.game.leaveCustom());
  const mainPistol = await p.evaluate(() => {
    const g = window.game;
    return { ids: g.guns.carried.map((c) => c.id), damage: g.guns.carried[0].stats.damage };
  });
  expect(mainPistol.ids).toEqual(['pistol', 'shotgun']);
  expect(mainPistol.damage).toBeGreaterThan(sandboxPistol);
  expect(start.damage).toBe(sandboxPistol);
});

test('the Sandbox never gives coins, even for kills', async ({ game: p }) => {
  await openSandbox(p);
  await freezeSim(p);
  const coins = await p.evaluate(() => {
    const g = window.game;
    g.sandbox.spawn('moldyDough', 10, false);
    for (const e of [...g.enemies.list]) g.enemies.damage(e, 99999);
    for (let k = 0; k < 120; k++) g.update(1 / 60);
    return { saved: Number(localStorage.getItem('doughm.coins.v1') || 0), level: g.lvl.coins, left: g.enemies.list.length };
  });
  expect(coins.saved).toBe(0);
  expect(coins.level).toBe(0);
  expect(coins.left).toBe(0);
});
