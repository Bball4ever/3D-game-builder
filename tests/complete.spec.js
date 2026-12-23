// Level Complete: the shop there, Next Level, and the gun pick.
import { test, expect, play, menuClick, sendInput, startClick } from './helpers.js';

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
  await menuClick(p, '#completeShopBtn');
  await expect(p.locator('#shopPanel')).toBeVisible();
  await menuClick(p, '.tab[data-tab=upgrades]');
  await menuClick(p, 'button[data-item="health"]');
  await menuClick(p, '#shopBackBtn');
  await expect(p.locator('#completePanel')).toBeVisible();
  await expect(p.locator('#completeTotalCoins')).toHaveText('95');
  // Only the pistol: Next Level goes straight in.
  await startClick(p, '#nextLevelBtn');
  await expect.poll(() => p.evaluate(() => [window.game.run.screen, window.game.lvl.index, window.game.run.maxHealth])).toEqual([null, 1, 125]);
  await expect(p.locator('#loadoutPanel')).toBeHidden();
  await p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
  });
  // Buy two guns: Next Level asks which to carry. Back returns to Level Complete.
  await finish(p);
  await menuClick(p, '#completeShopBtn');
  await menuClick(p, '.tab[data-tab=guns]'); // (it opens on the tab you used last)
  await menuClick(p, 'button[data-item="gun:shotgun"]');
  await menuClick(p, 'button[data-item="gun:whisk"]');
  await menuClick(p, '#shopBackBtn');
  await expect(p.locator('#completeTotalCoins')).toHaveText('40');
  await startClick(p, '#nextLevelBtn');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  expect(await p.$$eval('#loadoutList button', (bs) => bs.map((b) => b.textContent + (b.classList.contains('picked') ? ' (picked)' : '')))).toEqual(['Sprinkle Shotgun (picked)', 'Whisk Blaster']);
  await menuClick(p, '#loadoutBackBtn');
  await expect(p.locator('#completePanel')).toBeVisible();
  await startClick(p, '#nextLevelBtn');
  await startClick(p, '#loadoutList button[data-gun=whisk]');
  await expect.poll(() => p.evaluate(() => window.game.lvl.index)).toBe(2);
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => `${c.id}:${c.mag}/${c.reserve}`))).toEqual(['pistol:15/null', 'whisk:40/110']);
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1')).loadout)).toBe('whisk');
  // The wheel swaps between the two carried guns: each notch, down or up,
  // goes to the other one.
  let gun = await p.evaluate(() => window.game.guns.active.id);
  expect(['pistol', 'whisk']).toContain(gun);
  for (const dy of [100, 100, -100, -100]) {
    const next = await sendInput(p, [{ wheel: dy }]);
    expect(next).toBe(gun === 'pistol' ? 'whisk' : 'pistol');
    gun = next;
  }
});

