// Step 23 part 2: the Gun Workshop. Custom guns are a base gun with their own
// name, color and numbers, for the Sandbox and custom levels only.
import fs from 'node:fs';
import { test, expect, freezeSim, startSettled, setCustomLevels, openBuilder } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { parseLevel } from '../src/levels/parseLevel.js';
import { BASE_GUNS, gunNumbers, gunLine, parseGunLine } from '../src/game/gunRecipe.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const P = CONFIG.guns.pistol;
const withGuns = (lines, text = ARENA) => text.replace(/^(par:.*)$/m, `$1\n${lines.join('\n')}`);

test('recipes and the level checker: unknown bases, colors and numbers are errors; out-of-range numbers are clamped; 4 per level', () => {
  const g = parseGunLine(' Spicy Popper; base pistol; color red; damage 30; fireInterval 0.01');
  expect(g).toEqual({ name: 'Spicy Popper', base: 'pistol', color: 'red', values: { damage: 30, fireInterval: gunNumbers('pistol').find((n) => n.key === 'fireInterval').min } });
  expect(parseGunLine(gunLine(g).slice(4))).toEqual(g); // writes and reads back the same
  const bad = [
    ['Zap; base laser', "'laser' isn't a gun"],
    ['Zap; base pistol; color plaid', "'plaid' isn't a color"],
    ['Zap; base pistol; price 0', "no number called 'price'"],
    ['Zap; base pistol; damage lots', "'lots' isn't a number"],
    ['Zap; damage 30', 'put the base first'],
    ['Zap; color red', "say which gun it's based on"],
    ['; base pistol', 'give the gun a name'],
  ];
  for (const [line, msg] of bad) expect(() => parseGunLine(line), line).toThrow(msg);
  // In a level file: the error names the line; five guns is too many.
  expect(() => parseLevel(withGuns(['gun: Zap; base laser']), 'gunTest.txt')).toThrow(/gunTest.txt, line 3: 'laser' isn't a gun/);
  const five = Array.from({ length: 5 }, (_, i) => `gun: G${i}; base pistol`);
  expect(() => parseLevel(withGuns(five), 'gunTest.txt')).toThrow(/at most 4 custom guns/);
  const lv = parseLevel(withGuns(five.slice(0, 4)), 'gunTest.txt');
  expect(lv.customGuns.map((x) => x.name)).toEqual(['G0', 'G1', 'G2', 'G3']);
  // Every base has numbers to change; the croissant has no magazine slider (its count is its own limit).
  for (const base of BASE_GUNS()) expect(gunNumbers(base).length, base).toBeGreaterThan(4);
  expect(gunNumbers('croissant').some((n) => n.key === 'mag')).toBe(false);
  expect(BASE_GUNS().length).toBe(12);
});

test('the Gun Workshop screen: make, rename, recolor, slide, reset, delete; at most 12', async ({ game: p }) => {
  await openBuilder(p);
  await p.click('#bGunWorkshopBtn');
  await expect(p.locator('#gunWorkshop')).toBeVisible();
  await expect(p.locator('#gwNumbers')).toContainText('press New gun');
  await p.selectOption('#gwBase', 'shotgun');
  await p.click('#gwNewBtn');
  await p.fill('#gwName', 'Big Sprinkles');
  await p.locator('#gwName').dispatchEvent('change');
  await p.selectOption('#gwColor', 'blue');
  const pellets = p.locator('#gwNumbers input[data-key="pellets"]');
  await pellets.evaluate((el) => {
    el.value = 999;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('change'));
  });
  let saved = await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).guns);
  expect(saved).toEqual([{ id: saved[0].id, name: 'Big Sprinkles', base: 'shotgun', color: 'blue', values: { pellets: CONFIG.guns.shotgun.pellets * 2 } }]);
  await expect(p.locator('#gwNumbers .e-val.changed')).toHaveCount(1);
  await p.click('#gwResetBtn');
  saved = await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).guns);
  expect(saved[0].values).toEqual({});
  // At most 12.
  for (let i = 0; i < 13; i++) await p.click('#gwNewBtn', { force: true });
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).guns.length)).toBe(12);
  await expect(p.locator('#gwNewBtn')).toBeDisabled();
  await p.click('#gwList button:has-text("Big Sprinkles")');
  await p.click('#gwDeleteBtn');
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).guns.length)).toBe(11);
  await p.click('#gwCloseBtn');
  await expect(p.locator('#gunWorkshop')).toBeHidden();
  expect(await p.locator('#gwNumbers').evaluate((el) => el.childElementCount)).toBe(0); // rows freed
});

