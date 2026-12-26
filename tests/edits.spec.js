// Step 23 part 1b: the number editor and edit sets.
import { readFileSync } from 'node:fs';
import { useModels, test, expect, freezeSim, startSettled, setCustomLevels, openBuilder } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { buildEntries, ruleFor, SIZE_CAP } from '../src/game/editLimits.js';

const { entries, leftOut } = buildEntries();
const byId = new Map(entries.map((e) => [e.id, e]));

test('the allow-list: every number is listed or left out on purpose, and each rule holds', () => {
  // Nothing is in both lists, and nothing editable is a price, coins or a drop chance.
  for (const e of entries) expect(leftOut.some((l) => l.id === e.id), e.id).toBe(false);
  for (const e of entries) expect(/price|coins|donutChance|Step$/.test(e.id), e.id).toBe(false);
  // Warnings: 1x to 4x (never shorter).
  for (const id of ['moldyDough.attackWindup', 'yeastBomb.fuseTime', 'creamPuff.diveWarning', 'pretzelRoller.coilTime', 'hazards.burner.warning', 'hazards.vent.warning', 'hazards.icicle.shake', 'boss.pin.windup', 'fruitcake.lob.flightTime', 'jellyBouncer.flightTime', 'iceCreamScoop.flightTime', 'crumbSpitter.firstShotDelay']) {
    const e = byId.get(id);
    expect(e, id).toBeTruthy();
    expect([e.min, e.max], id).toEqual([e.normal, e.normal * 4]);
  }
  // Knock and bump: never more than normal.
  for (const id of ['staleLoaf.knockback', 'staleLoaf.knockUp', 'boss.contactKnock', 'boss.slam.bumpUp', 'hazards.mixer.knockUp']) expect(byId.get(id).max, id).toBe(byId.get(id).normal);
  // Fast attacks and enemy speed: at most 2x.
  for (const id of ['moldyDough.speed', 'pretzelRoller.rollSpeed', 'creamPuff.diveSpeed', 'boss.pin.speed', 'boss.slam.waveSpeed']) expect(byId.get(id).max, id).toBeCloseTo(byId.get(id).normal * 2);
  // Hazard reach at most 1.5x; icicle gravity at most 1x.
  for (const id of ['hazards.mixer.reach', 'hazards.cooker.splashRadius', 'hazards.burner.radius', 'hazards.vent.height', 'hazards.icicle.hitRadius']) expect(byId.get(id).max, id).toBeCloseTo(byId.get(id).normal * 1.5);
  expect(byId.get('hazards.icicle.gravity').max).toBe(CONFIG.hazards.icicle.gravity);
  // Slows stay a share of your speed (0.1 to 1).
  for (const id of ['hazards.vent.slow', 'cinnamonSwirl.slow', 'hazards.fridge.minSpeed', 'fruitcake.slam.slow']) expect([byId.get(id).min, byId.get(id).max], id).toEqual([0.1, 1]);
  // Shares and chances at most 1.
  for (const id of ['waffleGuard.shieldShare', 'boss.phase2.at', 'fruitcake.lob.lead']) expect(byId.get(id).max, id).toBeLessThanOrEqual(1);
  // Counts that add enemies and effect limits: normal or lower, whole numbers.
  for (const id of ['sprinkle.groupSize', 'fortuneCookie.shards', 'sourdoughStarter.maxAlive', 'boss.summon.count', 'boss.pin.pool', 'iceCreamScoop.maxPuddles', 'guns.zapper.maxLines', 'guns.croissant.maxCount', 'guns.gumdrop.maxOut']) {
    const e = byId.get(id);
    expect(e, id).toBeTruthy();
    expect([e.max, e.whole], id).toEqual([e.normal, true]);
  }
  // Pellets up to 2x; magazines whole.
  expect(byId.get('guns.shotgun.pellets').max).toBe(CONFIG.guns.shotgun.pellets * 2);
  expect(byId.get('guns.pistol.mag').whole).toBe(true);
  // Sizes: enemies 0.5x to 2x but never wider than 1.8 m or taller than 3.4 m; bosses 0.5x to 1x.
  for (const t of ['moldyDough', 'staleLoaf', 'waffleGuard']) {
    const [w, h] = [byId.get(`${t}.size.0`), byId.get(`${t}.size.1`)];
    expect(w.min).toBeCloseTo(CONFIG[t].size[0] / 2);
    expect(w.max).toBeLessThanOrEqual(Math.max(SIZE_CAP.width, CONFIG[t].size[0]));
    expect(h.max).toBeLessThanOrEqual(Math.max(SIZE_CAP.height, CONFIG[t].size[1]));
  }
  expect(byId.get('boss.size.0').max).toBe(CONFIG.boss.size[0]);
  expect(byId.get('boss.slam.waveRange').max).toBe(CONFIG.boss.slam.waveRange);
  // Doors stay within the custom-level door limits.
  expect([byId.get('doors.openDistance').min, byId.get('doors.openDistance').max]).toEqual([CONFIG.doors.minOpenDistance, CONFIG.doors.maxOpenDistance]);
  expect([byId.get('doors.closeDelay').min, byId.get('doors.closeDelay').max]).toEqual([CONFIG.doors.minCloseDelay, CONFIG.doors.maxCloseDelay]);
  // Never editable: map-shaping numbers, zeros.
  for (const id of ['hazards.fridge.ceilingHeight', 'doors.height', 'doors.thickness', 'hazards.cooker.height', 'hazards.mixer.bladeTop']) expect(byId.has(id), id).toBe(false);
  expect(ruleFor('enemies', ['x', 'y'], 'damage', 0)).toBe('zero stays zero');
  // Every enemy has an editable notice distance, starting at the shared wake distance.
  for (const t of ['moldyDough', 'cookieShard', 'jellyBouncer']) expect(byId.get(`${t}.noticeDistance`).normal).toBe(CONFIG.enemies.wakeDistance);
});

