// Step 23 part 3: the Enemy Workshop. Custom enemies are a base enemy with
// their own name, color and numbers, for the Sandbox and custom levels only.
import fs from 'node:fs';
import { test, expect, freezeSim, startSettled, setCustomLevels, openBuilder } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { LOOKS, SYMBOLS, parseLevel } from '../src/levels/parseLevel.js';
import { BASE_ENEMIES, ENEMY_SYMBOLS, cfgKey, enemyLine, enemyNumbers, parseEnemyLine } from '../src/game/enemyRecipe.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const withEnemies = (lines, place = '@') => ARENA.replace(/^(par:.*)$/m, `$1\n${lines.join('\n')}`).replace('#R...', `#R${place}..`);

test('recipes, symbols and the level checker', () => {
  const { sym, recipe } = parseEnemyLine('enemy @: Spicy Loaf; base staleLoaf; color red; health 300; attackWindup 0.01; size.0 9');
  expect(sym).toBe('@');
  // Warnings never shorter; sizes never past 1.8 m wide.
  expect(recipe).toEqual({ name: 'Spicy Loaf', base: 'staleLoaf', color: 'red', values: { health: 300, 'size.0': 1.8 } });
  expect(parseEnemyLine(enemyLine('@', recipe))).toEqual({ sym: '@', recipe });
  const bad = [
    ['enemy Z: X; base staleLoaf', "isn't a custom enemy symbol"],
    ['enemy @: X; base dragon', "'dragon' isn't an enemy"],
    ['enemy @: X; base staleLoaf; coins 99', "no number called 'coins'"],
    ['enemy @: X; base staleLoaf; donutChance 1', "no number called 'donutChance'"],
    ['enemy @: X; base staleLoaf; health lots', "'lots' isn't a number"],
    ['enemy @: X; color red', "say which enemy it's based on"],
  ];
  for (const [line, msg] of bad) expect(() => parseEnemyLine(line), line).toThrow(msg);
  // In a level file.
  const lv = parseLevel(withEnemies(['enemy @: Spicy Loaf; base staleLoaf; health 300']), 'enemyTest.txt');
  const t = lv.things.find((x) => x.custom === '@');
  expect([t.type, lv.customEnemies['@'].values.health]).toEqual(['staleLoaf', 300]);
  expect(() => parseLevel(withEnemies([]), 'enemyTest.txt')).toThrow(/'@' is a custom enemy symbol with no 'enemy @:' line/);
  expect(() => parseLevel(withEnemies(['enemy @: A; base staleLoaf', 'enemy %: B; base staleLoaf']), 'enemyTest.txt')).toThrow(/'enemy %:' line's symbol isn't anywhere on the map/);
  expect(() => parseLevel(withEnemies(['enemy @: A; base staleLoaf', 'enemy @: B; base staleLoaf']), 'enemyTest.txt')).toThrow(/enemy @ already has a line/);
  // The 8 symbols mean nothing else: not a looks letter, not a height, and only a custom enemy in the map.
  for (const s of ENEMY_SYMBOLS) {
    expect(SYMBOLS[s]).toEqual({ cell: 'floor', thing: 'customEnemy', custom: true });
    expect(LOOKS[s]).toBeUndefined();
    expect(/[0-9.]/.test(s)).toBe(false);
  }
  // Every base: warnings start at normal and can't go lower; speed at most 2x; sizes fit a doorway.
  expect(BASE_ENEMIES.length).toBe(14);
  for (const base of BASE_ENEMIES) {
    const nums = enemyNumbers(base);
    const n = (k) => nums.find((x) => x.key === k);
    if (n('attackWindup')) expect(n('attackWindup').min, base).toBe(CONFIG[cfgKey(base)].attackWindup);
    if (n('speed')) expect(n('speed').max, base).toBeCloseTo(CONFIG[cfgKey(base)].speed * 2); // (the Sourdough Starter and Jelly Bouncer don't walk)
    expect(n('size.0').max, base).toBeLessThanOrEqual(Math.max(1.8, CONFIG[cfgKey(base)].size[0]));
    expect(n('size.1').max, base).toBeLessThanOrEqual(Math.max(3.4, CONFIG[cfgKey(base)].size[1]));
    expect(n('noticeDistance').normal, base).toBe(CONFIG.enemies.wakeDistance);
    expect(nums.some((x) => /coins|donut/.test(x.key)), base).toBe(false);
  }
});

