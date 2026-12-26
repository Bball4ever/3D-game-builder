// Step 22 part 2a: the guns, oven mitts and rolling pin in the Models look.
import { useModels, test, expect, play, freezeSim } from './helpers.js';

// These test the Models look, so each starts in it (the game starts on Simple).
test.beforeEach(async ({ game }) => useModels(game));

const IDS = ['pistol', 'shotgun', 'whisk', 'baguette', 'frosting', 'sniper', 'cutter', 'mortar', 'zapper', 'chili', 'croissant', 'gumdrop'];
const TWO = ['shotgun', 'baguette', 'sniper', 'mortar', 'zapper', 'gumdrop'];

async function setup(p, look = 'models') {
  await play(p);
  await freezeSim(p);
  await setLook(p, look);
}
const setLook = (p, v) =>
  p.evaluate((v) => {
    const s = document.getElementById('graphicsMode');
    s.value = v;
    s.dispatchEvent(new Event('change'));
  }, v);
const hold = (id) => (id === 'pistol' ? ['pistol'] : [id, 'pistol']);

test('every gun builds a Models look the size of its simple one, with the flash at its barrel tip', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate((IDS) => {
    const g = window.game;
    const L = g.guns.looks;
    const box = (n) => {
      n.computeWorldMatrix(true);
      const { min, max } = n.getHierarchyBoundingVectors(true);
      return { min, max, size: [max.x - min.x, max.y - min.y, max.z - min.z] };
    };
    const out = {};
    for (const id of IDS) {
      g.guns.equip(id === 'pistol' ? ['pistol'] : [id, 'pistol']);
      const m = L.models[id];
      const look = m.look;
      if (!look) {
        out[id] = null;
        continue;
      }
      const r = m.root;
      const [par, pos, rot] = [r.parent, r.position.clone(), r.rotation.clone()];
      r.parent = null;
      r.position.set(0, 0, 0);
      r.rotation.set(0, 0, 0);
      r.setEnabled(true);
      m.simple.setEnabled(true);
      look.node.setEnabled(false);
      const s = box(m.simple);
      m.simple.setEnabled(false);
      look.node.setEnabled(true);
      const b = box(look.node);
      r.parent = par;
      r.position.copyFrom(pos);
      r.rotation.copyFrom(rot);
      out[id] = {
        ratio: b.size.map((v, i) => v / s.size[i]),
        size: b.size.map((v) => +v.toFixed(3)).join(','),
        simpleShown: m.simple.isEnabled(),
        // The flash sits at the front of the model, on the barrel tip.
        tipGap: Math.abs(look.muzzle[2] - b.max.z),
        flashAt: m.muzzle === look.muzzle,
        group: look.meshes.every((x) => x.renderingGroupId === 1 && !x.isPickable),
        meshes: look.meshes.length,
      };
    }
    return out;
  }, IDS);
  const sizes = new Set();
  for (const id of IDS) {
    const x = r[id];
    expect(x, id).not.toBeNull();
    for (const k of x.ratio) {
      expect(k, `${id} size`).toBeGreaterThan(0.9);
      expect(k, `${id} size`).toBeLessThan(1.1);
    }
    expect(x.simpleShown, id).toBe(false);
    expect(x.tipGap, `${id} muzzle`).toBeLessThan(0.04);
    expect(x.flashAt, id).toBe(true);
    expect(x.group, id).toBe(true);
    // One merged mesh, plus one for each moving part.
    expect(x.meshes, id).toBe(id === 'whisk' || id === 'frosting' ? 2 : 1);
    sizes.add(x.size);
  }
  expect(sizes.size).toBe(IDS.length); // no two the same
});

