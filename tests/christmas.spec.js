// Step 25 (redo R5): World 3, Santa's Toy Shop. Its unlock (old saves too), the
// christmas theme, its looks-only props, Level 7, and no kitchen words in it.
import { test, expect, menuClick } from './helpers.js';
import { CONFIG } from '../src/config.js';
import fs from 'node:fs';
import { PARSE_OPTIONS } from '../src/config.js';
import { parseLevel } from '../src/levels/parseLevel.js';

// (The levels list is in level order, the same as the worlds' order.)
const FILES = CONFIG.worlds.flatMap((w) => w.levels);
const L7 = FILES.indexOf('level7.txt');
const LV7 = parseLevel(fs.readFileSync(new URL('../src/levels/level7.txt', import.meta.url), 'utf8'), 'level7.txt', PARSE_OPTIONS);
const lastOf = (w) => FILES.indexOf(CONFIG.worlds[w].levels.at(-1));

async function finishLevel(p, index) {
  await p.evaluate((i) => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(i);
    g.lvl.hasRecipe = true;
    g.lvl.built.exit.setOpen(true);
    g.enemies.clear();
    g.player.reset(g.lvl.built.exit.pos, 0);
    Object.defineProperty(g.input, 'enabled', { get: () => true, configurable: true }); // (as if the mouse were locked)
    g.lvl.nearExit = false; // (some levels start right by the exit)
    for (let k = 0; k < 5 && !g.run.screen; k++) g.update(1 / 60);
  }, index);
}

test('World 3 is after World 2, with Level 7', async ({ game: p }) => {
  expect(L7).toBe(6);
  expect(LV7).toMatchObject({ name: 'The Dollhouse Street', theme: 'christmas', par: { seconds: 200, bonus: 30 } });
  const worlds = await p.evaluate(() => window.game.worlds.map((w) => [w.number, w.name, w.levels]));
  expect(worlds[2]).toEqual([3, "Santa's Toy Shop", [L7]]);
});

test('beating World 2 opens World 3 (Next World goes there); its last level shows You Win', async ({ game: p }) => {
  await finishLevel(p, lastOf(1));
  await expect(p.locator('#worldDonePanel')).toBeVisible();
  await expect(p.locator('#worldDonePanel')).toContainText("World 3: Santa's Toy Shop");
  await menuClick(p, '#nextWorldBtn');
  await expect.poll(() => p.evaluate(() => window.game.lvl.index)).toBe(L7);
  await finishLevel(p, L7);
  await expect(p.locator('#winPanel')).toBeVisible();
});

test('old saves that beat World 2 see World 3 open; new ones and Reset Progress keep it locked', async ({ game: p }) => {
  const worldsRow = async () => {
    await p.reload();
    await p.waitForFunction(() => window.game?.update);
    await menuClick(p, '#worldsBtn');
    return p.locator('.world-row[data-world="2"]').innerText();
  };
  // A save from before World 3: World 2 beaten, 2 worlds unlocked.
  await p.evaluate(() => localStorage.setItem('doughm.progress.v2', JSON.stringify({ unlocked: 2, at: [0, 2], last: 1, cleared: [true, true] })));
  expect(await worldsRow()).not.toContain('Beat World 2');
  // World 2 not beaten yet: still locked.
  await p.evaluate(() => localStorage.setItem('doughm.progress.v2', JSON.stringify({ unlocked: 2, at: [0, 1], last: 1, cleared: [true, false] })));
  expect(await worldsRow()).toContain('Beat World 2 to unlock');
  // Reset Progress locks it again.
  await p.evaluate(() => localStorage.setItem('doughm.progress.v2', JSON.stringify({ unlocked: 3, at: [0, 0, 0], last: 2, cleared: [true, true, false] })));
  expect(await worldsRow()).not.toContain('Beat World 2');
  await p.evaluate(() => window.game.resetProgress());
  expect(await worldsRow()).toContain('Beat World 2 to unlock');
});

for (const graphics of ['simple', 'models']) {
  test(`Level 7 builds in the christmas theme with its props, which stay out of the way (${graphics})`, async ({ game: p }) => {
    await p.evaluate((g) => localStorage.setItem('3dgb.settings.v1', JSON.stringify({ graphics: g })), graphics);
    await p.reload();
    await p.waitForFunction(() => window.game?.update);
    const r = await p.evaluate((L7) => {
      const g = window.game;
      g.run.screen = null;
      g.startLevel(L7);
      const c = g.scene.clearColor;
      const decoMeshes = g.scene.meshes.filter((m) => m.material?.name?.startsWith('deco_'));
      return {
        sky: [c.r, c.g, c.b].map((v) => +v.toFixed(2)),
        spots: g.lvl.built.decorations,
        meshes: decoMeshes.length,
        pickable: decoMeshes.some((m) => m.isPickable),
        decoMaterials: new Set(decoMeshes.map((m) => m.material.name)).size,
        look: g.lvl.built.look,
      };
    }, L7);
    expect(r.sky).toEqual(CONFIG.themes.christmas.sky.map((v) => +v.toFixed(2)));
    expect(r.look).toBe(graphics);
    expect(r.spots.length).toBeGreaterThanOrEqual(8);
    expect(r.spots.length).toBeLessThanOrEqual(CONFIG.decorations.max);
    expect(new Set(r.spots.map((s) => s.kind))).toEqual(new Set(['present', 'soldier', 'tree', 'blocks']));
    // Merged per material: one mesh each, never pickable.
    expect(r.meshes).toBe(r.decoMaterials);
    expect(r.pickable).toBe(false);
    // Kitchen levels have none.
    const k = await p.evaluate(() => {
      const g = window.game;
      g.run.screen = null;
      g.startLevel(0);
      return [g.lvl.built.decorations.length, g.scene.meshes.filter((m) => m.material?.name?.startsWith('deco_')).length];
    });
    expect(k).toEqual([0, 0]);
  });
}

