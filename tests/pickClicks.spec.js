// The Pick 2 guns screen, clicked the way a player does: a real mouse click on
// the middle of each button (after checking nothing covers it), without
// dropping a gun first. From every way to reach it: Play on the Main Menu,
// Next Level, World Select, Next World, Play Again, a custom level and a
// custom level's Play Again.
import { test, expect, startSettled, setCustomLevels, openCustom } from './helpers.js';
import fs from 'node:fs';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const OWNED = ['pistol', 'shotgun', 'whisk', 'sniper'];

/** Wait for the mouse to be free and the menu up, check nothing covers the button, then click its middle. */
async function realClick(p, selector) {
  await expect.poll(() => p.evaluate(() => document.pointerLockElement === null && !document.getElementById('menu').classList.contains('hidden'))).toBe(true);
  const el = p.locator(selector);
  await expect(el).toBeVisible();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const onTop = await el.evaluate((btn, [x, y]) => {
    const top = document.elementFromPoint(x, y);
    return top === btn || btn.contains(top) ? 'button' : `${top?.tagName}#${top?.id}.${top?.className}`;
  }, [x, y]);
  expect(onTop, `what is on top of ${selector}`).toBe('button');
  await p.mouse.click(x, y);
}
/** The pick screen's slots, like ['pistol', 'shotgun'] (null for an empty one). */
const slots = (p) =>
  p.$$eval('#loadoutList button', (bs) => {
    const out = [null, null];
    for (const b of bs) {
      const n = b.querySelector('.slot').textContent;
      if (n) out[Number(n) - 1] = b.dataset.gun;
    }
    return out;
  });
const carried = (p) => p.evaluate(() => window.game.guns.carried.map((c) => c.id));
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1')).loadout);

/** On the pick screen: click a gun that isn't picked, check it took slot 2, press Start and check you carry it. */
async function pickNewAndStart(p) {
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  const [one, two] = await slots(p);
  expect(one && two, 'both slots filled in').toBeTruthy();
  const fresh = OWNED.find((g) => g !== one && g !== two);
  await realClick(p, `#loadoutList button[data-gun=${fresh}]`);
  expect(await slots(p)).toEqual([one, fresh]);
  await realClick(p, '#loadoutStartBtn');
  await startSettled(p);
  expect(await carried(p)).toEqual([one, fresh]);
  expect(await saved(p)).toEqual([one, fresh]);
}
/** Beat the level you're on (open exit, recipe in hand). */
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
async function load(p) {
  await p.evaluate((guns) => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns, loadout: ['pistol', 'shotgun'] })), OWNED);
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
}

test('Play on the Main Menu: a click on a new gun takes slot 2, and Start carries it', async ({ game: p }) => {
  await load(p);
  await realClick(p, '#playBtn');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  expect(await slots(p)).toEqual(['pistol', 'shotgun']);
  await realClick(p, '#loadoutList button[data-gun=whisk]');
  expect(await slots(p)).toEqual(['pistol', 'whisk']);
  await realClick(p, '#loadoutList button[data-gun=sniper]');
  expect(await slots(p)).toEqual(['pistol', 'sniper']);
  await expect(p.locator('#loadoutStartBtn')).toBeEnabled();
  // Dropping slot 1 leaves it empty (the sniper keeps key 2); the next gun goes into key 1.
  await realClick(p, '#loadoutList button[data-gun=pistol]');
  expect(await slots(p)).toEqual([null, 'sniper']);
  await expect(p.locator('#loadoutStartBtn')).toBeDisabled();
  await realClick(p, '#loadoutList button[data-gun=whisk]');
  expect(await slots(p)).toEqual(['whisk', 'sniper']);
  await realClick(p, '#loadoutStartBtn');
  await startSettled(p);
  expect(await carried(p)).toEqual(['whisk', 'sniper']);
  expect(await saved(p)).toEqual(['whisk', 'sniper']);
});

// (Each way in is its own test: all of them in one test ran close to the
// 2-minute test limit on GitHub's slower machines.)
test('Next Level: the same clicks work', async ({ game: p }) => {
  await load(p);
  await realClick(p, '#playBtn');
  await pickNewAndStart(p);
  await finish(p);
  await realClick(p, '#nextLevelBtn');
  await pickNewAndStart(p);
  expect(await p.evaluate(() => window.game.lvl.index)).toBe(1);
});