test('oven mitts: right on every gun, left on two-handed ones, hidden with the sniper scope and clear of the crosshair', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate((IDS) => {
    const g = window.game;
    const { mitts } = g.guns.looks;
    const out = {};
    for (const id of IDS) {
      g.guns.equip(id === 'pistol' ? ['pistol'] : [id, 'pistol']);
      g.guns.tick(1 / 60, false, false);
      const L = g.guns.looks.mitts.left;
      let covers = false;
      if (L.node.isEnabled()) {
        // Every corner of the left mitt projected on screen: none near the middle.
        g.scene.render();
        const { min, max } = L.node.getHierarchyBoundingVectors(true);
        const xs = [];
        const ys = [];
        for (const x of [min.x, max.x])
          for (const y of [min.y, max.y])
            for (const z of [min.z, max.z]) {
              const [sx, sy] = g.guns.looks.toScreen([x, y, z]); // 0..1 across and down
              xs.push(sx);
              ys.push(sy);
            }
        // The mitt's box on screen doesn't reach the crosshair (the middle 6%).
        covers = Math.min(...xs) < 0.53 && Math.max(...xs) > 0.47 && Math.min(...ys) < 0.53 && Math.max(...ys) > 0.47;
      }
      out[id] = { right: mitts.right.node.isEnabled(), left: L.node.isEnabled(), covers };
    }
    g.guns.equip(['sniper', 'pistol']);
    g.guns.setScope(1);
    g.guns.tick(1 / 60, false, false);
    out.scoped = { right: mitts.right.node.isEnabled(), left: mitts.left.node.isEnabled(), gun: g.scene.getTransformNodeByName('gun_sniper').isEnabled() };
    g.guns.setScope(0);
    g.guns.tick(1 / 60, false, false);
    out.unscoped = { right: mitts.right.node.isEnabled(), left: mitts.left.node.isEnabled() };
    return out;
  }, IDS);
  for (const id of IDS) {
    expect(r[id].right, id).toBe(true);
    expect(r[id].left, id).toBe(TWO.includes(id));
    expect(r[id].covers, id).toBe(false);
  }
  expect(r.scoped).toEqual({ right: false, left: false, gun: false });
  expect(r.unscoped).toEqual({ right: true, left: true });
});

test('switching looks mid-level keeps the gun in hand, its ammo and its reload; the mitts and pin go with Simple', async ({ game: p }) => {
  await setup(p);
  await p.evaluate(() => {
    const g = window.game;
    g.guns.equip(['shotgun', 'pistol']);
    for (let i = 0; i < 3; i++) g.guns.tick(0.5, true, false); // fire a few
    g.guns.tick(1 / 60, false, false, true); // start a reload
  });
  const before = await p.evaluate(() => ({ ...window.game.guns.active, reload: window.game.guns.active.reload !== null }));
  expect(before.reload).toBe(true);
  await setLook(p, 'simple');
  const simple = await p.evaluate(() => {
    const g = window.game;
    const L = g.guns.looks;
    return { a: { ...g.guns.active, reload: g.guns.active.reload !== null }, look: !!L.models.shotgun.look, simple: L.models.shotgun.simple.isEnabled(), mitts: !!L.mitts, pin: !!L.pin };
  });
  expect(simple.a.id).toBe('shotgun');
  expect(simple.a.mag).toBe(before.mag);
  expect(simple.a.reserve).toBe(before.reserve);
  expect(simple.a.reload).toBe(true);
  expect([simple.look, simple.simple, simple.mitts, simple.pin]).toEqual([false, true, false, false]);
  await setLook(p, 'models');
  const models = await p.evaluate(() => {
    const g = window.game;
    const L = g.guns.looks;
    return { id: g.guns.active.id, mag: g.guns.active.mag, look: !!L.models.shotgun.look, simple: L.models.shotgun.simple.isEnabled(), mitts: !!L.mitts, pin: !!L.pin };
  });
  expect(models).toEqual({ id: 'shotgun', mag: before.mag, look: true, simple: false, mitts: true, pin: true });
});

