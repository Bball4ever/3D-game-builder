// Step 22 part 3b: hazard models and shadows.
import { readFileSync } from 'node:fs';
import { useModels, test, expect, play, freezeSim, setCustomLevels, openBuilder } from './helpers.js';

// These test the Models look, so each starts in it (the game starts on Simple).
test.beforeEach(async ({ game }) => useModels(game));

const setLook = (p, v) =>
  p.evaluate((v) => {
    const s = document.getElementById('graphicsMode');
    s.value = v;
    s.dispatchEvent(new Event('change'));
  }, v);
const setShadows = (p, on) =>
  p.evaluate((on) => {
    const c = document.getElementById('shadows');
    c.checked = on;
    c.dispatchEvent(new Event('change'));
  }, on);
const start = (p, i) =>
  p.evaluate((i) => {
    const g = window.game;
    g.startLevel(i);
    g.run.screen = null;
    for (let k = 0; k < 3; k++) g.update(1 / 60);
  }, i);

test('shadows are off to start and cost nothing; on in Models they add one small shadow map, and off removes it', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  await start(p, 2);
  const read = () =>
    p.evaluate(() => {
      const g = window.game;
      const sun = g.scene.getLightByName('sun');
      const gen = g.shadows.generator;
      const list = gen?.getShadowMap().renderList ?? [];
      const floor = g.lvl.built.shadowReceivers();
      return {
        on: g.shadows.on,
        lights: g.scene.lights.filter((l) => l.getShadowGenerator()).length,
        targets: g.scene.customRenderTargets.length + (gen ? 1 : 0),
        size: gen?.getShadowMap().getSize().width ?? 0,
        refresh: gen?.getShadowMap().refreshRate ?? 0,
        same: gen === sun.getShadowGenerator(),
        casters: list.length,
        enemyCasting: list.some((m) => g.enemies.list.some((e) => m.isDescendantOf(e.root))),
        gunCasting: list.some((m) => /^gun_|mitt|pin/i.test(m.name) || m.parent?.name?.startsWith?.('gun_')),
        receivers: floor.length,
        receiving: floor.filter((m) => m.receiveShadows).length,
        glowsReceive: floor.some((m) => /flame|glow|warn|ring/i.test(m.name)),
      };
    });
  const off = await read();
  expect(off.on).toBe(false);
  expect(off.lights).toBe(0);
  expect(off.receiving).toBe(0);
  await p.evaluate(() => {
    const at = window.game.player.state.position;
    window.game.enemies.spawn('moldyDough', [at[0] + 4, at[1] - window.game.player.half[1], at[2]]);
  });
  await setShadows(p, true);
  await p.evaluate(() => {
    for (let k = 0; k < 3; k++) window.game.update(1 / 60);
  });
  const on = await read();
  expect(on.on).toBe(true);
  expect(on.lights).toBe(1);
  expect(on.same).toBe(true);
  expect(on.size).toBe(1024);
  expect(on.refresh).toBe(2);
  expect(on.casters).toBeGreaterThan(0);
  expect(on.enemyCasting).toBe(true);
  expect(on.gunCasting).toBe(false);
  expect(on.receivers).toBeGreaterThan(0);
  expect(on.receiving).toBe(on.receivers);
  expect(on.glowsReceive).toBe(false);
  await setShadows(p, false);
  const off2 = await read();
  expect(off2.on).toBe(false);
  expect(off2.lights).toBe(0);
  expect(off2.receiving).toBe(0);
});

test('Simple turns shadows off and greys out the box but keeps its saved value; Settings reset turns them off', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  await setShadows(p, true);
  expect(await p.evaluate(() => window.game.shadows.on)).toBe(true);
  await setLook(p, 'simple');
  const simple = await p.evaluate(() => ({
    on: window.game.shadows.on,
    disabled: document.getElementById('shadows').disabled,
    checked: document.getElementById('shadows').checked,
    saved: JSON.parse(localStorage.getItem('3dgb.settings.v1')).shadows,
  }));
  expect(simple).toEqual({ on: false, disabled: true, checked: true, saved: true });
  await setLook(p, 'models');
  expect(await p.evaluate(() => window.game.shadows.on)).toBe(true);
  // A new level keeps them on, and its floors get them.
  await start(p, 0);
  expect(await p.evaluate(() => window.game.lvl.built.shadowReceivers().every((m) => m.receiveShadows))).toBe(true);
  await p.evaluate(() => document.getElementById('resetBtn').click());
  expect(await p.evaluate(() => [window.game.shadows.on, document.getElementById('shadows').checked])).toEqual([false, false]);
});

