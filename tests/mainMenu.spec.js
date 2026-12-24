// Step 21-1: the Main Menu. A Main Menu button (and the M key) from the pause
// menu, Shop, Settings, Stats, World Select and the Level Builder; leaving a
// level asks first and starts it over; the Level Builder and the Publisher
// Key live on the Main Menu side now, and nothing is lost by the move.
import { test, expect, setCustomLevels, openBuilder } from './helpers.js';

const visible = (p, id) => p.isVisible(`#${id}`);
const onMainMenu = async (p) => (await visible(p, 'startPanel')) && (await visible(p, 'mainBuilderBtn')) && (await p.textContent('#playBtn')) === 'Click to play';

/** Into the level with the mouse locked (Chrome can refuse a quick re-lock: then try again). */
async function lockIn(p) {
  for (let i = 0; i < 4; i++) {
    await p.click('#playBtn');
    const ok = await p
      .waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 2000 })
      .then(() => true)
      .catch(() => false);
    if (ok) return;
    await p.waitForTimeout(1200);
  }
  throw new Error('no mouse lock');
}

/** Esc: free the mouse, which brings up the pause menu. */
async function pause(p) {
  await p.evaluate(() => document.exitPointerLock());
  await expect(p.locator('#pauseMainMenuBtn')).toBeVisible();
}

test('the Main Menu has the Level Builder; Settings keeps only settings; the builder has the Publisher Key box', async ({ game: p }) => {
  expect(await onMainMenu(p)).toBe(true);
  await expect(p.locator('#pauseMainMenuBtn')).toBeHidden();
  await p.click('#settingsBtn');
  await expect(p.locator('#settingsPanel #builderBtn')).toHaveCount(0);
  await expect(p.locator('#settingsPanel #publisherKey')).toHaveCount(0);
  await expect(p.locator('#settingsPanel #resetProgressBtn')).toBeVisible();
  await expect(p.locator('#settingsPanel #bindingList')).toBeVisible();
  // Main Menu from Settings, Stats, World Select: straight back, no question.
  for (const [open, btn] of [['#settingsBtn', '#settingsMainMenuBtn'], ['#statsBtn', '#statsMainMenuBtn'], ['#worldsBtn', '#worldsMainMenuBtn']]) {
    if (!(await visible(p, open.slice(1)))) await p.click('#settingsMainMenuBtn');
    await p.click(open);
    await p.click(btn);
    expect(await onMainMenu(p)).toBe(true);
    await expect(p.locator('#leaveConfirm')).toBeHidden();
  }
  await openBuilder(p);
  await expect(p.locator('#builderMenu #publisherKey')).toBeVisible();
  await expect(p.locator('#publisherKey')).toHaveAttribute('type', 'password');
  // The builder menu's button goes to the Main Menu, not Settings.
  await p.click('#bMenuBackBtn');
  expect(await onMainMenu(p)).toBe(true);
});

test('a saved Publisher Key and saved levels are still there after the move', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'kept', text: 'name: Kept Level\n#####\n#P.R#\n#E###\n' }]);
  await p.evaluate(() => localStorage.setItem('doughm.publisherKey.v1', 'github_pat_test'));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await openBuilder(p);
  await expect(p.locator('#bMyList')).toContainText('Kept Level');
  await expect(p.locator('#keySaved')).toBeVisible(); // "Key saved." with Forget Key
  await expect(p.locator('#keyEntry')).toBeHidden();
  expect(await p.evaluate(() => localStorage.getItem('doughm.publisherKey.v1'))).toBe('github_pat_test');
});

test('leaving a level asks first; Cancel keeps it; Leave starts it over with your coins kept and nothing unlocked', async ({ game: p }) => {
  await lockIn(p);
  const before = await p.evaluate(() => {
    const g = window.game;
    const enemies = g.enemies.list.length;
    // Kill one enemy and take note of where things stand.
    const e = g.enemies.list.find((x) => !x.dead);
    g.enemies.damage?.(e, 1e6);
    if (!e.dead) { e.health = 0; e.dead = true; }
    g.lvl.deadIds.add(e.id);
    return { coins: JSON.parse(localStorage.getItem('doughm.coins.v1') ?? '0'), progress: localStorage.getItem('doughm.progress.v2'), enemies, index: g.lvl.index };
  });
  await pause(p);
  // Not on the pause menu: the Level Builder (you leave the level first).
  await expect(p.locator('#mainBuilderBtn')).toBeHidden();
  await p.click('#pauseMainMenuBtn');
  await expect(p.locator('#leaveConfirm')).toBeVisible();
  await expect(p.locator('#leaveConfirm')).toContainText('Leave this level?');
  await p.click('#leaveNoBtn');
  await expect(p.locator('#leaveConfirm')).toBeHidden();
  expect(await p.textContent('#playBtn')).toBe('Resume');
  expect(await p.evaluate(() => window.game.lvl.deadIds.size)).toBe(1); // still the same level
  // Main Menu from Settings in the middle of a level asks too.
  await p.click('#settingsBtn');
  await p.click('#settingsMainMenuBtn');
  await expect(p.locator('#leaveConfirm')).toBeVisible();
  await p.click('#leaveYesBtn');
  expect(await onMainMenu(p)).toBe(true);
  const after = await p.evaluate(() => {
    const g = window.game;
    return { coins: JSON.parse(localStorage.getItem('doughm.coins.v1') ?? '0'), progress: localStorage.getItem('doughm.progress.v2'), enemies: g.enemies.list.filter((e) => !e.dead).length, dead: g.lvl.deadIds.size, index: g.lvl.index, time: g.lvl.time };
  });
  expect(after.index).toBe(before.index);
  expect(after.dead).toBe(0); // started over: every enemy is back
  expect(after.enemies).toBe(before.enemies);
  expect(after.time).toBe(0);
  expect(after.coins).toEqual(before.coins);
  expect(after.progress).toBe(before.progress); // nothing unlocked or marked done
  // Play goes into the fresh level.
  await lockIn(p);
  expect(await p.evaluate(() => window.game.lvl.deadIds.size)).toBe(0);
});

