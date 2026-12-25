// Picking 2 guns: when the pick shows (every level start, never on Try
// Again), keeping your guns for the whole level, slots and keys, owning just 1
// or 2 guns, old saves, Reset Progress, and switching off an empty gun.
import { test, expect, play, freezeSim, menuClick, startClick, setCustomLevels, openCustom } from './helpers.js';
import fs from 'node:fs';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const THREE = { guns: ['pistol', 'shotgun', 'whisk', 'sniper'], loadout: ['pistol', 'shotgun'] };

async function withShop(p, shop) {
  await p.evaluate((s) => localStorage.setItem('doughm.shop.v1', s), JSON.stringify(shop));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
}
const carried = (p) => p.evaluate(() => window.game.guns.carried.map((c) => c.id));
const picks = (p) => p.$$eval('#loadoutList button', (bs) => bs.map((b) => `${b.dataset.gun}:${b.querySelector('.slot').textContent}`));
/** Pick these 2 guns (dropping the filled-in pick first) and press Start. */
async function pick(p, a, b) {
  for (const el of await p.$$('#loadoutList button.picked')) await el.click();
  await menuClick(p, `#loadoutList button[data-gun=${a}]`);
  await menuClick(p, `#loadoutList button[data-gun=${b}]`);
  await startClick(p, '#loadoutStartBtn');
}
async function finish(p) {
  await p.evaluate(() => {
    const g = window.game;
    g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    g.lvl.hasRecipe = true;
    g.lvl.built.exit.setOpen(true);
    g.enemies.clear();
    g.player.reset(g.lvl.built.exit.pos, 0);
  });
}

test('the pick shows at every level start, and the guns you pick are the ones you carry', async ({ game: p }) => {
  test.setTimeout(240_000); // (a long trip through several level starts: GitHub's CPU-only graphics take up to ~20 s each)
  await withShop(p, THREE);
  // Clicking the dim background on the Main Menu plays too: the pick comes first.
  await p.mouse.click(5, 5);
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  expect(await picks(p)).toEqual(['pistol:1', 'shotgun:2', 'whisk:', 'sniper:']);
  await pick(p, 'whisk', 'sniper');
  expect(await carried(p)).toEqual(['whisk', 'sniper']);
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1')).loadout)).toEqual(['whisk', 'sniper']);
  // World Select's Play.
  await p.evaluate(() => document.exitPointerLock());
  await menuClick(p, '#pauseMainMenuBtn');
  await menuClick(p, '#leaveYesBtn');
  await menuClick(p, '#worldsBtn');
  await menuClick(p, '.world-row[data-world="0"] button');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  expect(await picks(p)).toEqual(['pistol:', 'shotgun:', 'whisk:1', 'sniper:2']);
  await pick(p, 'sniper', 'pistol');
  expect(await carried(p)).toEqual(['sniper', 'pistol']);
  // Play Again after the last level.
  await p.evaluate(() => window.game.startLevel(window.game.worlds.at(-1).levels.at(-1))); // (the last level of the last world)
  await finish(p);
  await expect(p.locator('#winPanel')).toBeVisible();
  await menuClick(p, '#playAgainBtn');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  await pick(p, 'shotgun', 'whisk');
  expect(await p.evaluate(() => window.game.lvl.index)).toBe(0);
  expect(await carried(p)).toEqual(['shotgun', 'whisk']);
  // A custom level.
  await setCustomLevels(p, [{ id: 'arena', text: ARENA }]);
  await openCustom(p, 'Enemy Arena');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  await pick(p, 'pistol', 'sniper');
  expect(await p.evaluate(() => Boolean(window.game.lvl.custom))).toBe(true);
  expect(await carried(p)).toEqual(['pistol', 'sniper']);
});

test('Start needs 2 picks; pick order sets the slots; a new gun takes slot 2 when both are full; 1, 2 and the wheel switch', async ({ game: p }) => {
  await withShop(p, THREE);
  await menuClick(p, '#playBtn');
  await menuClick(p, '#loadoutList button[data-gun=pistol]');
  await menuClick(p, '#loadoutList button[data-gun=shotgun]');
  expect(await picks(p)).toEqual(['pistol:', 'shotgun:', 'whisk:', 'sniper:']);
  await expect(p.locator('#loadoutStartBtn')).toBeDisabled();
  await menuClick(p, '#loadoutList button[data-gun=sniper]');
  await expect(p.locator('#loadoutStartBtn')).toBeDisabled();
  await menuClick(p, '#loadoutList button[data-gun=whisk]');
  expect(await picks(p)).toEqual(['pistol:', 'shotgun:', 'whisk:2', 'sniper:1']);
  // With both full, a new gun takes slot 2.
  await menuClick(p, '#loadoutList button[data-gun=shotgun]');
  expect(await picks(p)).toEqual(['pistol:', 'shotgun:2', 'whisk:', 'sniper:1']);
  await menuClick(p, '#loadoutList button[data-gun=whisk]');
  expect(await picks(p)).toEqual(['pistol:', 'shotgun:', 'whisk:2', 'sniper:1']);
  await startClick(p, '#loadoutStartBtn');
  await freezeSim(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
    const press = (a) => { g.__press.add(a); step(30); return g.guns.active.id; };
    return [g.guns.active.id, press('gun2'), press('gun1'), press('nextGun'), press('prevGun'), press('nextGun')];
  });
  expect(r).toEqual(['sniper', 'whisk', 'sniper', 'whisk', 'sniper', 'whisk']);
});

