// Step 25 redo, R1: world skins. A level with `theme: christmas` (Santa's
// Toy Shop) shows Christmas pieces instead of kitchen ones, with the same
// sizes and colliders, and its looks are thrown away when you leave it.
import fs from 'node:fs';
import { test, expect, setCustomLevels, openBuilder } from './helpers.js';

// Open a custom level by pressing its row's button (a click can land on the
// row above it in the list).
async function openCustom(p, name, button = 'Play') {
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.evaluate(([n, b]) => {
    const row = [...document.querySelectorAll('#bMyList .b-row')].find((r) => r.textContent.includes(n));
    [...row.querySelectorAll('button')].find((x) => x.textContent === b).click();
  }, [name, button]);
  await p.waitForTimeout(button === 'Play' ? 700 : 1500);
}
import { CONFIG } from '../src/config.js';
import { skinEntry, skinOf } from '../src/game/skins.js';

// Level 2 has butter blocks, flour, tin cans, a cereal box, a mixer, pressure
// cookers, toaster pads, ladders, ramps and stairs.
const L2 = fs.readFileSync(new URL('../src/levels/level2.txt', import.meta.url), 'utf8');
const asTheme = (theme, name) => L2.replace(/^name: .*$/m, `name: ${name}\ntheme: ${theme}`);
const KITCHEN = asTheme('kitchen', 'Skin Kitchen');
const XMAS = asTheme('christmas', 'Skin Toy Shop');

test('skins: the kitchen has no skin; the Toy Shop renames pieces and looks, keeping every other tip', () => {
  expect(skinOf('kitchen')).toBeNull();
  expect(skinOf('freezer')).toBeNull();
  const butter = { sym: '=', name: 'Butter block', tip: 'x' };
  expect(skinEntry('pieces', butter, 'kitchen')).toBe(butter);
  expect(skinEntry('pieces', butter, 'christmas').name).toBe('Wrapping table');
  expect(skinEntry('pieces', { sym: 'L', name: 'Ladder', tip: 'keep me' }, 'christmas')).toEqual({ sym: 'L', name: 'Peppermint ladder', tip: 'keep me' });
  expect(skinEntry('looks', { sym: 's', name: 'Stove', tip: '' }, 'christmas').name).toBe('Fireplace');
  expect(skinEntry('pieces', { sym: 'm', name: 'Moldy Dough', tip: '' }, 'christmas').name).toBe('Moldy Dough'); // (enemies come in R3)
  expect(CONFIG.themes.christmas.skinned).toBe(true);
});

async function levelInfo(p) {
  return p.evaluate(() => {
    const g = window.game;
    const b = g.lvl.built;
    const names = new Set(g.scene.meshes.filter((m) => !m.isDisposed()).map((m) => m.name));
    return {
      colliders: b.colliders.map((c) => [...c.min, ...c.max].map((v) => +v.toFixed(3)).join(',')).sort(),
      ladders: b.ladders.length,
      cookers: b.cookers?.length ?? null,
      has: ['fireworkCrate', 'cookerPot', 'crateLid', 'cookerLid'].filter((n) => names.has(n)),
      butterColor: g.scene.materials.filter((m) => m.name === 'butterMat').map((m) => m.diffuseColor.asArray().map((v) => +v.toFixed(2)).join(',')),
      sky: g.scene.clearColor.asArray().slice(0, 3).map((v) => +v.toFixed(2)),
    };
  });
}

test('the Toy Shop builds the same level with Christmas pieces: identical colliders and ladders, a firework crate for each pressure cooker', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'k', text: KITCHEN }, { id: 'x', text: XMAS }]);
  await openCustom(p, 'Skin Kitchen');
  const k = await levelInfo(p);
  await openCustom(p, 'Skin Toy Shop');
  const x = await levelInfo(p);
  expect(x.colliders).toEqual(k.colliders); // nothing plays differently
  expect(x.ladders).toBe(k.ladders);
  expect(x.cookers).toBe(k.cookers);
  expect(k.has).toEqual(['cookerPot', 'cookerLid']);
  expect(x.has).toEqual(['fireworkCrate', 'crateLid']);
  expect(x.butterColor).toContain(CONFIG.themes.christmas.colors.butter.join(','));
  expect(x.sky).toEqual(CONFIG.themes.christmas.sky);
});

test('leaving the Toy Shop throws its materials and textures away; going back builds them again', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'k', text: KITCHEN }, { id: 'x', text: XMAS }]);
  const count = () => p.evaluate(() => ({ mats: window.game.scene.materials.length, tex: window.game.scene.textures.length }));
  await openCustom(p, 'Skin Kitchen');
  const kitchen = await count();
  await openCustom(p, 'Skin Toy Shop');
  const xmas = await count();
  await openCustom(p, 'Skin Kitchen');
  const back = await count();
  await openCustom(p, 'Skin Toy Shop');
  const again = await count();
  expect(xmas.mats).toBeGreaterThan(kitchen.mats);
  expect(back.mats).toBe(kitchen.mats);
  expect(back.tex).toBe(kitchen.tex);
  expect(again.mats).toBe(xmas.mats); // (no leak each time you go back)
});

test('the Builder palette uses Christmas names when the theme is Santa\'s Toy Shop, and kitchen names again when it is not', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'k', text: KITCHEN }]);
  await openCustom(p, 'Skin Kitchen', 'Edit');
  const label = (sym) => p.locator(`#bPaletteList .b-item[data-sym="${sym}"]`).innerText();
  expect(await label('=')).toContain('Butter');
  await p.selectOption('#bTheme', 'christmas');
  expect(await label('=')).toContain('Wrapping table');
  expect(await label('X')).toContain('Toy carousel');
  expect(await label('U')).toContain('Firework crate');
  await p.selectOption('#bTheme', 'kitchen');
  expect(await label('=')).toContain('Butter');
});