test('smack: the pin swings the same way in both looks, and the right mitt holds it during the swing', async ({ game: p }) => {
  await setup(p);
  const swing = (look) =>
    setLook(p, look).then(() =>
      p.evaluate(() => {
        const g = window.game;
        const L = g.guns.looks;
        g.guns.equip(['shotgun', 'pistol']);
        g.guns.tick(1, false, false);
        g.guns.swing();
        const path = [];
        const held = [];
        for (let i = 0; i < 8; i++) {
          g.guns.tick(0.03, false, false);
          path.push([...L.pinNode.position.asArray(), ...L.pinNode.rotation.asArray()].map((v) => +v.toFixed(3)).join(','));
          held.push(L.mitts ? L.mitts.right.node.parent === L.pinNode : null);
        }
        g.guns.tick(1, false, false);
        return { path, held, after: L.mitts ? L.mitts.right.node.parent === L.pinNode : null, onGun: L.mitts?.right.node.isEnabled() ?? null };
      }),
    );
  const s = await swing('simple');
  const m = await swing('models');
  expect(m.path).toEqual(s.path);
  expect(m.held.every(Boolean)).toBe(true);
  expect(m.after).toBe(false);
  expect(m.onGun).toBe(true);
});

test('fire motion: the whisk spins and the frosting bag squeezes only while firing', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const L = g.guns.looks;
    g.guns.equip(['whisk', 'pistol']);
    g.guns.tick(1, false, false);
    const spin = L.models.whisk.look.nodes.spin;
    const a = spin.rotation.z;
    g.guns.tick(0.5, false, false);
    const idle = spin.rotation.z - a;
    g.guns.tick(1 / 60, false, true);
    g.guns.tick(1 / 60, false, true);
    const firing = spin.rotation.z - a;
    g.guns.equip(['frosting', 'pistol']);
    g.guns.tick(1, false, false);
    const bag = L.models.frosting.look.nodes.bag;
    const restZ = bag.scaling.z;
    g.guns.tick(1 / 60, false, true);
    const squeezeZ = bag.scaling.z;
    g.guns.tick(1, false, false);
    return { idle, firing, restZ, squeezeZ, back: bag.scaling.z };
  });
  expect(r.idle).toBe(0);
  expect(r.firing).toBeGreaterThan(0);
  expect(r.restZ).toBe(1);
  expect(r.squeezeZ).toBeCloseTo(0.85, 3);
  expect(r.back).toBe(1);
});

test('croissant: the croissant hides when every one is out, leaving an empty mitt', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const L = g.guns.looks;
    g.guns.equip(['croissant', 'pistol']);
    g.guns.tick(1, false, false);
    const held = { gun: L.models.croissant.root.isEnabled(), mitt: L.mitts.right.node.isEnabled() };
    g.guns.tick(1 / 60, true, false); // throw the only one
    return { held, out: { gun: L.models.croissant.root.isEnabled(), mitt: L.mitts.right.node.isEnabled() }, mag: g.guns.active.mag };
  });
  expect(r.held).toEqual({ gun: true, mitt: true });
  expect(r.mag).toBe(0);
  expect(r.out).toEqual({ gun: false, mitt: true });
});

test('a gun model that fails to build shows its simple look', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const L = g.guns.looks;
    L.forceFail.add('gun_cutter');
    const warn = console.warn;
    console.warn = () => {};
    g.guns.equip(['cutter', 'pistol']);
    console.warn = warn;
    g.guns.tick(1 / 60, false, false);
    const m = L.models.cutter;
    return { look: !!m.look, simple: m.simple.isEnabled(), shown: m.root.isEnabled(), muzzle: m.muzzle === m.simpleMuzzle, mittOff: !L.mitts.right.node.isEnabled() };
  });
  expect(r).toEqual({ look: false, simple: true, shown: true, muzzle: true, mittOff: true });
});