test("Try Again keeps your guns, even after buying one on the death screen; the pick can't change them mid-level", async ({ game: p }) => {
  await withShop(p, THREE);
  await p.evaluate(() => localStorage.setItem('doughm.coins.v1', '500'));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  expect(await carried(p)).toEqual(['pistol', 'shotgun']);
  await p.evaluate(() => {
    const g = window.game;
    for (let i = 0; i < 30; i++) g.update(1 / 60); // the level's clock is running
    g.guns.carried[1].reserve = 3;
    g.damagePlayer(1e9);
  });
  await menuClick(p, '#shopBtn');
  await menuClick(p, '.tab[data-tab=guns]');
  await menuClick(p, 'button[data-item="gun:croissant"]');
  await menuClick(p, '#shopBackBtn');
  await startClick(p, '#tryAgainBtn');
  await expect(p.locator('#loadoutPanel')).toBeHidden();
  expect(await carried(p)).toEqual(['pistol', 'shotgun']);
  expect(await p.evaluate(() => window.game.guns.carried[1].reserve)).toBe(22); // a new life: full ammo, as always
  // Mid-level, the game won't swap guns for a pick.
  expect(await p.evaluate(() => window.game.equipLoadout())).toBe(false);
});

test('owning just the pistol, or 2 guns: no pick; old saves load; Reset Progress clears the pick', async ({ game: p }) => {
  // Only the pistol.
  await play(p);
  expect(await carried(p)).toEqual(['pistol']);
  // Owning 2 guns, you carry both (pistol first), whatever was saved.
  await withShop(p, { guns: ['pistol', 'whisk'], loadout: ['whisk'] });
  await play(p);
  await expect(p.locator('#loadoutPanel')).toBeHidden();
  expect(await carried(p)).toEqual(['pistol', 'whisk']);
  // An old save: one gun next to the pistol.
  await withShop(p, { guns: ['pistol', 'shotgun', 'whisk'], loadout: 'whisk' });
  expect(await carried(p)).toEqual(['pistol', 'whisk']);
  await menuClick(p, '#playBtn');
  expect(await picks(p)).toEqual(['pistol:1', 'shotgun:', 'whisk:2']);
  // An old save with no pick (null): the pistol is filled in, and you pick a second gun.
  await withShop(p, { guns: ['pistol', 'shotgun', 'whisk'], loadout: null });
  await menuClick(p, '#playBtn');
  expect(await picks(p)).toEqual(['pistol:1', 'shotgun:', 'whisk:']);
  await expect(p.locator('#loadoutStartBtn')).toBeDisabled();
  // Reset Progress: just the pistol again.
  await p.evaluate(() => window.game.resetProgress());
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1') || '{}').loadout ?? ['pistol'])).toEqual(['pistol']);
  expect(await carried(p)).toEqual(['pistol']);
});

test('an empty gun switches to the other one only if that one has something left', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
    g.enemies.clear();
    const out = {};
    // Shotgun empty, whisk has ammo: after the 0.5 s wait it switches to the whisk.
    g.guns.equip(['shotgun', 'whisk']); step(30);
    g.guns.carried[0].mag = 0; g.guns.carried[0].reserve = 0;
    step(20); out.soon = g.guns.active.id;
    step(30); out.later = g.guns.active.id;
    // Both empty: it stays put (the smack still works).
    g.guns.equip(['shotgun', 'whisk']); step(30);
    for (const c of g.guns.carried) { c.mag = 0; c.reserve = 0; }
    step(60); out.bothEmpty = g.guns.active.id;
    // The other gun is the Croissant: it always counts as having something.
    g.guns.equip(['shotgun', 'croissant']); step(30);
    g.guns.carried[0].mag = 0; g.guns.carried[0].reserve = 0;
    step(60); out.toCroissant = g.guns.active.id;
    return out;
  });
  expect(r).toEqual({ soon: 'shotgun', later: 'whisk', bothEmpty: 'shotgun', toCroissant: 'croissant' });
});