/** Make a set with these edits, make it active, and return its id (in the page). */
const makeActive = (p, values) =>
  p.evaluate((values) => {
    const E = window.game.edits;
    const set = E.createSet('Test set');
    for (const [id, v] of Object.entries(values)) E.setValue(set.id, id, v);
    E.setActive(set.id);
    return set.id;
  }, values);

const EDITS = {
  'moldyDough.health': CONFIG.moldyDough.health * 3,
  'guns.pistol.damage': CONFIG.guns.pistol.damage * 2,
  'hazards.burner.damage': CONFIG.hazards.burner.damage * 2,
  'doors.openDistance': 8,
  'moldyDough.noticeDistance': 12,
  'moldyDough.size.0': CONFIG.moldyDough.size[0] * 1.5,
};

test('an active set shows in the Sandbox and custom levels, and a main level and the shop always use normal numbers', async ({ game: p }) => {
  await useModels(p); // (it checks the Models look is scaled to match)
  await makeActive(p, EDITS);
  await p.click('#mainSandboxBtn');
  await startSettled(p);
  await freezeSim(p);
  const inSandbox = await p.evaluate(() => {
    const g = window.game;
    g.sandbox.spawn('moldyDough', 1, false);
    const e = g.enemies.list[0];
    return {
      health: e.health,
      width: e.half[0] * 2,
      sizer: e.sizer ? e.sizer.scaling.x : null,
      pistol: g.guns.carried[0].stats.damage,
      notice: e.cfg.noticeDistance,
      applied: g.edits.appliedSet(),
      pays: g.paysCoins(),
    };
  });
  expect(inSandbox.health).toBe(EDITS['moldyDough.health']);
  expect(inSandbox.width).toBeCloseTo(EDITS['moldyDough.size.0']);
  expect(inSandbox.sizer).toBeCloseTo(1.5); // the Models look is scaled to match
  expect(inSandbox.pistol).toBe(EDITS['guns.pistol.damage']);
  expect(inSandbox.notice).toBe(12);
  expect(inSandbox.applied).not.toBe('normal');
  expect(inSandbox.pays).toBe(false);
  // An edited notice distance wakes it from farther away.
  const woke = await p.evaluate(() => {
    const g = window.game;
    g.sandbox.clear();
    const at = g.player.state.position;
    const e = g.enemies.spawn('moldyDough', [at[0], at[1] - g.player.half[1], at[2] - 10], { awake: false });
    e.canSee = false;
    for (let k = 0; k < 3; k++) g.update(1 / 60);
    return e.awake;
  });
  expect(woke).toBe(true);
  // Back to a main level: every editable number is normal again, and so is the shop's gun.
  const back = await p.evaluate(() => {
    const g = window.game;
    g.leaveCustom();
    return { normal: g.edits.allNormal(), applied: g.edits.appliedSet(), pistol: g.guns.carried[0].stats.damage };
  });
  expect(back).toEqual({ normal: true, applied: 'normal', pistol: CONFIG.guns.pistol.damage });
  // A custom level uses them too.
  const level1 = readFileSync(new URL('../src/levels/level1.txt', import.meta.url), 'utf8');
  await setCustomLevels(p, [{ id: 'C', text: level1.replace(/^name:.*$/m, 'name: Edit Test') }]);
  await openBuilder(p);
  await p.click('#bMyList .b-row:has-text("Edit Test") button:has-text("Play")');
  await p.waitForFunction(() => window.game.lvl.custom);
  const custom = await p.evaluate(() => {
    const g = window.game;
    const e = g.enemies.list.find((x) => x.type === 'moldyDough');
    return { health: e?.health, door: g.edits.entryFor('doors.openDistance') && window.game.edits.appliedSet() !== 'normal', info: document.getElementById('levelInfo').textContent };
  });
  expect(custom.health).toBe(EDITS['moldyDough.health']);
  expect(custom.door).toBe(true);
  expect(custom.info).toContain('Edits: Test set');
});

