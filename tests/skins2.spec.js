// Step 25 redo, R2: in Santa's Toy Shop (theme: christmas) the pickups, the
// goal, the banners and the effects are Christmas things too. Same sizes and
// collect ranges; the kitchen gets its own back.
import fs from 'node:fs';
import { test, expect, setCustomLevels, openBuilder, freezeSim } from './helpers.js';
import { CONFIG } from '../src/config.js';

// Level 2 has a checkpoint, keys-free floors, donuts, ammo and Cherry Bombs.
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

const KINDS = ['coin', 'donut', 'ammo', 'stashAmmo', 'bomb', 'coinPile', 'gift'];

/** The live Models pickup templates: name -> [width, height, depth] of each kind's merged parts. */
const templateInfo = (p) =>
  p.evaluate((kinds) => {
    const t = window.game.pickups.looks.templates;
    const out = { names: [], size: {} };
    for (const k of kinds) {
      const ms = t[k] ?? [];
      out.names.push(...ms.map((m) => m.name));
      let lo = [Infinity, Infinity, Infinity];
      let hi = [-Infinity, -Infinity, -Infinity];
      for (const m of ms) {
        m.refreshBoundingInfo();
        const b = m.getBoundingInfo().boundingBox;
        lo = lo.map((v, i) => Math.min(v, b.minimum.asArray()[i]));
        hi = hi.map((v, i) => Math.max(v, b.maximum.asArray()[i]));
      }
      out.size[k] = hi.map((v, i) => +(v - lo[i]).toFixed(3));
    }
    return out;
  }, KINDS);

test('Toy Shop pickups: chocolate coins, gingerbread cookies, stockings, bauble bombs and a present stack, about the same size as the kitchen ones', async ({ game: p }) => {
  await setCustomLevels(p, LEVELS);
  await openCustom(p, 'Skin Kitchen');
  expect(await p.evaluate(() => window.game.pickups.skin)).toBe('kitchen');
  const k = await templateInfo(p);
  await openCustom(p, 'Skin Toy Shop');
  expect(await p.evaluate(() => window.game.pickups.skin)).toBe('christmas');
  const x = await templateInfo(p);
  for (const name of ['coinModel_choco', 'donutModel_ginger', 'coinPileModel_green', 'bombModel_cherry']) expect(x.names).toContain(name);
  expect(x.names).not.toContain('donutModel_dough');
  // Every kind's biggest side stays within 40% of the kitchen one's (so it reads the same size; the collect ranges don't change).
  for (const kind of KINDS) {
    const a = Math.max(...k.size[kind]);
    const b = Math.max(...x.size[kind]);
    expect(b / a, kind).toBeGreaterThan(0.6);
    expect(b / a, kind).toBeLessThan(1.4);
  }
  // Back in the kitchen: its own models again, and the Toy Shop's are gone from the scene.
  await openCustom(p, 'Skin Kitchen');
  const back = await templateInfo(p);
  expect(back.names).toContain('donutModel_dough');
  expect(await p.evaluate(() => window.game.scene.meshes.filter((m) => m.name === 'donutModel_ginger').length)).toBe(0);
});

test('Toy Shop: a live pickup swaps its look on the spot, simple pickups are tinted, and keys get an ornament loop', async ({ game: p }) => {
  await setCustomLevels(p, LEVELS);
  await openCustom(p, 'Skin Toy Shop');
  const info = await p.evaluate(() => {
    const g = window.game;
    g.pickups.spawn('key_red', [0, 0, 0], { pop: false });
    const key = g.pickups.live.at(-1);
    const keyParts = key.mesh.getChildMeshes(false).length;
    const ammoMat = g.scene.getMaterialByName('ammoMat').diffuseColor.asArray().map((v) => +v.toFixed(2));
    g.pickups.setTheme('kitchen'); // (the swap on the spot)
    const kitchenKeyParts = key.mesh.getChildMeshes(false).length;
    const kitchenAmmo = g.scene.getMaterialByName('ammoMat').diffuseColor.asArray().map((v) => +v.toFixed(2));
    return { keyParts, kitchenKeyParts, ammoMat, kitchenAmmo, disposed: key.mesh.isDisposed() };
  });
  expect(info.keyParts).toBe(info.kitchenKeyParts + 1); // the gold hanging loop
  expect(info.disposed).toBe(false);
  expect(info.ammoMat).toEqual(CONFIG.themes.christmas.pickupColors.ammoMat[0]);
  expect(info.kitchenAmmo).toEqual([0.35, 0.75, 0.95]);
});