test('the M key: asks in a level, goes straight back from a menu, can be rebound, and is ignored while typing', async ({ game: p }) => {
  await lockIn(p);
  await p.keyboard.press('m');
  await expect(p.locator('#leaveConfirm')).toBeVisible();
  await p.click('#leaveNoBtn');
  // From Settings when not in a level: straight to the Main Menu.
  await p.click('#pauseMainMenuBtn');
  await p.click('#leaveYesBtn');
  await p.click('#settingsBtn');
  await p.keyboard.press('m');
  expect(await onMainMenu(p)).toBe(true);
  // Rebind it to K: M does nothing now, K works.
  await p.click('#settingsBtn');
  await p.click('button[data-action=mainMenu]');
  await p.keyboard.press('k');
  await expect(p.locator('button[data-action=mainMenu]')).toHaveText('K');
  await p.keyboard.press('m');
  await expect(p.locator('#settingsPanel')).toBeVisible();
  await p.keyboard.press('k');
  expect(await onMainMenu(p)).toBe(true);
  // In the builder, typing a name with the key in it doesn't leave.
  await openBuilder(p);
  await p.click('#bNewBtn');
  await p.waitForTimeout(500);
  await p.fill('#bName', '');
  await p.click('#bName');
  await p.keyboard.type('kitchen');
  await expect(p.locator('#builderEditor')).toBeVisible();
  expect(await p.inputValue('#bName')).toBe('kitchen');
});

test('the Level Builder leaves straight away when everything is saved, and asks when something is not', async ({ game: p }) => {
  await openBuilder(p);
  await p.click('#bNewBtn');
  await p.waitForTimeout(500);
  await p.fill('#bName', 'Saved As I Go');
  // Saved after every change: Main Menu leaves at once.
  await p.click('#bMainMenuBtn');
  expect(await onMainMenu(p)).toBe(true);
  expect(await p.evaluate(() => localStorage.getItem('doughm.customLevels.v1'))).toContain('Saved As I Go');
  // Pasted map text that hasn't been loaded: it asks.
  await openBuilder(p);
  await p.click('#bMyList .b-row:has-text("Saved As I Go") button:has-text("Edit")');
  await p.waitForTimeout(500);
  await p.click('#bPasteBtn');
  await p.fill('#bPasteText', 'name: Not Loaded\n#####\n#P.R#\n#E###\n');
  // (The paste box sits over the top bar: use the key, from outside the text box.)
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press('m');
  await expect(p.locator('#bLeaveBox')).toBeVisible();
  await expect(p.locator('#bLeaveText')).toContainText("hasn't been loaded");
  await p.click('#bLeaveNo');
  await expect(p.locator('#builderEditor')).toBeVisible();
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press('m');
  await expect(p.locator('#bLeaveBox')).toBeVisible();
  await p.click('#bLeaveYes');
  expect(await onMainMenu(p)).toBe(true);
});

test('the gift pick has no Main Menu button, and the M key leaves it alone', async ({ game: p }) => {
  await lockIn(p);
  // A Secret Stash gift right where you stand: picking it up opens the free pick.
  await p.evaluate(() => {
    const g = window.game;
    const at = g.player.state.position;
    g.pickups.spawn('gift', [at[0], at[1], at[2]], { id: 'test|gift' });
  });
  await p.waitForFunction(() => window.game.run.screen === 'gift', null, { timeout: 5000 });
  await p.waitForTimeout(300);
  await expect(p.locator('#shopPanel')).toBeVisible();
  await expect(p.locator('#shopMainMenuBtn')).toBeHidden();
  await p.keyboard.press('m');
  await expect(p.locator('#shopPanel')).toBeVisible();
  await expect(p.locator('#leaveConfirm')).toBeHidden();
});
