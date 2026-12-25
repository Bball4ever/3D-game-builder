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
  test.setTimeout(240_000); // (a long trip through several level starts: GitHub's CPU-only graphics take up to ~20 s each)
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
  // Buy two guns (3 owned): Next Level asks which 2 to carry. Back returns to Level Complete.
  await finish(p);
  await menuClick(p, '#completeShopBtn');
  await menuClick(p, '.tab[data-tab=guns]'); // (it opens on the tab you used last)
  await menuClick(p, 'button[data-item="gun:shotgun"]');
  await menuClick(p, 'button[data-item="gun:whisk"]');
  await menuClick(p, '#shopBackBtn');
  await expect(p.locator('#completeTotalCoins')).toHaveText('40');
  await startClick(p, '#nextLevelBtn');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  // Every gun you own, the pistol too; your last pick (pistol, shotgun) is filled in.
  const list = () => p.$$eval('#loadoutList button', (bs) => bs.map((b) => `${b.dataset.gun}:${b.querySelector('.slot').textContent}`));
  expect(await list()).toEqual(['pistol:1', 'shotgun:2', 'whisk:']);
  await menuClick(p, '#loadoutBackBtn');
  await expect(p.locator('#completePanel')).toBeVisible();
  await startClick(p, '#nextLevelBtn');
  // The pistol is just an option: drop it (its slot stays empty, the shotgun
  // keeps key 2), then Start waits for a new pick, which goes into key 1.
  await menuClick(p, '#loadoutList button[data-gun=pistol]');
  expect(await list()).toEqual(['pistol:', 'shotgun:2', 'whisk:']);
  await expect(p.locator('#loadoutStartBtn')).toBeDisabled();
  await menuClick(p, '#loadoutList button[data-gun=whisk]');
  expect(await list()).toEqual(['pistol:', 'shotgun:2', 'whisk:1']);
  await startClick(p, '#loadoutStartBtn');
  await expect.poll(() => p.evaluate(() => window.game.lvl.index)).toBe(2);
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => `${c.id}:${c.mag}/${c.reserve}`))).toEqual(['whisk:40/110', 'shotgun:2/22']);
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1')).loadout)).toEqual(['whisk', 'shotgun']);
  // The wheel swaps between the two carried guns: each notch, down or up,
  // goes to the other one.
  let gun = await p.evaluate(() => window.game.guns.active.id);
  expect(['shotgun', 'whisk']).toContain(gun);
  for (const dy of [100, 100, -100, -100]) {
    const next = await sendInput(p, [{ wheel: dy }]);
    expect(next).toBe(gun === 'shotgun' ? 'whisk' : 'shotgun');
    gun = next;
  }
});

