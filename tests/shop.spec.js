// The shop (on the death screen), the gun pick on Try Again, gun switching,
// saving, and Reset Progress.
import { test, expect, play, menuClick, sendInput, startClick } from './helpers.js';

const rows = (p) =>
  p.$$eval('#shopList .shop-item', (els) => els.map((e) => `${e.querySelector('.name').textContent} | ${e.querySelector('button').textContent}${e.querySelector('button').disabled ? ' (disabled)' : ''}`));

async function openShop(p, coins) {
  await p.evaluate((c) => localStorage.setItem('doughm.coins.v1', String(c)), coins);
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await p.evaluate(() => window.game.damagePlayer(1e9));
  await expect(p.locator('#shopBtn')).toBeVisible();
  await menuClick(p, '#shopBtn');
}

test('with no coins every item is too expensive', async ({ game: p }) => {
  await openShop(p, 0);
  await expect(p.locator('#shopCoins')).toHaveText('0');
  expect(await rows(p)).toEqual([
    'Sprinkle Shotgun | Buy · 30 (disabled)',
    'Whisk Blaster | Buy · 40 (disabled)',
    'Baguette Launcher | Buy · 60 (disabled)',
    'Frosting Thrower | Buy · 45 (disabled)',
    'Piping Bag Sniper | Buy · 50 (disabled)',
    'Cookie Cutter Launcher | Buy · 70 (disabled)',
    'Toaster Zapper | Buy · 55 (disabled)',
    'Chili Pepper Popper | Buy · 50 (disabled)',
    'Croissant Boomerang | Buy · 60 (disabled)',
    'Gumdrop Mine Layer | Buy · 65 (disabled)',
    'Marshmallow Mortar | Buy · 75 (disabled)',
    'Cherry Bomb | Buy · 10 (disabled)',
  ]);
});

test('buying guns, upgrades, health and armor; the gun pick; switching; saving; reset', async ({ game: p }) => {
  test.setTimeout(240_000); // (a long trip through several level starts: GitHub's CPU-only graphics take up to ~20 s each)
  await p.evaluate(() => localStorage.setItem('3dgb.settings.v1', JSON.stringify({ bindings: { jump: 'KeyJ' }, sensitivity: 2 })));
  await openShop(p, 200);
  const coins = () => p.textContent('#shopCoins');
  await p.click('button[data-item="gun:shotgun"]');
  expect(await coins()).toBe('170');
  expect((await rows(p))[0]).toBe('Sprinkle Shotgun | Owned (disabled)');
  await p.click('.tab[data-tab=upgrades]');
  for (let i = 0; i < 4; i++) if (await p.isEnabled('button[data-item="up:shotgun:damage"]')) await p.click('button[data-item="up:shotgun:damage"]');
  expect(await coins()).toBe('105'); // 3 levels (each costs more), then it's maxed
  await expect(p.locator('button[data-item="up:shotgun:damage"]')).toBeDisabled();
  await p.click('button[data-item="health"]'); // 15
  await p.click('.tab[data-tab=armor]');
  await p.click('button[data-item="armor"]'); // 15
  expect(await coins()).toBe('75');
  expect(await rows(p)).toEqual(['Armor | Buy · 30']);
  await p.click('button[data-item="armor"]'); // 30
  expect(await coins()).toBe('45');
  await p.click('#shopBackBtn');
  await expect(p.locator('#deathTotalCoins')).toHaveText('45');
  // Try Again: no gun pick, and the same guns as at the level start (you keep them
  // for the whole level), but the new health and armor count.
  await startClick(p, '#tryAgainBtn');
  await expect(p.locator('#loadoutPanel')).toBeHidden();
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    window.game.input._setEnabled(true); // (mouse lock comes and goes headless)
  });
  const now = () =>
    p.evaluate(() => {
      const g = window.game;
      return { screen: g.run.screen, carried: g.guns.carried.map((c) => `${c.id}:${c.mag}/${c.reserve}`), health: `${g.run.health}/${g.run.maxHealth}`, armor: g.run.armor };
    });
  expect(await now()).toEqual({ screen: null, carried: ['pistol:15/null'], health: '125/125', armor: 50 });
  // The next level start: owning 2 guns, you carry both (no pick).
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1')).loadout)).toEqual(['pistol', 'shotgun']);
  await p.evaluate(() => window.game.startLevel(0));
  expect(await now()).toEqual({ screen: null, carried: ['pistol:15/null', 'shotgun:2/22'], health: '125/125', armor: 50 });
  await expect(p.locator('#armorBox')).toBeVisible();
  await expect(p.locator('#armorText')).toHaveText('50');
  // Switching guns with number keys and the wheel.
  expect(await sendInput(p, [{ key: 'Digit2' }])).toBe('shotgun');
  expect(await sendInput(p, [{ key: 'Digit1' }])).toBe('pistol');
  expect(await sendInput(p, [{ wheel: 100 }])).toBe('shotgun');
  expect(await sendInput(p, [{ wheel: -100 }])).toBe('pistol');
  // Saved across a reload.
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await expect(p.locator('#coinText')).toHaveText('45');
  expect(await p.evaluate(() => [window.game.guns.carried.map((c) => c.id), window.game.run.maxHealth, window.game.run.armor])).toEqual([['pistol', 'shotgun'], 125, 50]);
  // Reset Progress: No keeps everything, Yes wipes it but keeps the controls.
  await p.evaluate(() => window.game.startLevel(1));
  await menuClick(p, '#settingsBtn');
  await menuClick(p, '#resetProgressBtn');
  await expect(p.locator('#resetConfirm')).toBeVisible();
  await menuClick(p, '#resetNoBtn');
  expect(await p.evaluate(() => localStorage.getItem('doughm.shop.v1'))).toContain('shotgun');
  await menuClick(p, '#resetProgressBtn');
  await menuClick(p, '#resetYesBtn');
  await expect(p.locator('#resetMessage')).toHaveText('Progress reset. Back to level 1 with 0 coins.');
  const after = await p.evaluate(() => ({
    coins: localStorage.getItem('doughm.coins.v1'),
    progress: localStorage.getItem('doughm.progress.v1'),
    level: window.game.lvl.index,
    carried: window.game.guns.carried.map((c) => c.id),
    maxHealth: window.game.run.maxHealth,
    armor: window.game.run.armor,
  }));
  expect(after).toEqual({ coins: '0', progress: null, level: 0, carried: ['pistol'], maxHealth: 100, armor: 0 });
  await expect(p.locator('button[data-action=jump]')).toHaveText('J');
});