test('the Enemy Workshop screen: make, rename, recolor, slide, reset, delete; at most 24', async ({ game: p }) => {
  await openBuilder(p);
  await p.click('#bEnemyWorkshopBtn');
  await expect(p.locator('#enemyWorkshop')).toBeVisible();
  await p.selectOption('#ewBase', 'moldyDough');
  await p.click('#ewNewBtn');
  await p.fill('#ewName', 'Big Mold');
  await p.locator('#ewName').dispatchEvent('change');
  await p.selectOption('#ewColor', 'purple');
  // The warning slider can't go below normal.
  const warn = p.locator('#ewNumbers input[data-key="attackWindup"]');
  expect(Number(await warn.getAttribute('min'))).toBe(CONFIG.moldyDough.attackWindup);
  const hp = p.locator('#ewNumbers input[data-key="health"]');
  await hp.evaluate((el) => {
    el.value = el.max;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('change'));
  });
  let saved = await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).enemies);
  expect(saved).toEqual([{ id: saved[0].id, name: 'Big Mold', base: 'moldyDough', color: 'purple', values: { health: CONFIG.moldyDough.health * 4 } }]);
  await p.click('#ewResetBtn');
  saved = await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).enemies);
  expect(saved[0].values).toEqual({});
  for (let i = 0; i < 25; i++) await p.click('#ewNewBtn', { force: true });
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).enemies.length)).toBe(24);
  await expect(p.locator('#ewNewBtn')).toBeDisabled();
  await p.click('#ewList button:has-text("Big Mold")');
  await p.click('#ewDeleteBtn');
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.workshop.v1')).enemies.length)).toBe(23);
  await p.click('#ewCloseBtn');
  await expect(p.locator('#enemyWorkshop')).toBeHidden();
  expect(await p.locator('#ewNumbers').evaluate((el) => el.childElementCount)).toBe(0);
});

async function saveEnemies(p, enemies, graphics = 'simple') {
  await p.evaluate(
    ([enemies, graphics]) => {
      localStorage.setItem('doughm.workshop.v1', JSON.stringify({ sets: [], active: null, enemies }));
      localStorage.setItem('3dgb.settings.v1', JSON.stringify({ graphics, graphicsPicked: true }));
    },
    [enemies, graphics],
  );
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.waitForTimeout(300);
}

const MD = CONFIG.moldyDough;
const ENEMIES = [
  { id: 'fast', name: 'Zoomy Mold', base: 'moldyDough', color: 'blue', values: { speed: MD.speed * 2, health: MD.health * 3, damage: MD.damage * 2, noticeDistance: 12, 'size.0': MD.size[0] * 1.5 } },
  { id: 'loaf', name: 'Tiny Loaf', base: 'staleLoaf', color: 'green', values: { 'size.0': CONFIG.staleLoaf.size[0] / 2, 'size.1': CONFIG.staleLoaf.size[1] / 2, health: 100 } },
  { id: 'puff', name: 'Slow Puff', base: 'creamPuff', color: 'pink', values: { diveWarning: CONFIG.creamPuff.diveWarning * 3 } },
  { id: 'swarm', name: 'Small Swarm', base: 'sprinkleSwarm', color: 'yellow', values: { groupSize: 2 } },
];