test('props are never on or next to anything you need, and never block a shot or a step', async ({ game: p }) => {
  const lv = LV7;
  const spots = await p.evaluate((L7) => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(L7);
    return g.lvl.built.decorations;
  }, L7);
  const things = new Set(lv.things.map((t) => `${t.col},${t.row}`));
  const near = (s, q) => Math.max(Math.abs(s.col - q.col), Math.abs(s.row - q.row));
  for (const s of spots) {
    expect(lv.cells[s.row][s.col], `${s.col},${s.row}`).toBe('floor');
    expect(things.has(`${s.col},${s.row}`)).toBe(false);
    for (const q of [lv.start, lv.exit, lv.recipe]) expect(near(s, q)).toBeGreaterThan(CONFIG.decorations.clearance);
    const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => lv.cells[s.row + dr]?.[s.col + dc]);
    expect(sides).toContain('wall');
    for (const n of sides) expect(['door', 'ladder', 'ramp', 'stairs', 'toaster', 'secret', 'mixer', 'cooker']).not.toContain(n);
  }
  // No colliders: nothing solid stands where a present, cane or tree is.
  const blocked = await p.evaluate(({ L7, CS }) => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(L7);
    const out = [];
    for (const s of g.lvl.built.decorations) {
      const x = (s.col + 0.5) * CS + s.side[1] * CS * 0.2;
      const z = -(s.row + 0.5) * CS - s.side[0] * CS * 0.2;
      const y = 0.3;
      if (g.lvl.built.colliders.some((c) => c.min && x > c.min[0] && x < c.max[0] && y > c.min[1] && y < c.max[1] && z > c.min[2] && z < c.max[2])) out.push(s);
    }
    return out;
  }, { L7, CS: CONFIG.level.cellSize });
  expect(blocked).toEqual([]);
});

// Words that mean the kitchen: none of them may show in the Christmas world.
const KITCHEN_WORDS = /recipe|donut|cherry|crumb|butter|flour|dough|sprinkle|cookie|kitchen|croissant|frosting|cinnamon|waffle|pretzel|popcorn|yeast|loaf|sourdough|ice cream|muffin|baguette|whisk/i;

test('Level 7 has no kitchen words: the HUD, banners, health bars and the You Win screen', async ({ game: p }) => {
  const seen = await p.evaluate((L7) => {
    const g = window.game;
    const out = [];
    const read = (what) => out.push([what, document.getElementById('hud').innerText]);
    g.run.screen = null;
    g.startLevel(L7);
    g.update(1 / 60);
    read('start');
    const pos = () => [...g.player.state.position];
    // Pickups: each one's banner.
    for (const kind of ['bomb', 'key_red', 'key_blue', 'key_yellow', 'donut', 'ammo']) {
      g.run.health = 50;
      const [x, y, z] = pos();
      g.pickups.spawn(kind, [x, y, z], { pop: false });
      for (let i = 0; i < 30; i++) g.update(1 / 60);
      read(kind);
    }
    // Health bars (Show stats) over each kind of enemy.
    document.getElementById('showStats').checked = true;
    document.getElementById('showStats').dispatchEvent(new Event('change'));
    const [x, y, z] = pos();
    for (const [i, t] of ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie', 'sprinkle'].entries()) {
      const e = g.enemies.spawn(t, [x + Math.sin(i) * 4, y, z + Math.cos(i) * 4], {});
      e.sightTimer = 1e9;
    }
    for (let i = 0; i < 3; i++) g.update(1 / 60);
    out.push(['stats', [...document.querySelectorAll('.stats-label, #statsLayer *')].map((n) => n.textContent).join(' | ')]);
    read('with enemies');
    return out;
  }, L7);
  for (const [what, text] of seen) expect(text, `${what}: ${text}`).not.toMatch(KITCHEN_WORDS);
  // The goal says Santa's list.
  expect(seen[0][1]).toContain("Santa's list");
  // Finishing it (the last level) shows You Win in Christmas words.
  await finishLevel(p, L7);
  await expect(p.locator('#winPanel')).toBeVisible();
  const win = await p.locator('#winPanel').innerText();
  expect(win).not.toMatch(KITCHEN_WORDS);
  expect(win).toContain("Santa's list");
});
