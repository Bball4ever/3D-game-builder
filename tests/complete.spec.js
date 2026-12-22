// Level Complete: the shop there, Next Level, and the gun pick.
import { test, expect, play } from './helpers.js';

async function finish(p) {
  await p.evaluate(() => {
    const g = window.game;
    g.lvl.hasRecipe = true;
    g.lvl.built.exit.setOpen(true);
    g.enemies.clear();
    g.player.reset(g.lvl.built.exit.pos, 0);
  });
  await expect(p.locator('#completePanel')).toBeVisible();
}

test('shop on Level Complete, Next Level, and the gun pick', async ({ game: p }) => {
  await p.evaluate(() => localStorage.setItem('doughm.coins.v1', '100'));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await finish(p);
  await expect(p.locator('#completeShopBtn')).toBeVisible();
  await expect(p.locator('#completeTotalCoins')).toHaveText('110'); // + the par bonus
  await p.click('#completeShopBtn');
  await expect(p.locator('#shopPanel')).toBeVisible();
  await p.click('.tab[data-tab=upgrades]');
  await p.click('button[data-item="health"]');
  await p.click('#shopBackBtn');
  await expect(p.locator('#completePanel')).toBeVisible();
  await expect(p.locator('#completeTotalCoins')).toHaveText('95');
  // Only the pistol: Next Level goes straight in.
  await p.click('#nextLevelBtn');
  await expect.poll(() => p.evaluate(() => [window.game.run.screen, window.game.lvl.index, window.game.run.maxHealth])).toEqual([null, 1, 125]);
  await expect(p.locator('#loadoutPanel')).toBeHidden();
  await p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
  });
  // Buy two guns: Next Level asks which to carry. Back returns to Level Complete.
  await finish(p);
  await p.click('#completeShopBtn');
  await p.click('.tab[data-tab=guns]'); // (it opens on the tab you used last)
  await p.click('button[data-item="gun:shotgun"]');
  await p.click('button[data-item="gun:whisk"]');
  await p.click('#shopBackBtn');
  await expect(p.locator('#completeTotalCoins')).toHaveText('40');
  await p.click('#nextLevelBtn');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  expect(await p.$$eval('#loadoutList button', (bs) => bs.map((b) => b.textContent + (b.classList.contains('picked') ? ' (picked)' : '')))).toEqual(['Sprinkle Shotgun (picked)', 'Whisk Blaster']);
  await p.click('#loadoutBackBtn');
  await expect(p.locator('#completePanel')).toBeVisible();
  await p.click('#nextLevelBtn');
  await p.click('#loadoutList button[data-gun=whisk]');
  await expect.poll(() => p.evaluate(() => window.game.lvl.index)).toBe(2);
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => `${c.id}:${c.mag}/${c.reserve}`))).toEqual(['pistol:15/null', 'whisk:40/110']);
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1')).loadout)).toBe('whisk');
  // The wheel swaps between the two carried guns. (Input only counts while
  // the mouse is locked, which comes and goes headless: turn it on directly.)
  await p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    window.game.input._setEnabled(true);
  });
  const active = () => p.evaluate(() => window.game.guns.active.id);
  for (const [dy, want] of [
    [100, 'whisk'],
    [100, 'pistol'],
    [-100, 'whisk'],
    [-100, 'pistol'],
  ]) {
    const before = await active();
    await p.mouse.wheel(0, dy);
    await expect.poll(active).toBe(want);
    expect(before).not.toBe(want);
    await p.waitForTimeout(300);
  }
});
