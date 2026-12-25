// Step 27 (audit A): the menu freeze, the restart question, the Builder's Help
// box, the You Win Shop button and the Fruitcake's hidden fruit.
import fs from 'node:fs';
import { test, expect, play, menuClick, startClick, openBuilder, setCustomLevels } from './helpers.js';

const L3 = fs.readFileSync(new URL('../src/levels/level3.txt', import.meta.url), 'utf8');
const shown = (p) => p.evaluate(() => [...document.querySelectorAll('#menu .panel')].filter((x) => !x.hidden).map((x) => x.id));

async function dieAndShop(p) {
  await play(p);
  await p.evaluate(() => window.game.damagePlayer(1e9));
  await menuClick(p, '#shopBtn');
  await menuClick(p, '#shopMainMenuBtn');
  await expect(p.locator('#leaveConfirm')).toBeVisible();
}
async function tryAgainWorks(p) {
  await expect(p.locator('#deathPanel')).toBeVisible();
  await startClick(p, '#tryAgainBtn');
  const r = await p.evaluate(() => ({ screen: window.game.run.screen, health: window.game.run.health }));
  expect(r.screen).toBe(null);
  expect(r.health).toBeGreaterThan(0);
}

test('the freeze: die, Shop, Main Menu, Cancel goes back to the Shop; Back, then Try Again plays', async ({ game: p }) => {
  await dieAndShop(p);
  await p.click('#leaveNoBtn');
  expect(await shown(p)).toEqual(['shopPanel']);
  await p.click('#shopBackBtn');
  await tryAgainWorks(p);
});

test('the freeze: die, Shop, Main Menu, then Resume shows the death screen (never a game that can\'t move)', async ({ game: p }) => {
  await dieAndShop(p);
  await p.click('#playBtn');
  await expect(p.locator('#leaveConfirm')).toBeHidden();
  await tryAgainWorks(p);
});

test('Restart this world asks first: Cancel stays, Leave goes back to the first level; Main Menu still asks about leaving', async ({ game: p }) => {
  await play(p);
  await p.evaluate(() => { const g = window.game; g.run.screen = null; g.startLevel(2); });
  await p.evaluate(() => document.exitPointerLock());
  await expect(p.locator('#restartBtn')).toBeVisible();
  await p.click('#restartBtn');
  await expect(p.locator('#leaveConfirm')).toBeVisible();
  await expect(p.locator('#leaveText')).toHaveText("Restart this world? You'll go back to its first level.");
  await p.click('#leaveNoBtn');
  await expect(p.locator('#leaveConfirm')).toBeHidden();
  expect(await p.evaluate(() => window.game.lvl.index)).toBe(2);
  // The Main Menu button asks its own question.
  await p.click('#pauseMainMenuBtn');
  await expect(p.locator('#leaveText')).toHaveText("Leave this level? You'll start it over next time.");
  await p.click('#leaveNoBtn');
  await p.click('#restartBtn');
  await p.click('#leaveYesBtn');
  await expect.poll(() => p.evaluate(() => window.game.lvl.index)).toBe(0);
  await expect(p.locator('#startPanel')).toBeVisible();
});

test('every Builder Help topic can be clicked (over the layer buttons) and opens its page without changing the map', async ({ game: p }) => {
  await p.setViewportSize({ width: 1100, height: 650 }); // (the layer bar used to sit on top of a topic at this size)
  await setCustomLevels(p, [{ id: 'x', text: L3.replace(/^name: .*$/m, 'name: Help Test') }]);
  await openBuilder(p);
  await p.evaluate(() => [...document.querySelector('#bMyList .b-row').querySelectorAll('button')].find((x) => x.textContent === 'Edit').click());
  await expect(p.locator('#bHelpBtn')).toBeVisible();
  const snapshot = () => p.evaluate(() => { const s = window.game.builder.state; return { model: JSON.stringify(s.model), undo: s.undo, layers: document.querySelectorAll('.b-layers .b-layer').length }; });
  const before = await snapshot();
  await p.click('#bHelpBtn');
  const topics = await p.locator('#bHelpTopics button').all();
  expect(topics.length).toBeGreaterThan(5);
  for (const b of topics) {
    await b.scrollIntoViewIfNeeded();
    const name = (await b.textContent()).trim();
    const box = await b.boundingBox();
    const onTop = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('#bHelpTopics') !== null, [box.x + box.width / 2, box.y + box.height / 2]);
    expect(onTop, `${name} is covered`).toBe(true);
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(p.locator('#bHelpTitle')).toHaveText(name);
  }
  await p.click('#bHelpClose');
  expect(await snapshot()).toEqual(before);
});

test('You Win has a Shop button, and the Shop\'s Back returns to You Win', async ({ game: p }) => {
  await play(p);
  await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(g.worlds.at(-1).levels.at(-1));
    g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    g.lvl.hasRecipe = true;
    g.lvl.built.exit.setOpen(true);
    g.enemies.clear();
    g.player.reset(g.lvl.built.exit.pos, 0);
    Object.defineProperty(g.input, 'enabled', { get: () => true, configurable: true });
    g.lvl.nearExit = false;
    for (let k = 0; k < 5 && !g.run.screen; k++) g.update(1 / 60);
  });
  await menuClick(p, '#winShopBtn');
  await expect(p.locator('#shopPanel')).toBeVisible();
  await p.click('#shopBackBtn');
  await expect(p.locator('#winPanel')).toBeVisible();
});

test('the Frozen Fruitcake has all 10 candied fruits, 2 of them on its back (none hidden in a comment)', () => {
  // (Read from the source with comments taken out: a comment hid 2 of them.)
  const src = fs.readFileSync(new URL('../src/game/bosses/fruitcake.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf('const FRUIT = ['), src.indexOf('];', src.indexOf('const FRUIT = [')));
  const FRUIT = [...block.replace(/\/\/[^\n]*/g, '').matchAll(/\[(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\]/g)].map((m) => m.slice(1).map(Number));
  expect(FRUIT.length).toBe(10);
  expect(FRUIT.filter(([, , z]) => z < 0 && Math.abs(z) > 0.5).length).toBe(2);
});
