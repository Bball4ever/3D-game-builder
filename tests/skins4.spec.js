// Step 25 redo, R4: in Santa's Toy Shop the enemies' models are Christmas
// too: the kitchen shapes (so the same hit boxes and warnings) in Christmas
// colors with a few extra parts, and outlines on the pale ones.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openBuilder } from './helpers.js';

async function openCustom(p, name) {
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.evaluate((n) => {
    const row = [...document.querySelectorAll('#bMyList .b-row')].find((r) => r.querySelector('.b-name, b, strong')?.textContent.trim() === n || r.textContent.startsWith(n));
    [...row.querySelectorAll('button')].find((x) => x.textContent === 'Play').click();
  }, name);
  await p.waitForTimeout(800);
}

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const XMAS_ARENA = ARENA.replace(/^name: .*$/m, 'name: Toy Shop Arena\ntheme: christmas');
const TYPES = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkle', 'creamPuff', 'pretzelRoller', 'waffleGuard', 'sourdoughStarter', 'popcornKernel', 'cinnamonSwirl', 'iceCreamScoop', 'jellyBouncer', 'fortuneCookie', 'cookieShard'];

const measure = (p) =>
  p.evaluate((types) => {
    const g = window.game;
    const cc = (c, r) => [(c + 0.5) * 2, 0, -(r + 0.5) * 2];
    g.run.screen = null;
    g.enemies.clear();
    g.player.reset(cc(19, 13), 0);
    const out = { skin: g.enemies.skin };
    types.forEach((t, i) => {
      const e = g.enemies.spawn(t, cc(2 + (i % 5) * 4, 2 + Math.floor(i / 5) * 4), {});
      e.sightTimer = 1e9; // (stays asleep and in place, like the kitchen looks test)
      e.yaw = 0;
      for (const o of g.enemies.list) if (!o.awake) o.sightTimer = 1e9;
      g.update(1 / 60);
      e.root.computeWorldMatrix(true);
      const { min, max } = e.motion.getHierarchyBoundingVectors(true, (m) => m.isEnabled() && (m.isAnInstance || m.isVisible));
      const box = { min: e.pos.map((v, k) => v - e.half[k]), max: e.pos.map((v, k) => v + e.half[k]) };
      const size = e.half.map((h) => h * 2);
      const ax = ['x', 'y', 'z'];
      const meshes = e.motion.getChildMeshes(false);
      out[t] = {
        look: e.look,
        out: Math.max(...ax.map((a, k) => Math.max(box.min[k] - min[a], max[a] - box.max[k]) / size[k])),
        fill: Math.min(...ax.map((a, k) => (max[a] - min[a]) / size[k])),
        middle: Math.max(...ax.map((a, k) => Math.abs((min[a] + max[a]) / 2 - e.pos[k]) / size[k])),
        face: e.face,
        outline: meshes.some((m) => (m.sourceMesh ?? m).renderOutline), // (instances draw their template's outline)
        names: [...new Set(meshes.map((m) => (m.sourceMesh ?? m).name))],
      };
    });
    return out;
  }, TYPES);

test('Toy Shop models: every enemy fits its hit box, keeps its face, and the pale ones are outlined', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'arena', text: ARENA }, { id: 'xarena', text: XMAS_ARENA }]);
  await openCustom(p, 'Toy Shop Arena');
  await freezeSim(p);
  const r = await measure(p);
  expect(r.skin).toBe('christmas');
  for (const t of TYPES) {
    const m = r[t];
    expect(m.look, t).toBe('models');
    expect(m.out, `${t}: sticks out past its box`).toBeLessThanOrEqual(0.1);
    expect(m.fill, `${t}: fills its box`).toBeGreaterThanOrEqual(0.8);
    expect(m.middle, `${t}: its middle`).toBeLessThanOrEqual(0.1);
    expect(m.face, `${t}: a face`).toEqual({ eyes: 2, mouth: true });
  }
  expect(r.yeastBomb.outline).toBe(true);
  expect(r.creamPuff.outline).toBe(true);
  expect(r.moldyDough.outline).toBe(false);
  // The chimney is brick, not see-through glass.
  expect(r.sourdoughStarter.names.some((n) => n.includes(':glass'))).toBe(false);
});

test('Toy Shop models use Christmas colors, and the kitchen gets its own models back', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'arena', text: ARENA }, { id: 'xarena', text: XMAS_ARENA }]);
  const coalColor = () =>
    p.evaluate(() => {
      const g = window.game;
      g.run.screen = null;
      g.enemies.clear();
      g.enemies.spawn('moldyDough', [3, 0, -3]);
      g.update(1 / 60);
      return g.enemies.looks.recipes.moldyDough.colors.dough;
    });
  await openCustom(p, 'Toy Shop Arena');
  await freezeSim(p);
  expect(await coalColor()).toEqual([0.17, 0.17, 0.19]);
  await openCustom(p, 'Enemy Arena');
  await freezeSim(p);
  expect(await coalColor()).toEqual([0.92, 0.83, 0.64]);
  const leftovers = await p.evaluate(() => window.game.scene.meshes.filter((m) => m.renderOutline && !m.isDisposed()).length);
  expect(leftovers).toBe(0);
});