test('a saved Shadows setting comes back after a reload, and a broken one is ignored', async ({ game: p }) => {
  await play(p);
  await setShadows(p, true);
  await p.reload();
  await play(p);
  expect(await p.evaluate(() => window.game.shadows.on)).toBe(true);
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('3dgb.settings.v1'));
    s.shadows = 'yes';
    localStorage.setItem('3dgb.settings.v1', JSON.stringify(s));
  });
  await p.reload();
  await play(p);
  expect(await p.evaluate(() => window.game.shadows.on)).toBe(false);
});

test('hazard models in Models: extra parts are looks only, and burners still look different lit and off', async ({ game: p }) => {
  test.setTimeout(120000);
  await play(p);
  await freezeSim(p);
  const count = (i) =>
    p.evaluate(async (i) => {
      const g = window.game;
      g.startLevel(i);
      g.run.screen = null;
      g.update(1 / 60);
      const n = (re) => g.scene.meshes.filter((m) => re.test(m.name)).length;
      const b = g.lvl.built;
      return { clamps: n(/^cookerClamp$/), rims: n(/^toasterRim$/), levers: n(/^toasterLever$/), colliders: b.colliders.length, cookers: b.cookers.length, burners: b.burners.length, toasters: b.toasters.length };
    }, i);
  let cookerLevel = -1;
  let burnerLevel = -1;
  for (let i = 0; i < 6; i++) {
    await setLook(p, 'simple');
    const simple = await count(i);
    await setLook(p, 'models');
    const models = await count(i);
    expect(models.colliders, `level ${i + 1}`).toBe(simple.colliders);
    expect(simple.clamps + simple.rims + simple.levers).toBe(0);
    expect(models.clamps, `level ${i + 1} clamps`).toBe(models.cookers * 4); // 4 on each lid
    expect(models.levers, `level ${i + 1} levers`).toBe(models.toasters);
    if (models.cookers && cookerLevel < 0) cookerLevel = i;
    if (models.burners && burnerLevel < 0) burnerLevel = i;
  }
  expect(cookerLevel).toBeGreaterThanOrEqual(0);
  expect(burnerLevel).toBeGreaterThanOrEqual(0);
  // Cooker clamps hang off the lid, so they rattle with it before it blows.
  await start(p, cookerLevel);
  const lid = await p.evaluate(() => window.game.lvl.built.cookers[0].lid.getChildMeshes(false).filter((m) => m.name === 'cookerClamp').length);
  expect(lid).toBe(4);
  // A burner: off is plain steel (no flame), lit shows its flame.
  await start(p, burnerLevel);
  const states = await p.evaluate(() => {
    const g = window.game;
    const seen = new Set();
    for (let k = 0; k < 900; k++) {
      g.update(1 / 60);
      const b = g.lvl.built.burners[0];
      seen.add(b.flame.isEnabled() ? 'lit' : 'off');
    }
    return [...seen].sort();
  });
  expect(states).toEqual(['lit', 'off']);
});

test("the Level Builder's 3D view never gets shadows, even with Shadows on", async ({ game: p }) => {
  await play(p);
  await setShadows(p, true);
  const level1 = readFileSync(new URL('../src/levels/level1.txt', import.meta.url), 'utf8');
  await setCustomLevels(p, [{ id: 'K', text: level1.replace(/^name:.*$/m, 'name: Kitchen Copy') }]);
  await openBuilder(p);
  await p.click('#bMyList .b-row:has-text("Kitchen Copy") button:has-text("Edit")');
  await expect.poll(() => p.evaluate(() => window.game.builder.preview?.look ?? null)).toBe('models');
  expect(await p.evaluate(() => window.game.builder.preview.shadowCount)).toBe(0);
});
