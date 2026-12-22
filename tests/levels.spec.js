// Main levels: what's in each one, and the HUD at the start.
import { test, expect, startLevel } from './helpers.js';

test('Levels 1-3 have their enemies and ammo', async ({ game: p }) => {
  const want = { 0: [24, 2], 1: [40, 5], 2: [57, 3] };
  for (const [i, [enemies, ammo]] of Object.entries(want)) {
    await startLevel(p, Number(i));
    const got = await p.evaluate(() => [window.game.enemies.list.length, window.game.pickups.live.filter((x) => x.kind === 'ammo').length]);
    expect(got, `level ${Number(i) + 1}`).toEqual([enemies, ammo]);
  }
});

test('the HUD starts with the pistol and no armor', async ({ game: p }) => {
  await startLevel(p, 0);
  await expect(p.locator('#gunName')).toHaveText('Pistol');
  await expect(p.locator('#ammoText')).toHaveText('15 / ∞');
  expect(await p.evaluate(() => document.getElementById('armorBox').hidden)).toBe(true);
});
