// Step 25 redo, R6: the guns in Santa's Toy Shop. Same shapes, sizes and
// muzzles (so they fire the same); Christmas colors and names; red mittens
// and a nutcracker-arm smack. Leaving brings the kitchen looks back.
import { test, expect, play, freezeSim, menuClick, startClick } from './helpers.js';
import { CONFIG } from '../src/config.js';

const IDS = ['pistol', 'shotgun', 'whisk', 'baguette', 'frosting', 'sniper', 'cutter', 'mortar', 'zapper', 'chili', 'croissant', 'gumdrop'];
const L7 = CONFIG.worlds.flatMap((w) => w.levels).indexOf('level7.txt');

const setLook = (p, v) =>
  p.evaluate((v) => {
    const s = document.getElementById('graphicsMode');
    s.value = v;
    s.dispatchEvent(new Event('change'));
  }, v);

/** Each gun's Models look in the level: its size, muzzle and vertex colors, plus the mitts' and pin's colors. */
const measure = (p, index) =>
  p.evaluate(
    ({ IDS, index }) => {
      const g = window.game;
      g.run.screen = null;
      g.startLevel(index);
      const L = g.guns.looks;
      // (A short fingerprint of every vertex color: the sum of each channel, weighted by place.)
      const colorsOf = (look) => {
        const sum = [0, 0, 0];
        let i = 0;
        for (const m of look.meshes) for (const v of m.getVerticesData('color') ?? []) {
          if (i % 4 < 3) sum[i % 4] += v * (1 + (Math.floor(i / 4) % 7));
          i++;
        }
        return sum.map((v) => v.toFixed(2)).join(',');
      };
      const out = { skin: g.guns.skin, guns: {} };
      for (const id of IDS) {
        g.guns.equip(id === 'pistol' ? ['pistol'] : [id, 'pistol']);
        const m = L.models[id];
        const look = m.look;
        m.root.computeWorldMatrix(true);
        const node = look.node;
        const was = m.root.isEnabled();
        m.root.setEnabled(true);
        const { min, max } = node.getHierarchyBoundingVectors(true);
        m.root.setEnabled(was);
        out.guns[id] = { size: [max.x - min.x, max.y - min.y, max.z - min.z].map((v) => +v.toFixed(3)).join(','), muzzle: look.muzzle.join(','), colors: colorsOf(look), name: g.guns.active.name };
      }
      out.mitt = colorsOf(L.mitts.right);
      out.pin = colorsOf(L.pin);
      out.simpleCrust = g.scene.getMaterialByName('gunCrust').diffuseColor.asArray().map((v) => +v.toFixed(2));
      return out;
    },
    { IDS, index },
  );

test('in Santa\'s Toy Shop every gun keeps its size and muzzle, with Christmas colors and names; the kitchen gets its own back', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  await setLook(p, 'models');
  const kitchen = await measure(p, 0);
  const xmas = await measure(p, L7);
  const back = await measure(p, 0);
  expect(kitchen.skin).toBe(null);
  expect(xmas.skin).toBe('christmas');
  const names = {
    pistol: 'Candy Cane Popper', shotgun: 'Tinsel Shotgun', whisk: 'Bell Blaster', baguette: 'Yule Log Launcher', frosting: 'Snow Spray', sniper: 'Icicle Sniper',
    cutter: 'Star Cutter', mortar: 'Chimney Mortar', zapper: 'String-Light Zapper', chili: 'Hot Cocoa Popper', croissant: 'Snowflake Boomerang', gumdrop: 'Gumdrop-Tree Mine Layer',
  };
  for (const id of IDS) {
    const k = kitchen.guns[id];
    const x = xmas.guns[id];
    expect(x.size, id).toBe(k.size);
    expect(x.muzzle, id).toBe(k.muzzle);
    expect(x.colors, id).not.toBe(k.colors);
    expect(x.name).toBe(names[id]);
    expect(k.name).toBe(CONFIG.guns[id].name);
    expect(back.guns[id]).toEqual(k);
  }
  // Every gun looks different from the others in the Toy Shop too.
  expect(new Set(IDS.map((id) => xmas.guns[id].colors)).size).toBe(IDS.length);
  expect(xmas.mitt).not.toBe(kitchen.mitt);
  expect(xmas.pin).not.toBe(kitchen.pin);
  expect(back.mitt).toBe(kitchen.mitt);
  expect(back.pin).toBe(kitchen.pin);
  // The Simple look is recolored too, and back.
  expect(xmas.simpleCrust).not.toEqual(kitchen.simpleCrust);
  expect(back.simpleCrust).toEqual(kitchen.simpleCrust);
});

test('the HUD names the gun in the Toy Shop, and the kitchen name comes back', async ({ game: p }) => {
  await play(p);
  await p.evaluate((L7) => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(L7);
    g.guns.equip(['pistol', 'whisk']);
    g.update(1 / 60);
  }, L7);
  await expect(p.locator('#gunName')).toHaveText('Candy Cane Popper');
  await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(0);
    g.guns.equip(['pistol']);
    g.update(1 / 60);
  });
  await expect(p.locator('#gunName')).toHaveText('Pistol');
});

test('the loadout pick and the shop show each gun\'s Toy Shop name too', async ({ game: p }) => {
  await p.evaluate(() => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'shotgun', 'whisk'], loadout: ['pistol', 'shotgun'] })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await menuClick(p, '#worldsBtn');
  await menuClick(p, '.world-row[data-world="0"] button');
  await expect(p.locator('#loadoutPanel')).toBeVisible();
  const rows = await p.$$eval('#loadoutList button', (bs) => bs.map((b) => [b.dataset.gun, b.querySelector('.alt')?.textContent ?? null]));
  expect(rows).toEqual([['pistol', 'Candy Cane Popper'], ['shotgun', 'Tinsel Shotgun'], ['whisk', 'Bell Blaster']]);
  // The shop lists the Toy Shop name in each gun's text.
  await startClick(p, '#loadoutStartBtn');
  await p.evaluate(() => window.game.damagePlayer(1e9));
  await expect(p.locator('#shopBtn')).toBeVisible();
  await menuClick(p, '#shopBtn');
  const descs = await p.$$eval('#shopList .shop-item', (els) => els.map((e) => [e.querySelector('.name').textContent, e.querySelector('.desc').textContent]));
  expect(descs.find(([n]) => n === 'Sprinkle Shotgun')[1]).toContain("In Santa's Toy Shop: Tinsel Shotgun.");
  expect(descs.find(([n]) => n === 'Gumdrop Mine Layer')[1]).toContain("In Santa's Toy Shop: Gumdrop-Tree Mine Layer.");
});