test("Toy Shop words: the goal is Santa's list, a bomb pickup says Bauble bomb, and the HUD wears the skin", async ({ game: p }) => {
  await setCustomLevels(p, LEVELS);
  await openCustom(p, 'Skin Toy Shop');
  await freezeSim(p);
  const goal = await p.locator('#goalText').innerText();
  expect(goal).toContain("Find Santa's list");
  expect(goal.toLowerCase()).not.toContain('recipe');
  // Pick up a bauble bomb where you stand.
  const text = await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    g.enemies.clear();
    const pos = g.player.state.position;
    g.pickups.spawn('bomb', [pos[0], pos[1], pos[2]], { pop: false });
    for (let i = 0; i < 40; i++) g.update(1 / 60);
    return document.getElementById('waveBanner').textContent;
  });
  expect(text).toContain('Bauble bomb +1');
  // The HUD shows a bauble and a chocolate coin (the skin's class is on).
  expect(await p.evaluate(() => document.body.classList.contains('skin-christmas'))).toBe(true);
  await openCustom(p, 'Skin Kitchen');
  expect(await p.evaluate(() => document.body.classList.contains('skin-christmas'))).toBe(false);
  await p.evaluate(() => {
    window.game.run.screen = null;
    window.game.update(1 / 60);
  });
  expect(await p.locator('#goalText').innerText()).toContain('Find the recipe');
});

test("Toy Shop: Santa's list is a scroll with a red bow, checkpoints are star lamps, and effects and puddles take Christmas colors", async ({ game: p }) => {
  await setCustomLevels(p, LEVELS);
  await openCustom(p, 'Skin Toy Shop');
  const x = await p.evaluate(() => {
    const g = window.game;
    const names = new Set(g.scene.meshes.filter((m) => !m.isDisposed()).map((m) => m.name));
    return {
      card: names.has('recipeCard'),
      lamps: g.scene.meshes.filter((m) => m.name === 'starLamp').length,
      checkpoints: g.lvl.built.checkpoints.length,
      flour: g.fxLooks.colorOf('flour').map((v) => +v.toFixed(2)),
      crumb: g.fxLooks.colorOf('crumb').map((v) => +v.toFixed(2)),
      puddle: g.scene.getMaterialByName('puddleMat').diffuseColor.asArray().map((v) => +v.toFixed(2)),
    };
  });
  expect(x.card).toBe(true);
  expect(x.checkpoints).toBeGreaterThan(0);
  expect(x.lamps).toBe(x.checkpoints);
  expect(x.flour).toEqual(CONFIG.themes.christmas.fxColors.flour);
  expect(x.crumb).toEqual(CONFIG.themes.christmas.fxColors.crumb);
  expect(x.puddle).toEqual(CONFIG.themes.christmas.puddle[0]);
  // A lamp lights up with its pad.
  const lit = await p.evaluate(() => {
    const g = window.game;
    g.lvl.built.checkpoints[0].setActive(true);
    return g.scene.meshes.find((m) => m.name === 'starLamp').material.name;
  });
  expect(lit).toBe('checkpointOnMat');
  await openCustom(p, 'Skin Kitchen');
  const k = await p.evaluate(() => ({
    lamps: window.game.scene.meshes.filter((m) => m.name === 'starLamp' && !m.isDisposed()).length,
    flour: window.game.fxLooks.colorOf('flour').map((v) => +v.toFixed(2)),
  }));
  expect(k.lamps).toBe(0);
  expect(k.flour).toEqual([0.96, 0.95, 0.92]);
});
