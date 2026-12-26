// Step 22 part 3a: the kitchen's textures and models.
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
const start = (p, i) =>
  p.evaluate((i) => {
    const g = window.game;
    g.startLevel(i);
    g.run.screen = null;
    for (let k = 0; k < 3; k++) g.update(1 / 60);
  }, i);

test('the kitchen plays the same in both looks: same colliders and map on every main level', async ({ game: p }) => {
  test.setTimeout(240000);
  await play(p);
  await freezeSim(p);
  const read = () =>
    p.evaluate(() => {
      const b = window.game.lvl.built;
      const r = (v) => Math.round(v * 1000) / 1000;
      return { look: b.look, colliders: b.colliders.map((c) => [...c.min, ...c.max].map(r).join(',')).join(';'), cells: JSON.stringify(b.level.cells), ladders: JSON.stringify(b.ladders.map((l) => [l.min, l.max])) };
    });
  for (let i = 0; i < 6; i++) {
    await setLook(p, 'simple');
    await start(p, i);
    const simple = await read();
    await setLook(p, 'models');
    await start(p, i);
    const models = await read();
    expect([simple.look, models.look], `level ${i + 1}`).toEqual(['simple', 'models']);
    expect(models.colliders, `level ${i + 1} colliders`).toBe(simple.colliders);
    expect(models.cells, `level ${i + 1} map`).toBe(simple.cells);
    expect(models.ladders, `level ${i + 1} ladders`).toBe(simple.ladders);
  }
});

test('textures: drawn once per theme, at most 128 px, shared, with mipmaps; surfaces use them and Simple does not', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const read = () =>
    p.evaluate(() => {
      const g = window.game;
      const tex = g.scene.textures.filter((t) => t.name.startsWith('kitchen_'));
      const walls = g.lvl.built;
      const wallMats = new Set(g.scene.meshes.filter((m) => m.material && /wallMat|cabinetDoorMat/.test(m.material.name) && m.isEnabled()).map((m) => m.material));
      return {
        names: tex.map((t) => t.name).sort(),
        biggest: Math.max(...tex.map((t) => t.getSize().width), 0),
        mips: tex.every((t) => !t.noMipmap),
        textured: [...wallMats].length > 0 && [...wallMats].every((m) => !!m.diffuseTexture),
        look: walls.look,
      };
    });
  await start(p, 0);
  const first = await read();
  expect(first.look).toBe('models');
  expect(first.names).toEqual(['kitchen_frost_kitchen', 'kitchen_speckle_kitchen', 'kitchen_steel_kitchen', 'kitchen_tile_kitchen', 'kitchen_wood_kitchen']);
  expect(first.biggest).toBeLessThanOrEqual(128);
  expect(first.mips).toBe(true);
  expect(first.textured).toBe(true);
  // Another kitchen level and back: no new textures. The freezer theme draws its own set once.
  await start(p, 1);
  await start(p, 0);
  expect((await read()).names).toEqual(first.names);
  await start(p, 3);
  await start(p, 4);
  const freezer = await read();
  expect(freezer.names.length).toBe(10);
  // Simple: plain walls.
  await setLook(p, 'simple');
  await start(p, 0);
  const simple = await read();
  expect(simple.look).toBe('simple');
  expect(simple.textured).toBe(false);
});

test('Graphics changes the kitchen on the next level load, and a kitchen that fails to build uses Simple', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const look = () => p.evaluate(() => window.game.lvl.built.look);
  await start(p, 0);
  expect(await look()).toBe('models');
  await setLook(p, 'simple');
  expect(await look()).toBe('models'); // not rebuilt mid-level
  await start(p, 0);
  expect(await look()).toBe('simple');
  await setLook(p, 'models');
  await start(p, 1); // (a theme whose Models set isn't made yet)
  await p.evaluate(() => {
    window.game.kitchenTest.failKitchen = true;
  });
  const warn = await p.evaluate(() => {
    const g = window.game;
    const w = console.warn;
    let said = '';
    console.warn = (m) => (said = String(m));
    g.startLevel(3);
    g.run.screen = null;
    console.warn = w;
    g.kitchenTest.failKitchen = false;
    return said;
  });
  expect(await look()).toBe('simple');
  expect(warn).toContain('simple look');
});

test('secret walls: a shut one uses only the materials of the walls around it, lines up with them, and shows no crack until hit', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  await start(p, 0);
  const r = await p.evaluate(() => {
    const g = window.game;
    const b = g.lvl.built;
    const R = 4; // m per wood repeat (CONFIG.level.textureRepeat.wood)
    const wallMats = new Set(g.scene.meshes.filter((m) => !m.name.startsWith('secret') && m.material).map((m) => m.material.name));
    const out = [];
    for (const s of b.secrets) {
      for (const c of s.cells) {
        const meshes = c.node.getChildMeshes();
        const mats = meshes.filter((m) => m !== c.crack).map((m) => m.material.name);
        // The wall body's texture coordinates follow the world, like its neighbors'.
        const body = meshes.find((m) => m.material.name.startsWith('wallMat'));
        body.computeWorldMatrix(true);
        const pos = body.getVerticesData('position');
        const uv = body.getVerticesData('uv');
        const nor = body.getVerticesData('normal');
        let worst = 0;
        const wm = body.getWorldMatrix();
        for (let i = 0; i < pos.length / 3; i++) {
          if (Math.abs(nor[i * 3 + 2]) < 0.9) continue; // faces along x-y
          const BV = body.position.constructor;
          const w = BV.TransformCoordinates(new BV(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), wm);
          worst = Math.max(worst, Math.abs(uv[i * 2] - w.x / R), Math.abs(uv[i * 2 + 1] - w.y / R));
        }
        out.push({ ok: mats.every((n) => wallMats.has(n)), mats, crackShown: !!c.crack && c.crack.isEnabled() && c.crack.isVisible, worst });
      }
    }
    return out;
  });
  expect(r.length).toBeGreaterThan(0);
  for (const s of r) {
    expect(s.ok, s.mats.join()).toBe(true);
    expect(s.crackShown).toBe(false);
    expect(s.worst).toBeLessThan(0.001);
  }
});

test("the Level Builder's 3D view shows the Models kitchen and frees it all when you leave", async ({ game: p }) => {
  const level1 = readFileSync(new URL('../src/levels/level1.txt', import.meta.url), 'utf8');
  await setCustomLevels(p, [{ id: 'K', text: level1.replace(/^name:.*$/m, 'name: Kitchen Copy') }]);
  await openBuilder(p);
  await p.click('#bMyList .b-row:has-text("Kitchen Copy") button:has-text("Edit")');
  await expect(p.locator('#builderEditor')).toBeVisible();
  await expect.poll(() => p.evaluate(() => window.game.builder.preview?.look ?? null)).toBe('models');
  const tex = await p.evaluate(() => window.game.builder.preview.textureCount);
  expect(tex).toBeGreaterThanOrEqual(5);
  // Leaving the editor disposes the whole view (its engine, scene and textures).
  await p.click('#bBackBtn');
  await expect.poll(() => p.evaluate(() => window.game.builder.preview)).toBeNull();
});