test("World Select's Play: the same clicks work", async ({ game: p }) => {
  test.setTimeout(240_000); // (a long trip through several level starts: GitHub's CPU-only graphics take up to ~20 s each)
  await load(p);
  await realClick(p, '#playBtn');
  await pickNewAndStart(p);
  await p.evaluate(() => document.exitPointerLock());
  await realClick(p, '#pauseMainMenuBtn');
  await realClick(p, '#leaveYesBtn');
  await realClick(p, '#worldsBtn');
  await realClick(p, '.world-row[data-world="0"] button');
  await pickNewAndStart(p);
});

test('Next World, on World Cleared (World 1\'s last level): the same clicks work', async ({ game: p }) => {
  test.setTimeout(240_000); // (a long trip through several level starts: GitHub's CPU-only graphics take up to ~20 s each)
  await load(p);
  await realClick(p, '#playBtn');
  await pickNewAndStart(p);
  await p.evaluate(() => window.game.startLevel(2));
  await finish(p);
  await realClick(p, '#nextWorldBtn');
  await pickNewAndStart(p);
  expect(await p.evaluate(() => window.game.lvl.index)).toBe(3);
});

test('Play Again, on the win screen (the last level): the same clicks work', async ({ game: p }) => {
  await load(p);
  await realClick(p, '#playBtn');
  await pickNewAndStart(p);
  await p.evaluate(() => window.game.startLevel(window.game.worlds.at(-1).levels.at(-1))); // (the last level of the last world)
  await finish(p);
  await realClick(p, '#playAgainBtn');
  await pickNewAndStart(p);
  expect(await p.evaluate(() => window.game.lvl.index)).toBe(0);
});

test("a custom level and its Play Again: the same clicks work", async ({ game: p }) => {
  await load(p);
  await setCustomLevels(p, [{ id: 'arena', text: ARENA }]);
  await openCustom(p, 'Enemy Arena');
  await pickNewAndStart(p);
  expect(await p.evaluate(() => Boolean(window.game.lvl.custom))).toBe(true);
  await finish(p);
  await realClick(p, '#customAgainBtn');
  await pickNewAndStart(p);
  expect(await p.evaluate(() => Boolean(window.game.lvl.custom))).toBe(true);
});

test("if the mouse won't lock after Start, the Main Menu shows, and Play locks it without picking again", async ({ game: p }) => {
  await load(p);
  await realClick(p, '#playBtn');
  await realClick(p, '#loadoutList button[data-gun=whisk]');
  // Chrome refuses to lock for about a second after Esc: make it refuse now.
  await p.evaluate(() => {
    const c = window.game.engine.getRenderingCanvas();
    c.__lock = c.requestPointerLock;
    c.requestPointerLock = () => Promise.reject(new Error('too soon'));
  });
  await realClick(p, '#loadoutStartBtn');
  await expect(p.locator('#startPanel')).toBeVisible();
  await expect(p.locator('#lockHint')).toBeVisible();
  await expect(p.locator('#loadoutPanel')).toBeHidden();
  expect(await carried(p)).toEqual(['pistol', 'whisk']);
  // The browser is ready again: Play just plays.
  await p.evaluate(() => {
    const c = window.game.engine.getRenderingCanvas();
    c.requestPointerLock = c.__lock;
  });
  await realClick(p, '#playBtn');
  await startSettled(p);
  await expect(p.locator('#loadoutPanel')).toBeHidden();
  expect(await carried(p)).toEqual(['pistol', 'whisk']);
});

test("if the browser never answers the mouse lock (no lock, no error), the hint still shows", async ({ game: p }) => {
  await p.evaluate(() => {
    const c = window.game.engine.getRenderingCanvas();
    c.requestPointerLock = () => new Promise(() => {}); // (headless Chrome sometimes does this)
  });
  await p.click('#playBtn');
  await expect(p.locator('#lockHint')).toBeVisible({ timeout: 5000 });
  await expect(p.locator('#startPanel')).toBeVisible();
});
