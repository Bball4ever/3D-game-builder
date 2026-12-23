// Step 17: coins from custom levels. Zane's Levels pay like a main level
// (enemy drops and the par bonus; no secret stash coins); levels you build
// yourself still pay nothing, even when they're a copy of one of Zane's.
import { readFileSync } from 'node:fs';
import { test, expect, setCustomLevels, startClick } from './helpers.js';
import { CONFIG } from '../src/config.js';

const ZANE = 'level 5 Karis'; // a Zane's Level with a par bonus (2 coins)
const TEXT = readFileSync(new URL('../src/levels/custom/level-5-karis.txt', import.meta.url), 'utf8');

/** Open the Level Builder and press Play on a level in a list ('#bZaneList' or '#bMyList'). */
async function playFrom(p, list, name) {
  await p.click('#settingsBtn');
  await p.click('#builderBtn');
  await p.waitForTimeout(300);
  await p.click(`${list} .b-row:has-text("${name}") button:has-text("Play")`);
  await p.waitForFunction(() => window.game.lvl.custom);
  await p.waitForTimeout(700);
}

/** Kill every enemy, then walk over every coin. Returns { dropped, picked, total, levelCoins }. */
const farm = (p) => p.evaluate(() => {
  const g = window.game;
  g.engine.stopRenderLoop();
  g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
  const total0 = Number(localStorage.getItem('doughm.coins.v1') ?? 0);
  for (const e of [...g.enemies.list]) g.enemies.damage(e, 1e9);
  for (let i = 0; i < 40; i++) g.update(1 / 60);
  const coins = g.pickups.live.filter((x) => x.kind === 'coin');
  const dropped = coins.length;
  g.run.health = 1e6;
  for (const c of coins) {
    g.player.reset([c.pos[0], c.pos[1] - 0.2, c.pos[2]], 0);
    for (let i = 0; i < 30; i++) g.update(1 / 60);
  }
  const total = Number(localStorage.getItem('doughm.coins.v1') ?? 0);
  return { dropped, picked: total - total0, levelCoins: g.lvl.coins };
});

test("Zane's Levels pay: drops, keeping them when you die, and the par bonus", async ({ game: p }) => {
  expect(CONFIG.customCoins).toEqual({ zane: true, mine: false });
  const progress0 = await p.evaluate(() => JSON.stringify(window.game.progress ?? null));
  await playFrom(p, '#bZaneList', ZANE);
  expect(await p.evaluate(() => window.game.lvl.custom.source)).toBe('zane');
  const r = await farm(p);
  expect(r.dropped).toBeGreaterThan(0);
  expect(r.picked).toBeGreaterThan(r.dropped / 2); // (some land where the walk-over misses them)
  expect(r.levelCoins).toBe(r.picked);

  // Die: the death screen shows the coins, and you keep them.
  await p.evaluate(() => { const g = window.game; g.run.armor = 0; g.damagePlayer(1e9); for (let i = 0; i < 5; i++) g.update(1 / 60); });
  await expect(p.locator('#deathPanel')).toBeVisible();
  await expect(p.locator('#deathLevelCoins')).toBeVisible();
  await expect(p.locator('#deathLevelCoins')).toHaveText(String(r.picked));
  await expect(p.locator('#deathTotalCoins')).toHaveText(await p.evaluate(() => localStorage.getItem('doughm.coins.v1')));
  await expect(p.locator('#shopBtn')).toBeHidden();
  await p.screenshot({ path: 'test-results/custom-coins-death.png' });

  // Finish under par: +2 bonus on the Complete screen, and no level progress.
  await startClick(p, '#tryAgainBtn');
  const before = Number(await p.evaluate(() => localStorage.getItem('doughm.coins.v1')));
  await p.evaluate(() => {
    const g = window.game;
    g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    g.lvl.time = 10;
    g.lvl.hasRecipe = true;
    g.lvl.built.exit.setOpen(true);
    g.enemies.clear();
    g.player.reset(g.lvl.built.exit.pos, 0);
    for (let i = 0; i < 10; i++) g.update(1 / 60);
  });
  await expect(p.locator('#customDonePanel')).toBeVisible();
  await expect(p.locator('#customDoneBonus')).toHaveText('+2');
  await expect(p.locator('#customDoneLevelCoins')).toBeVisible();
  await expect(p.locator('#customDoneTotalCoins')).toHaveText(String(before + 2));
  await expect(p.locator('#customDoneNoCoins')).toBeHidden();
  expect(Number(await p.evaluate(() => localStorage.getItem('doughm.coins.v1')))).toBe(before + 2);
  expect(await p.evaluate(() => JSON.stringify(window.game.progress ?? null))).toBe(progress0);
  await p.screenshot({ path: 'test-results/custom-coins-zane-complete.png' });
});

test('your own levels pay nothing, even a copy of a Zane level', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'copy', text: TEXT.replace(/^name:.*$/m, 'name: My Copy') }]);
  await playFrom(p, '#bMyList', 'My Copy');
  expect(await p.evaluate(() => window.game.lvl.custom.source)).toBe('mine');
  const r = await farm(p);
  expect(r).toMatchObject({ dropped: 0, picked: 0, levelCoins: 0 });

  await p.evaluate(() => { const g = window.game; g.run.armor = 0; g.damagePlayer(1e9); for (let i = 0; i < 5; i++) g.update(1 / 60); });
  await expect(p.locator('#deathPanel')).toBeVisible();
  await expect(p.locator('#deathLevelCoins')).toBeHidden();
  await startClick(p, '#tryAgainBtn');
  await p.evaluate(() => {
    const g = window.game;
    g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    g.lvl.time = 10;
    g.lvl.hasRecipe = true;
    g.lvl.built.exit.setOpen(true);
    g.enemies.clear();
    g.player.reset(g.lvl.built.exit.pos, 0);
    for (let i = 0; i < 10; i++) g.update(1 / 60);
  });
  await expect(p.locator('#customDonePanel')).toBeVisible();
  await expect(p.locator('#customDoneNoCoins')).toBeVisible();
  await expect(p.locator('#customDoneBonus')).toBeHidden();
  expect(Number(await p.evaluate(() => localStorage.getItem('doughm.coins.v1') ?? 0))).toBe(0);
  await p.screenshot({ path: 'test-results/custom-coins-mine-complete.png' });
});