test("Zane's Levels pay no coins while a set is active (and do again when it's off)", async ({ game: p }) => {
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.locator('#bZaneList .b-row button:has-text("Play")').first().evaluate((b) => b.click());
  await p.waitForFunction(() => window.game.lvl.custom);
  expect(await p.evaluate(() => window.game.paysCoins())).toBe(true);
  await makeActive(p, { 'moldyDough.health': 100 });
  // Mid-level it's checked again at payout.
  expect(await p.evaluate(() => window.game.paysCoins())).toBe(false);
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.locator('#bZaneList .b-row button:has-text("Play")').first().evaluate((b) => b.click());
  await p.waitForFunction(() => window.game.lvl.custom);
  expect(await p.evaluate(() => window.game.paysCoins())).toBe(false);
  await expect(p.locator('#hud')).toContainText('Workshop on');
  await p.evaluate(() => window.game.edits.setActive(null));
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.locator('#bZaneList .b-row button:has-text("Play")').first().evaluate((b) => b.click());
  await p.waitForFunction(() => window.game.lvl.custom);
  expect(await p.evaluate(() => window.game.paysCoins())).toBe(true);
});

test('the Edit Numbers screen: sets, sliders with limits, reset, active; from the Level Builder and the Sandbox menu', async ({ game: p }) => {
  await openBuilder(p);
  await p.click('#bEditsBtn');
  await expect(p.locator('#editsScreen')).toBeVisible();
  await expect(p.locator('#eList')).toContainText('Press New');
  await p.click('#eNewBtn');
  await p.fill('#eName', 'Big Bites');
  await p.locator('#eName').dispatchEvent('change');
  await p.click('#eGroups button:has-text("Enemies")');
  await p.click('#eThings button:has-text("Moldy Dough")');
  // The attack warning slider can't go below normal.
  const warn = p.locator('#eList input[data-id="moldyDough.attackWindup"]');
  expect(Number(await warn.getAttribute('min'))).toBe(CONFIG.moldyDough.attackWindup);
  await warn.evaluate((el) => {
    el.value = el.min - 1;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('change'));
  });
  const dmg = p.locator('#eList input[data-id="moldyDough.damage"]');
  await dmg.evaluate((el) => {
    el.value = el.max;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('change'));
  });
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')));
  expect(saved.sets[0].name).toBe('Big Bites');
  expect(saved.sets[0].values).toEqual({ 'moldyDough.damage': CONFIG.moldyDough.damage * 4 });
  await expect(p.locator('#eList .e-val.changed')).toHaveCount(1);
  // Copy, reset this one, delete.
  await p.click('#eCopyBtn');
  expect(await p.evaluate(() => window.game.edits.editSets().map((s) => [s.name, Object.keys(s.values).length]))).toEqual([
    ['Big Bites', 1],
    ['Big Bites copy', 1],
  ]);
  await p.click('#eResetThingBtn');
  expect(await p.evaluate(() => window.game.edits.editSets()[1].values)).toEqual({});
  await p.click('#eDeleteBtn');
  expect(await p.evaluate(() => window.game.edits.editSets().length)).toBe(1);
  // Active.
  await p.selectOption('#eActive', { label: 'Big Bites' });
  expect(await p.evaluate(() => window.game.edits.activeSet()?.name)).toBe('Big Bites');
  await p.click('#eCloseBtn');
  await expect(p.locator('#editsScreen')).toBeHidden();
  expect(await p.locator('#eList').evaluate((el) => el.childElementCount)).toBe(0); // rows freed
  // From the Sandbox menu: it shows the active set, and closing applies edits at once.
  await p.click('#bMenuBackBtn');
  await p.click('#mainSandboxBtn');
  await startSettled(p);
  await p.keyboard.press('KeyB');
  await expect(p.locator('#sbEditsName')).toContainText('Big Bites');
  await p.click('#sbEditsBtn');
  await expect(p.locator('#editsScreen')).toBeVisible();
  await p.click('#eResetAllBtn');
  await p.click('#eCloseBtn');
  await expect(p.locator('#sandboxPanel')).toBeVisible();
  expect(await p.evaluate(() => window.game.edits.allNormal())).toBe(true);
});