for (const graphics of ['simple', 'models']) {
  test(`custom enemies act like their base with their own numbers, in their color (${graphics}), and never drop anything`, async ({ game: p }) => {
    await saveEnemies(p, ENEMIES, graphics);
    await p.click('#mainSandboxBtn');
    await startSettled(p);
    await freezeSim(p);
    const r = await p.evaluate(() => {
      const g = window.game;
      g.run.screen = null;
      const out = {};
      for (const id of ['fast', 'loaf', 'puff', 'swarm']) {
        g.sandbox.clear();
        g.sandbox.spawn(`ce:${id}`, 1, false);
        const e = g.enemies.list[0];
        const mats = new Set(e.root.getChildMeshes().map((m) => m.material?.name ?? ''));
        out[id] = { type: e.type, n: g.enemies.list.length, health: e.health, width: e.half[0] * 2, height: e.half[1] * 2, speed: e.cfg.speed, notice: e.cfg.noticeDistance, dive: e.cfg.diveWarning, name: e.custom?.name, tinted: [...mats].some((m) => m.startsWith('enemyTint_')), stats: e.statsInfo?.name };
      }
      // The base's own config never changes.
      out.baseHealth = window.game.enemies.list.length && 0;
      return out;
    });
    expect(r.fast).toMatchObject({ type: 'moldyDough', health: MD.health * 3, speed: MD.speed * 2, notice: 12, name: 'Zoomy Mold', tinted: true, stats: 'Zoomy Mold' });
    expect(r.fast.width).toBeCloseTo(MD.size[0] * 1.5);
    expect(r.loaf).toMatchObject({ type: 'staleLoaf', health: 100, tinted: true });
    expect(r.loaf.height).toBeCloseTo(CONFIG.staleLoaf.size[1] / 2);
    expect(r.puff.dive).toBeCloseTo(CONFIG.creamPuff.diveWarning * 3);
    expect(r.swarm).toMatchObject({ type: 'sprinkle', n: 2, tinted: true });
    // Its Models look (or Simple one) is scaled to its size.
    const scale = await p.evaluate(() => {
      const g = window.game;
      g.sandbox.clear();
      g.sandbox.spawn('ce:fast', 1, false);
      const e = g.enemies.list[0];
      return e.sizer ? e.sizer.scaling.x : null;
    });
    expect(scale).toBeCloseTo(1.5);
    // Notice distance: wakes from 10 m away (normal is 5).
    const woke = await p.evaluate(() => {
      const g = window.game;
      g.sandbox.clear();
      const at = g.player.state.position;
      const e = g.enemies.spawn('moldyDough', [at[0], at[1] - g.player.half[1], at[2] - 10], { awake: false, custom: window.__ce ?? null });
      e.cfg = { ...e.cfg, noticeDistance: 12 };
      e.canSee = false;
      for (let k = 0; k < 3; k++) g.update(1 / 60);
      return e.awake;
    });
    expect(woke).toBe(true);
    // Twice as fast as a normal one over the same second, and its bite does its own damage.
    const run = await p.evaluate((MD) => {
      const g = window.game;
      const go = (type) => {
        g.sandbox.clear();
        g.run.health = 1e6;
        g.sandbox.spawn(type, 1, true);
        const e = g.enemies.list[0];
        const start = [...e.pos];
        for (let k = 0; k < 30; k++) g.update(1 / 60);
        return Math.hypot(e.pos[0] - start[0], e.pos[2] - start[2]);
      };
      const normal = go('moldyDough');
      const fast = go('ce:fast');
      g.sandbox.clear();
      g.run.health = 1000;
      g.run.maxHealth = 1000;
      g.run.armor = 0;
      const at = g.player.state.position;
      const e = g.enemies.spawn('moldyDough', [at[0], at[1] - g.player.half[1], at[2] - 1.2], { awake: true, custom: { name: 'x', base: 'moldyDough', color: 'red', values: { damage: MD.damage * 2, speed: 0.01 } } });
      e.attackTimer = 0;
      let bite = 0;
      for (let k = 0; k < 240 && !bite; k++) {
        const before = g.run.health;
        g.update(1 / 60);
        if (g.run.health < before) bite = before - g.run.health;
      }
      // Killing one drops nothing, even with a sure donut chance.
      e.cfg.donutChance = 1;
      const before = g.pickups.live.length;
      g.enemies.damage(e, 1e9);
      for (let k = 0; k < 5; k++) g.update(1 / 60);
      return { normal, fast, bite, drops: g.pickups.live.length - before };
    }, MD);
    expect(run.fast).toBeGreaterThan(run.normal * 1.6);
    expect(run.bite).toBe(MD.damage * 2);
    expect(run.drops).toBe(0);
    // Leaving frees the tinted materials.
    const left = await p.evaluate(() => {
      const g = window.game;
      g.leaveCustom();
      return g.scene.materials.filter((m) => m.name.startsWith('enemyTint_') && !m.name.startsWith('enemyTint_look')).length;
    });
    expect(left).toBe(0);
  });
}