/** Save custom guns straight into the workshop (as the screen would) and reload. */
async function saveGuns(p, guns) {
  await p.evaluate((guns) => localStorage.setItem('doughm.workshop.v1', JSON.stringify({ sets: [], active: null, guns })), guns);
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.waitForTimeout(300);
}

test('every base plays like itself with the custom numbers, in its color, with no upgrades', async ({ game: p }) => {
  const guns = BASE_GUNS().map((base, i) => {
    const values = { damage: CONFIG.guns[base].damage * 2 };
    return { id: `t${i}`, name: `Test ${base}`, base, color: 'green', values };
  });
  // (12 at most: the pistol's test gun is the fast roll.)
  guns[BASE_GUNS().indexOf('pistol')] = { id: 'fast', name: 'Fast Roll', base: 'pistol', color: 'purple', values: { fireInterval: P.fireInterval / 2, mag: P.mag * 2, reloadTime: P.reloadTime * 2, damage: P.damage * 3 } };
  const tested = BASE_GUNS().filter((b) => b !== 'pistol');
  await saveGuns(p, guns);
  // Owned pistol upgrades don't carry over to a custom pistol.
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('doughm.shop.v1') ?? '{}');
    localStorage.setItem('doughm.shop.v1', JSON.stringify({ ...s, gunUpgrades: { pistol: { damage: 3 } } }));
  });
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#mainSandboxBtn');
  await startSettled(p);
  await freezeSim(p);
  const out = await p.evaluate((ids) => {
    const g = window.game;
    const res = {};
    for (const id of ids) {
      g.sandbox.guns(['pistol', `ws:${id}`]);
      const c = g.guns.carried[1];
      res[id] = { key: c.stats.key, base: c.stats.id, damage: c.stats.damage, name: c.stats.name, custom: c.stats.custom };
    }
    return res;
  }, tested.map((b) => `t${BASE_GUNS().indexOf(b)}`));
  tested.forEach((base) => {
    const i = BASE_GUNS().indexOf(base);
    const r = out[`t${i}`];
    expect(r, base).toEqual({ key: `ws:t${i}`, base, damage: CONFIG.guns[base].damage * 2, name: `Test ${base}`, custom: true });
  });
  // The fast roll: fire rate, magazine and reload all its own; its look is purple.
  const fire = await p.evaluate(() => {
    const g = window.game;
    g.sandbox.guns(['ws:fast', 'pistol']);
    const gun = g.guns.carried[0];
    let shots = 0;
    let t = 0;
    while (gun.mag > 0 && t < 10) {
      if (g.guns.tick(1 / 60, true, true)) shots++; // (the pistol isn't automatic: click every frame)
      t += 1 / 60;
    }
    const emptyAt = t;
    let reload = 0;
    while (gun.reloadLeft > 0 && reload < 10) {
      g.guns.tick(1 / 60, false, false);
      reload += 1 / 60;
    }
    const root = g.scene.getTransformNodeByName('gun_ws:fast');
    const mats = new Set(root.getChildMeshes().map((m) => m.material?.name));
    return { shots, emptyAt, reload, mag: gun.stats.mag, mats: [...mats], afterReload: gun.mag };
  });
  expect(fire.mag).toBe(P.mag * 2);
  expect(fire.shots).toBe(P.mag * 2);
  // Clicking every frame: one shot every fireInterval (to within a frame per shot).
  expect(fire.emptyAt).toBeLessThan((P.mag * 2) * (P.fireInterval / 2 + 1 / 60) + 0.05);
  expect(fire.reload).toBeCloseTo(P.reloadTime * 2, 1);
  expect(fire.afterReload).toBe(P.mag * 2);
  expect(fire.mats.some((m) => /gunTint_(simple|look):purple/.test(m))).toBe(true);
  // A hit does the custom damage.
  const hit = await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    g.sandbox.clear();
    g.sandbox.spawn('moldyDough', 1, true);
    const e = g.enemies.list[0];
    e.cfg = { ...e.cfg, speed: 0, damage: 0, attackRange: 0 };
    e.health = 1000;
    const a = g.player.aim().origin;
    const d = e.pos.map((v, i) => v - a[i]);
    const L = Math.hypot(...d);
    g.shots.spawn(a, d.map((v) => v / L), g.guns.carried[0].stats, a);
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    return 1000 - e.health;
  });
  expect(hit).toBe(P.damage * 3 * CONFIG.centerHits.centerDamage); // (aimed at its middle: the center bonus, on the custom damage)
  // Leaving the Sandbox frees the custom gun's model and colors.
  const left = await p.evaluate(() => {
    const g = window.game;
    g.leaveCustom();
    return [g.scene.getTransformNodeByName('gun_ws:fast'), g.scene.materials.filter((m) => m.name.startsWith('gunTint_')).length, g.guns.carried.some((c) => c.stats.custom)];
  });
  expect(left).toEqual([null, 0, false]);
});