test('changing your loadout, leaving the level and switching looks hands back every mesh and material', async ({ game: p }) => {
  await setup(p, 'simple');
  const count = () => p.evaluate(() => ({ meshes: window.game.scene.meshes.length, mats: window.game.scene.materials.length, nodes: window.game.scene.transformNodes.length }));
  const base = await count();
  await setLook(p, 'models');
  await p.evaluate(() => {
    const g = window.game;
    for (const id of ['shotgun', 'whisk', 'frosting', 'gumdrop', 'croissant']) g.guns.equip([id, 'pistol']);
  });
  const models = await count();
  await p.evaluate(() => window.game.guns.equip(['whisk', 'pistol']));
  const again = await count();
  await setLook(p, 'simple');
  expect(await count()).toEqual(base);
  await setLook(p, 'models');
  expect(await count()).toEqual(again);
  // Two carried guns, two mitts and a pin: a handful of meshes, no new materials.
  expect(models.mats).toBe(base.mats);
  expect(again.meshes - base.meshes).toBeLessThanOrEqual(8);
});

// --- Step 22 part 2b: pickups, keys and the recipe card ---
const KINDS = ['coin', 'donut', 'ammo', 'stashAmmo', 'bomb', 'coinPile', 'gift', 'key_red', 'key_blue', 'key_yellow'];

/** Spawn one of each pickup in a row ahead of the player (placed, so they don't pop) and let them settle. */
const spawnRow = (p, kinds = KINDS) =>
  p.evaluate((kinds) => {
    const g = window.game;
    g.pickups.clear();
    const [x, y, z] = [...g.player.state.position];
    kinds.forEach((k, i) => g.pickups.spawn(k, [x + (i - kinds.length / 2) * 0.6, y + 0.5, z + 6], { pop: false }));
    for (let i = 0; i < 30; i++) g.pickups.tick(0.02, [999, 0, 999], [0.3, 0.9, 0.3], () => false);
  }, kinds);

test('every pickup builds a Models look that glows like the simple one, spins, and stays the same size', async ({ game: p }) => {
  await setup(p, 'simple');
  const measure = () =>
    p.evaluate(() => {
      const g = window.game;
      const out = {};
      for (const q of g.pickups.live) {
        const m = q.mesh;
        m.computeWorldMatrix(true);
        const r0 = m.rotation.y;
        const { min, max } = m.getHierarchyBoundingVectors(true);
        const meshes = [m, ...m.getChildMeshes()];
        out[q.kind] = {
          look: q.look,
          size: Math.max(max.x - min.x, max.y - min.y, max.z - min.z),
          glows: meshes.every((x) => {
            const e = (x.material ?? x.sourceMesh?.material)?.emissiveColor;
            return e && e.r + e.g + e.b > 0.15;
          }),
          r0,
        };
      }
      g.pickups.tick(0.1, [999, 0, 999], [0.3, 0.9, 0.3], () => false);
      for (const q of g.pickups.live) out[q.kind].spins = q.mesh.rotation.y !== out[q.kind].r0;
      return out;
    });
  await spawnRow(p);
  const simple = await measure();
  await setLook(p, 'models');
  const models = await measure();
  for (const k of KINDS) {
    expect(simple[k].look, k).toBe('simple');
    expect(models[k].look, k).toBe('models');
    expect(models[k].glows, k).toBe(true);
    expect(models[k].spins, k).toBe(true);
    // Each fits about the same space (its collect range doesn't change).
    expect(models[k].size / simple[k].size, k).toBeGreaterThan(0.75);
    expect(models[k].size / simple[k].size, k).toBeLessThan(1.3);
  }
});

