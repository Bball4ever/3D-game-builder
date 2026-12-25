// Step 25 redo, R3: in Santa's Toy Shop the 14 enemies wear Christmas looks
// (simple look) and names. Same moves, sizes, warnings and numbers.
import fs from 'node:fs';
import { test, expect, setCustomLevels, openBuilder, freezeSim } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { enemyInfo, nameOf, bothNames, ENEMY_TYPES } from '../src/game/enemyInfo.js';

const L2 = fs.readFileSync(new URL('../src/levels/level2.txt', import.meta.url), 'utf8');
const asTheme = (theme, name) => L2.replace(/^name: .*$/m, `name: ${name}\ntheme: ${theme}`);
const LEVELS = [{ id: 'k', text: asTheme('kitchen', 'Skin Kitchen') }, { id: 'x', text: asTheme('christmas', 'Skin Toy Shop') }];

async function openCustom(p, name) {
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.evaluate((n) => {
    const row = [...document.querySelectorAll('#bMyList .b-row')].find((r) => r.textContent.includes(n));
    [...row.querySelectorAll('button')].find((x) => x.textContent === 'Play').click();
  }, name);
  await p.waitForTimeout(800);
}

test('enemy names and attack text in the Toy Shop: every enemy has its own Christmas name, numbers unchanged', () => {
  const names = ENEMY_TYPES.map((t) => nameOf(t, 'christmas'));
  expect(new Set(names).size).toBe(names.length); // all different
  for (const t of ENEMY_TYPES) expect(nameOf(t, 'christmas')).not.toBe(nameOf(t, 'kitchen'));
  expect(nameOf('moldyDough', 'christmas')).toBe('Coal Lump');
  expect(nameOf('moldyDough', 'kitchen')).toBe('Moldy Dough');
  expect(nameOf('moldyDough')).toBe('Moldy Dough');
  expect(enemyInfo('crumbSpitter', 'christmas').attack).toBe(`Acorns ${CONFIG.crumb.damage}`);
  expect(enemyInfo('sourdoughStarter', 'christmas').attack).toBe(`Makes Coal Lumps (${CONFIG.sourdoughStarter.maxAlive} at once)`);
  expect(enemyInfo('fortuneCookie', 'christmas').attack).toContain('Cracks into');
  expect(enemyInfo('iceCreamScoop', 'christmas').attack).toBe(`Snowball ${CONFIG.iceCreamScoop.damage} + slippery cocoa puddle`);
  expect(enemyInfo('crumbSpitter').attack).toBe(`Crumbs ${CONFIG.crumb.damage}`);
  // Health and speed are the same in both.
  for (const t of ENEMY_TYPES) {
    const [a, b] = [enemyInfo(t), enemyInfo(t, 'christmas')];
    expect([b.health, b.speed]).toEqual([a.health, a.speed]);
  }
  expect(bothNames('staleLoaf')).toBe('Stale Loaf / Toy Brick Golem');
});

const SPAWN = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie'];

/** Spawn one of each enemy near you and read their looks. */
const spawnAll = (p) =>
  p.evaluate((types) => {
    const g = window.game;
    g.run.screen = null;
    g.enemies.clear();
    const [x, y, z] = g.player.state.position;
    types.forEach((t, i) => g.enemies.spawn(t, [x + (i % 5) * 2 - 4, y, z - 6 - Math.floor(i / 5) * 2]));
    g.update(1 / 60);
    const color = (name) => g.scene.getMaterialByName(name)?.diffuseColor.asArray().map((v) => +v.toFixed(2));
    const byType = Object.fromEntries(g.enemies.list.map((e) => [e.type, e]));
    return {
      skin: g.enemies.skin,
      looks: g.enemies.list.map((e) => e.look),
      dough: color('doughMat'),
      jar: [color('jarMat'), g.scene.materials.filter((m) => m.name === 'jarMat').map((m) => m.alpha)],
      yeast: byType.yeastBomb.ownMat.diffuseColor.asArray().map((v) => +v.toFixed(2)),
      yeastOutline: byType.yeastBomb.root.getChildMeshes(false).some((m) => m.renderOutline),
      doughOutline: byType.moldyDough.root.getChildMeshes(false).some((m) => m.renderOutline),
      sizes: g.enemies.list.map((e) => [e.type, ...e.half.map((v) => +v.toFixed(3))]),
    };
  }, SPAWN);

test('Toy Shop enemies in the simple look: Christmas colors, outlines on the pale ones, the same sizes; the kitchen gets its colors back', async ({ game: p }) => {
  await p.evaluate(() => localStorage.setItem('3dgb.settings.v1', JSON.stringify({ graphics: 'simple' })));
  await setCustomLevels(p, LEVELS);
  await openCustom(p, 'Skin Kitchen');
  await freezeSim(p);
  const k = await spawnAll(p);
  await openCustom(p, 'Skin Toy Shop');
  await freezeSim(p);
  const x = await spawnAll(p);
  expect(k.skin).toBe('kitchen');
  expect(x.skin).toBe('christmas');
  expect(new Set(x.looks)).toEqual(new Set(['simple']));
  const XC = CONFIG.themes.christmas.enemyColors;
  expect(x.dough).toEqual(XC.doughMat);
  expect(x.yeast).toEqual(XC.yeastMat);
  expect(x.yeastOutline).toBe(true);
  expect(x.doughOutline).toBe(false);
  expect(x.sizes).toEqual(k.sizes); // same hit boxes
  expect(k.dough).toEqual([0.92, 0.83, 0.64]);
  expect(k.yeastOutline).toBe(false);
  await openCustom(p, 'Skin Kitchen');
  await freezeSim(p);
  const back = await spawnAll(p);
  expect(back.dough).toEqual(k.dough);
  expect(back.jar).toEqual(k.jar);
});

test("Toy Shop health bars use the Christmas name, and the Stats page and Sandbox list show both names", async ({ game: p }) => {
  await setCustomLevels(p, LEVELS);
  await openCustom(p, 'Skin Toy Shop');
  await freezeSim(p);
  const label = await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    g.enemies.clear();
    const [x, y, z] = g.player.state.position;
    g.enemies.spawn('staleLoaf', [x, y, z - 5]);
    const e = g.enemies.list[0];
    e.statsInfo = null;
    document.getElementById('showStats').checked = true;
    document.getElementById('showStats').dispatchEvent(new Event('change'));
    for (let i = 0; i < 3; i++) g.update(1 / 60);
    return e.statsInfo?.name;
  });
  expect(label).toBe('Toy Brick Golem');
  // The Sandbox's enemy list.
  const options = await p.evaluate(() => [...document.querySelectorAll('#sbEnemy option')].map((o) => o.textContent));
  expect(options).toContain('Moldy Dough / Coal Lump');
  expect(options.some((o) => o.startsWith('Sprinkle Swarm / Sleigh Bell Swarm'))).toBe(true);
});