test('the Sandbox gun lists show your custom guns', async ({ game: p }) => {
  await saveGuns(p, [{ id: 'a', name: 'Lemon Lobber', base: 'mortar', color: 'yellow', values: {} }]);
  await p.click('#mainSandboxBtn');
  await startSettled(p);
  await p.keyboard.press('KeyB');
  await expect(p.locator('#sandboxPanel')).toBeVisible();
  expect(await p.locator('#sbGun2 option').count()).toBe(13);
  await p.selectOption('#sbGun2', { label: 'Lemon Lobber (custom)' });
  await p.click('#sbGunsBtn');
  expect(await p.evaluate(() => window.game.guns.carried.map((c) => [c.id, c.stats.id]))).toEqual([
    ['pistol', 'pistol'],
    ['ws:a', 'mortar'],
  ]);
  // Changing it in the workshop shows at once.
  await p.click('#sbGunWorkshopBtn');
  await p.selectOption('#gwColor', 'teal');
  await p.click('#gwCloseBtn');
  expect(await p.evaluate(() => window.game.scene.materials.some((m) => m.name === 'gunTint_simple:teal' || m.name === 'gunTint_look:teal'))).toBe(true);
});

test("a level's custom guns: added in Level settings, written into the file, picked at the start (never saved as your pick), never in the shop or the main game", async ({ game: p }) => {
  await saveGuns(p, [{ id: 'a', name: 'Spicy Popper', base: 'pistol', color: 'red', values: { damage: 30 } }]);
  await setCustomLevels(p, [{ id: 'L', text: ARENA.replace('name: Enemy Arena', 'name: Gun Test') }]);
  await openBuilder(p);
  await p.click('#bMyList .b-row:has-text("Gun Test") button:has-text("Edit")');
  await p.waitForTimeout(800);
  await p.selectOption('#bAddGun', { label: 'Spicy Popper' });
  await expect(p.locator('#bGunChips')).toContainText('Spicy Popper');
  // Saved in the level: delete it from the workshop and the level still has it.
  await p.evaluate(() => localStorage.setItem('doughm.workshop.v1', JSON.stringify({ sets: [], active: null, guns: [] })));
  await expect
    .poll(() => p.evaluate(() => JSON.parse(localStorage.getItem('doughm.customLevels.v1')).find((l) => l.text.includes('Gun Test'))?.text ?? ''))
    .toContain('gun: Spicy Popper; base pistol; color red; damage 30');
  const shopBefore = await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1') ?? 'null')?.loadout ?? null);
  // Play it: the pick shows the level's gun.
  await p.click('#bTestBtn');
  await expect(p.locator('#loadoutList button.custom-gun')).toHaveText('Spicy Popper (custom)');
  await p.click('#loadoutList button:has-text("Spicy Popper")');
  if (await p.locator('#loadoutStartBtn').isDisabled()) await p.click('#loadoutList button:has-text("Pistol")');
  await p.locator('#loadoutStartBtn').evaluate((b) => b.click());
  await p.waitForFunction(() => window.game.lvl.custom && window.game.lvl.built);
  const carried = await p.evaluate(() => window.game.guns.carried.map((c) => [c.id, c.stats.damage]));
  expect(carried).toContainEqual(['lv:0', 30]);
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1') ?? 'null')?.loadout ?? null)).toEqual(shopBefore);
  // Back to the main game: no custom gun, and the shop never lists one.
  const main = await p.evaluate(() => {
    const g = window.game;
    g.leaveCustom();
    return g.guns.carried.map((c) => c.id);
  });
  expect(main.every((id) => CONFIG.guns[id]?.name)).toBe(true);
  expect(await p.evaluate(() => document.getElementById('shopPanel').textContent.includes('Spicy Popper'))).toBe(false);
});

test("Zane's Levels pay no coins while you carry a custom gun", async ({ game: p }) => {
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.locator('#bZaneList .b-row button:has-text("Play")').first().evaluate((b) => b.click());
  await p.waitForFunction(() => window.game.lvl.custom);
  const r = await p.evaluate(() => {
    const g = window.game;
    const before = g.paysCoins();
    const keep = g.lvl.loadout;
    g.lvl.loadout = ['pistol', 'lv:0'];
    const carrying = g.paysCoins();
    g.lvl.loadout = keep;
    return [before, carrying];
  });
  expect(r).toEqual([true, false]);
});