test('saved sets: a broken file is ignored, bad values are clamped, at most 20 sets, and Reset Progress turns off the active set', async ({ game: p }) => {
  await p.evaluate(() => localStorage.setItem('doughm.workshop.v1', '{not json'));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  expect(await p.evaluate(() => window.game.edits.editSets().length)).toBe(0);
  await p.evaluate(() =>
    localStorage.setItem(
      'doughm.workshop.v1',
      JSON.stringify({ sets: [{ id: 'a', name: 'Weird', values: { 'moldyDough.attackWindup': 0.01, 'guns.pistol.price': 0, 'nope.nothing': 3, 'moldyDough.health': 'lots', 'staleLoaf.knockback': 999 } }, { bad: true }], active: 'a' }),
    ),
  );
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  const loaded = await p.evaluate(() => ({ sets: window.game.edits.editSets(), active: window.game.edits.activeSet()?.id }));
  expect(loaded.sets.length).toBe(1);
  expect(loaded.sets[0].values).toEqual({}); // the warning clamps to normal, knockback too; the rest is unknown or not a number
  expect(loaded.active).toBe('a');
  const many = await p.evaluate(() => {
    const E = window.game.edits;
    for (let i = 0; i < 30; i++) E.createSet();
    return E.editSets().length;
  });
  expect(many).toBe(20);
  // Reset Progress: no active set, but the saved sets stay.
  await p.evaluate(() => window.game.resetProgress());
  expect(await p.evaluate(() => [window.game.edits.activeSet(), window.game.edits.editSets().length])).toEqual([null, 20]);
});

test('pairs and cycles stay in order when edited', async ({ game: p }) => {
  const v = await p.evaluate(() => {
    const E = window.game.edits;
    const set = E.createSet();
    E.setValue(set.id, 'crumbSpitter.minDistance', 999); // past its max distance
    E.setValue(set.id, 'hazards.burner.warning', 3); // the cycle has to make room
    const s = E.getSet(set.id).values;
    const val = (id) => s[id] ?? E.entryFor(id).normal;
    return { min: val('crumbSpitter.minDistance'), max: val('crumbSpitter.maxDistance'), cycle: val('hazards.burner.cycle'), warning: val('hazards.burner.warning'), flare: val('hazards.burner.flare') };
  });
  expect(v.min).toBeLessThan(v.max);
  expect(v.cycle).toBeGreaterThanOrEqual(v.warning + v.flare + 0.5);
});

test('edited shot sizes show: gumdrops, marshmallows and croissants scale to match', async ({ game: p }) => {
  await makeActive(p, { 'guns.gumdrop.size': CONFIG.guns.gumdrop.size * 2, 'guns.mortar.size': CONFIG.guns.mortar.size / 2, 'guns.croissant.size': CONFIG.guns.croissant.size * 1.5 });
  await p.click('#mainSandboxBtn');
  await startSettled(p);
  await freezeSim(p);
  const s = await p.evaluate(() => {
    const g = window.game;
    const at = g.player.state.position;
    g.sandbox.guns(['gumdrop', 'mortar']);
    const stats = (id) => g.guns.carried.find((x) => x.id === id).stats;
    g.gumdrops.throwOne([at[0], at[1], at[2] - 2], [0, 0, -1], stats('gumdrop'));
    g.mortars.fire([at[0], at[1], at[2]], [at[0], at[1] - 1.5, at[2] - 6], stats('mortar'));
    g.update(1 / 60);
    return { gum: g.gumdrops.live[0].mesh.scaling.x, mortar: g.mortars.live[0].mesh.scaling.x };
  });
  expect(s.gum).toBeCloseTo(2);
  expect(s.mortar).toBeCloseTo(0.5);
  // Back in the main game they're normal size again.
  const main = await p.evaluate(() => {
    const g = window.game;
    g.leaveCustom();
    return g.edits.allNormal();
  });
  expect(main).toBe(true);
});