test('30 coins share one set of template meshes, and switching looks keeps each pickup where it was', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    g.pickups.clear();
    const [x, y, z] = g.player.state.position;
    for (let i = 0; i < 30; i++) g.pickups.spawn('coin', [x + (i % 6) * 0.6 - 1.5, y + 0.5, z + 4 + Math.floor(i / 6) * 0.6], { pop: false });
    for (let i = 0; i < 20; i++) g.pickups.tick(0.02, [999, 0, 999], [0.3, 0.9, 0.3], () => false);
    const sources = new Set();
    for (const q of g.pickups.live) for (const m of [q.mesh, ...q.mesh.getChildMeshes()]) sources.add(m.sourceMesh?.name ?? 'not an instance');
    const before = g.pickups.live.map((q) => [q.pos.join(), q.spin, q.time]);
    return { sources: [...sources], templates: g.pickups.looks.templates.coin.length, before };
  });
  expect(r.sources).not.toContain('not an instance');
  expect(r.sources.length).toBe(r.templates); // one template per glow material, shared by all 30
  await setLook(p, 'simple');
  const after = await p.evaluate(() => {
    const g = window.game;
    return {
      now: g.pickups.live.map((q) => [q.pos.join(), q.spin, q.time]),
      looks: [...new Set(g.pickups.live.map((q) => q.look))],
      modelPool: Object.values(g.pickups.looks.pools.models).reduce((n, a) => n + a.length, 0),
    };
  });
  expect(after.now).toEqual(r.before);
  expect(after.looks).toEqual(['simple']);
  expect(after.modelPool).toBe(0);
});

test('keys get a rolled metal edge; a pickup model that fails to build uses the simple look', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const L = g.pickups.looks;
    g.pickups.clear();
    // Make the donut's model fail: drop its templates so it rebuilds, and force the rebuild to fail.
    for (const m of L.templates.donut) m.dispose();
    delete L.templates.donut;
    for (const m of L.pools.models.donut) m.dispose();
    L.pools.models.donut.length = 0;
    L.forceFail.add('donut');
    const warn = console.warn;
    console.warn = () => {};
    const [x, y, z] = g.player.state.position;
    g.pickups.spawn('donut', [x, y + 0.5, z + 4], { pop: false });
    g.pickups.spawn('key_blue', [x + 1, y + 0.5, z + 4], { pop: false });
    console.warn = warn;
    const [donut, key] = g.pickups.live;
    return {
      donut: donut.look,
      key: key.look,
      edge: key.mesh.getChildMeshes().map((m) => m.material.name),
    };
  });
  expect(r.donut).toBe('simple');
  expect(r.key).toBe('models');
  expect(r.edge).toEqual(['keyEdgeMat']);
});

test('the recipe card sits on a stand with a whisk and spoon in Models, glows the same, and switches live', async ({ game: p }) => {
  await setup(p);
  const read = () =>
    p.evaluate(() => {
      const R = window.game.lvl.built.recipe;
      const kids = R.node.getChildMeshes();
      return { look: R.look, names: kids.map((m) => m.name).sort(), card: kids.find((m) => m.name === 'recipeCard')?.material.name };
    });
  const models = await read();
  expect(models.look).toBe('models');
  expect(models.card).toBe('recipeMat');
  expect(models.names).toEqual(['recipeCard', 'recipeModel_recipeInk', 'recipeModel_recipeStand', 'recipeModel_recipeTool']);
  await setLook(p, 'simple');
  const simple = await read();
  expect(simple.look).toBe('simple');
  expect(simple.card).toBe('recipeMat');
  expect(simple.names.filter((n) => n === 'recipeLine').length).toBe(4);
  await setLook(p, 'models');
  expect((await read()).look).toBe('models');
  // A model that can't build falls back to the simple card.
  await p.evaluate(() => window.game.lvl.built.recipe.restyle({ fail: true }));
  expect((await read()).look).toBe('simple');
});

test('switching looks back and forth with pickups out hands back every mesh', async ({ game: p }) => {
  await setup(p);
  await spawnRow(p);
  const count = () => p.evaluate(() => ({ meshes: window.game.scene.meshes.length, mats: window.game.scene.materials.length }));
  await setLook(p, 'simple');
  const simple = await count();
  await setLook(p, 'models');
  const models = await count();
  await setLook(p, 'simple');
  expect(await count()).toEqual(simple);
  await setLook(p, 'models');
  expect(await count()).toEqual(models);
});
