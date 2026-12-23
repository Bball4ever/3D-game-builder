// The par timer: it counts while you play, stops on the death screen, the
// shop, the gun pick, pause and Settings, and gives the bonus under par.
// It runs in real time, so this file gets one retry.
import { test, expect, play, menuClick, startClick } from './helpers.js';

test.describe.configure({ retries: 1 });

const time = (p) => p.evaluate(() => window.game.lvl.time);
const still = async (p, ms = 1200) => {
  const a = await time(p);
  await p.waitForTimeout(ms);
  expect(await time(p)).toBe(a);
  return a;
};
const counts = async (p, ms = 1200) => {
  const a = await time(p);
  await p.waitForTimeout(ms);
  const b = await time(p);
  expect(b - a).toBeGreaterThan(ms / 1000 / 3);
  return b;
};
const calm = (p) =>
  p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    window.game.enemies.clear();
  });

test('stops on death, the shop and pause; keeps counting after Try Again', async ({ game: p }) => {
  await play(p);
  await calm(p);
  await counts(p);
  await expect(p.locator('#parTimer')).toContainText('/ par 2:00');
  await p.evaluate(() => {
    const g = window.game;
    g.run.armor = 0;
    g.damagePlayer(10000);
  });
  const dead = await still(p);
  await menuClick(p, '#shopBtn');
  await still(p);
  await menuClick(p, '#shopBackBtn');
  await startClick(p, '#tryAgainBtn');
  await calm(p);
  const again = await counts(p);
  expect(again).toBeGreaterThan(dead);
  await p.evaluate(() => document.exitPointerLock());
  await expect(p.locator('#startPanel')).toBeVisible();
  await still(p);
});

test('stops on the gun pick and in Settings', async ({ game: p }) => {
  await p.evaluate(() => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'shotgun'], loadout: 'shotgun' })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await calm(p);
  await counts(p);
  await p.evaluate(() => {
    const g = window.game;
    g.run.armor = 0;
    g.damagePlayer(10000);
  });
  await startClick(p, '#tryAgainBtn');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  await still(p);
  await startClick(p, '#loadoutList button');
  await calm(p);
  await counts(p);
  await p.evaluate(() => document.exitPointerLock());
  await menuClick(p, '#settingsBtn');
  await expect(p.locator('#settingsPanel')).toBeVisible();
  await still(p);
});

test('par bonus: +10 under par, none over it', async ({ game: p }) => {
  await play(p);
  const finish = (late) =>
    p.evaluate((late) => {
      const g = window.game;
      g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
      if (late) g.lvl.time = 999;
      g.lvl.hasRecipe = true;
      g.lvl.built.exit.setOpen(true);
      g.enemies.clear();
      g.player.reset(g.lvl.built.exit.pos, 0);
    }, late);
  await finish(false);
  await expect(p.locator('#completePanel')).toBeVisible();
  await expect(p.locator('#completePar')).toHaveText('2:00');
  await expect(p.locator('#completeBonus')).toHaveText('+10');
  await expect(p.locator('#completeLevelCoins')).toHaveText('10');
  await startClick(p, '#nextLevelBtn');
  await expect.poll(() => p.evaluate(() => window.game.lvl.index)).toBe(1);
  await finish(true);
  await expect(p.locator('#completePanel')).toBeVisible();
  await expect(p.locator('#completeTime')).toHaveText('16:39');
  await expect(p.locator('#completeBonus')).toHaveText('missed par');
  await expect(p.locator('#completeLevelCoins')).toHaveText('0');
});