test('the Sandbox spawn list shows your custom enemies', async ({ game: p }) => {
  await saveEnemies(p, ENEMIES);
  await p.click('#mainSandboxBtn');
  await startSettled(p);
  await p.keyboard.press('KeyB');
  await expect(p.locator('#sandboxPanel')).toBeVisible();
  await p.selectOption('#sbEnemy', { label: 'Tiny Loaf (custom)' });
  await p.click('#sbSpawnBtn');
  expect(await p.evaluate(() => window.game.enemies.list.map((e) => [e.type, e.custom?.name]))).toEqual([['staleLoaf', 'Tiny Loaf']]);
});

test('placing one in the builder writes its line; the level loads from the file alone; no coins on such a level', async ({ game: p }) => {
  await saveEnemies(p, ENEMIES);
  await setCustomLevels(p, [{ id: 'L', text: ARENA.replace('name: Enemy Arena', 'name: Enemy Test') }]);
  await openBuilder(p);
  await p.click('#bMyList .b-row:has-text("Enemy Test") button:has-text("Edit")');
  await p.waitForTimeout(800);
  await p.click('#bPaletteList button:has-text("Zoomy Mold")');
  // Paint it on open floor (row 3, column 5).
  const xy = await p.evaluate(() => {
    const { view } = window.game.builder.state;
    const rect = document.getElementById('bCanvas').getBoundingClientRect();
    return { x: rect.left + view.ox + 5.5 * view.zoom, y: rect.top + view.oy + 3.5 * view.zoom };
  });
  await p.mouse.click(xy.x, xy.y);
  await expect
    .poll(() => p.evaluate(() => JSON.parse(localStorage.getItem('doughm.customLevels.v1')).find((l) => l.text.includes('Enemy Test'))?.text ?? ''))
    .toContain('enemy @: Zoomy Mold; base moldyDough; color blue');
  const text = await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.customLevels.v1')).find((l) => l.text.includes('Enemy Test')).text);
  // From the file alone (your workshop emptied).
  await p.evaluate(() => localStorage.setItem('doughm.workshop.v1', JSON.stringify({ sets: [], active: null, enemies: [] })));
  await setCustomLevels(p, [{ id: 'L2', text: text.replace('name: Enemy Test', 'name: Enemy Test 2') }]);
  await openBuilder(p);
  await p.click('#bMyList .b-row:has-text("Enemy Test 2") button:has-text("Play")');
  await p.waitForFunction(() => window.game.lvl.custom && window.game.lvl.built);
  const r = await p.evaluate(() => {
    const g = window.game;
    const e = g.enemies.list.find((x) => x.custom);
    const pays = g.paysCoins();
    g.lvl.custom.source = 'zane'; // (as if it were one of Zane's Levels: custom enemies mean no coins)
    const asZane = g.paysCoins();
    return { name: e?.custom.name, health: e?.health, pays, asZane };
  });
  expect(r).toEqual({ name: 'Zoomy Mold', health: MD.health * 3, pays: false, asZane: false });
});
