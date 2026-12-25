// Step 22 part 1: the Graphics setting (Models or Simple), Show FPS, and the
// enemy and boss models: built in code, fitting their hit boxes, with faces,
// squash and stretch, hit flashes, and switching looks mid-level.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom, play } from './helpers.js';
import { CONFIG } from '../src/config.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const L = CONFIG.looks;
const TYPES = [
  'moldyDough',
  'crumbSpitter',
  'yeastBomb',
  'staleLoaf',
  'sprinkle',
  'creamPuff',
  'pretzelRoller',
  'waffleGuard',
  'sourdoughStarter',
  'popcornKernel',
  'cinnamonSwirl',
  'iceCreamScoop',
  'jellyBouncer',
  'fortuneCookie',
  'cookieShard',
  'windupMouse',
  'toySnowman',
];

async function arena(p) {
  await setCustomLevels(p, [{ id: 'arena', text: ARENA }]);
  await openCustom(p, 'Enemy Arena');
  await freezeSim(p);
}

// Shared helpers, put into each page's evaluate. Enemies spawned with `still`
// stay asleep and in place (you're far away and they don't look for you).
const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const setGraphics = (v) => { const s = document.getElementById('graphicsMode'); s.value = v; s.dispatchEvent(new Event('change')); };
  const setup = () => { g.run.screen = null; g.enemies.clear(); g.run.health = 100; g.player.reset(cc(19, 13), 0); };
  const still = (t, col, row) => { const e = g.enemies.spawn(t, cc(col, row), {}); e.sightTimer = 1e9; return e; };
  const step = (n = 1) => { for (let i = 0; i < n; i++) { for (const e of g.enemies.list) if (!e.awake) e.sightTimer = 1e9; g.update(1 / 60); } };
  // (Pickups that pop out of kills go back to a pool that keeps its meshes for reuse: not counted.)
  const pooled = (m) => (['coin', 'donut', 'ammo', 'bomb', 'stashAmmo', 'coinPile', 'gift'].includes(m.name) || m.name.startsWith('key_')) && !m.isEnabled();
  const counts = () => ({ meshes: g.scene.meshes.filter((m) => !pooled(m)).length, materials: g.scene.materials.length, textures: g.scene.textures.length, nodes: g.scene.transformNodes.length });
`;

test('Graphics and Show FPS: saved, checked when loaded, reset with the rest, and the FPS number shows under the coins', async ({ game: p }) => {
  // A bad saved value falls back to Models; Show FPS starts off.
  await p.evaluate(() => localStorage.setItem('3dgb.settings.v1', JSON.stringify({ graphics: 'fancy', showFps: 'yes' })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#settingsBtn');
  await expect(p.locator('#graphicsMode')).toHaveValue('models');
  await expect(p.locator('#showFps')).not.toBeChecked();
  // Saved when changed.
  await p.selectOption('#graphicsMode', 'simple');
  await p.check('#showFps');
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('3dgb.settings.v1')));
  expect([saved.graphics, saved.showFps]).toEqual(['simple', true]);
  // The FPS number shows (from a timer) and hides again.
  await expect(p.locator('#fpsBox')).toBeVisible({ timeout: 3000 });
  expect(Number(await p.textContent('#fpsText'))).toBeGreaterThanOrEqual(0);
  await p.uncheck('#showFps');
  await expect(p.locator('#fpsBox')).toBeHidden({ timeout: 3000 });
  // Reset puts both back.
  await p.check('#showFps');
  await p.click('#resetBtn');
  await expect(p.locator('#graphicsMode')).toHaveValue('models');
  await expect(p.locator('#showFps')).not.toBeChecked();
});

test('the FPS number hides in the Level Builder', async ({ game: p }) => {
  await p.evaluate(() => localStorage.setItem('3dgb.settings.v1', JSON.stringify({ showFps: true })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await expect(p.locator('#fpsBox')).toBeVisible({ timeout: 3000 });
  await p.click('#mainBuilderBtn');
  await expect(p.locator('#fpsBox')).toBeHidden({ timeout: 3000 });
});

test('each model fits its hit box, has a face, and switching looks swaps them live', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    const out = {};
    TYPES.forEach((t, i) => {
      const e = still(t, 2 + (i % 5) * 4, 2 + Math.floor(i / 5) * 4);
      e.yaw = 0; // (the hit box doesn't turn: measure the model facing straight)
      step();
      e.root.computeWorldMatrix(true);
      const { min, max } = e.motion.getHierarchyBoundingVectors(true, (m) => m.isEnabled() && (m.isAnInstance || m.isVisible));
      const box = { min: e.pos.map((v, k) => v - e.half[k]), max: e.pos.map((v, k) => v + e.half[k]) };
      const size = e.half.map((h) => h * 2);
      const ax = ['x', 'y', 'z'];
      out[t] = {
        look: e.look,
        out: Math.max(...ax.map((a, k) => Math.max(box.min[k] - min[a], max[a] - box.max[k]) / size[k])),
        fill: Math.min(...ax.map((a, k) => (max[a] - min[a]) / size[k])),
        middle: Math.max(...ax.map((a, k) => Math.abs((min[a] + max[a]) / 2 - e.pos[k]) / size[k])),
        face: e.face,
        hat: Array.isArray(e.hat) && e.hat.length === 3,
        instanced: e.tints.length > 0,
      };
    });
    // Switching to Simple swaps every look on the spot (no faces), and back.
    setGraphics('simple');
    out.simple = g.enemies.list.map((e) => e.look + (e.face ? ':face' : ''));
    out.simpleTemplates = g.enemies.looks.templates.size;
    setGraphics('models');
    out.models = g.enemies.list.map((e) => e.look);
    return out;
  })()`.replace('TYPES', JSON.stringify(TYPES)));
  for (const t of TYPES) {
    const m = r[t];
    expect(m.look, t).toBe('models');
    expect(m.out, `${t}: sticks out past its box`).toBeLessThanOrEqual(0.1);
    expect(m.fill, `${t}: fills its box`).toBeGreaterThanOrEqual(0.8);
    expect(m.middle, `${t}: its middle`).toBeLessThanOrEqual(0.1);
    expect(m.face, `${t}: a face`).toEqual({ eyes: 2, mouth: true });
    expect(m.hat, `${t}: a hat spot`).toBe(true);
    expect(m.instanced, `${t}: instances`).toBe(true);
  }
  expect(r.simple).toEqual(TYPES.map(() => 'simple'));
  expect(r.simpleTemplates).toBe(0); // Simple frees the model templates
  expect(r.models).toEqual(TYPES.map(() => 'models'));
});

test('a model that fails to build falls back to the simple look', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    const lk = g.enemies.looks;
    for (const s of lk.templates.get('crumbSpitter') ?? []) s.dispose();
    lk.templates.delete('crumbSpitter');
    lk.forceFail.add('crumbSpitter');
    const warn = console.warn; let warned = 0; console.warn = () => warned++;
    const a = still('crumbSpitter', 4, 4);
    const b = still('crumbSpitter', 8, 4);
    const c = still('moldyDough', 12, 4);
    console.warn = warn;
    return { a: a.look, b: b.look, other: c.look, warned };
  })()`);
  expect(r).toEqual({ a: 'simple', b: 'simple', other: 'models', warned: 1 });
});

test('looks only: the same shots hit the same enemies in Simple and Models', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    const shots = [];
    for (const v of ['models', 'simple']) {
      setGraphics(v);
      setup();
      TYPES.forEach((t, i) => still(t, 2 + i * 2, 5));
      step();
      const hits = [];
      for (let x = 2; x < 20; x += 0.25) {
        for (const y of [0.1, 0.5, 1, 1.5]) {
          const h = g.enemies.raycastEnemies([x, y, -2], [0, 0, -1]);
          hits.push(h ? h.enemy.type + ':' + h.t.toFixed(3) : '-');
        }
      }
      shots.push(hits);
    }
    return { same: shots[0].join() === shots[1].join(), hits: shots[0].filter((h) => h !== '-').length };
  })()`.replace('TYPES', JSON.stringify(TYPES)));
  expect(r.same).toBe(true);
  expect(r.hits).toBeGreaterThan(20);
});

test('motion: a hit squishes, a windup stretches and leans, the hit box never moves, and a death splats', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    const out = {};
    // A hit: 75% tall and 115% wide for squishTime, and the box stays put.
    const d = still('moldyDough', 4, 4);
    step(5);
    const before = [...d.pos];
    g.enemies.damage(d, 1);
    d.awake = false;
    step();
    out.squish = [d.motion.scaling.y, d.motion.scaling.x];
    out.flash = d.tints[0].instancedBuffers.instanceColor.r;
    out.boxMoved = Math.max(...d.pos.map((v, k) => Math.abs(v - before[k])));
    out.rootAtBox = Math.abs(d.root.position.y - (d.pos[1] - d.half[1]));
    step(Math.ceil(${L.squishTime} * 60) + 1);
    out.after = d.motion.scaling.y;
    out.flashAfter = d.tints[0].instancedBuffers.instanceColor.r;
    // A shield block doesn't squish.
    const w = still('waffleGuard', 10, 4);
    step();
    g.enemies.damage(w, 1, { blocked: true });
    w.awake = false;
    step();
    out.blocked = w.motion.scaling.y;
    // A windup: 115% tall, 92% wide, leaning back.
    w.windup = w.cfg.attackWindup * 0.5;
    step();
    out.stretch = [w.motion.scaling.y, w.motion.scaling.x, w.motion.rotation.x];
    // A squish over a stretch shows the squish, then goes back to the stretch.
    g.enemies.damage(w, 1);
    w.awake = false;
    w.windup = w.cfg.attackWindup * 0.5;
    step();
    out.squishOverStretch = w.motion.scaling.y;
    step(Math.ceil(${L.squishTime} * 60) + 1);
    out.backToStretch = w.motion.scaling.y;
    // Walking hops: it bounces as it moves (the model, not the box).
    const h = still('moldyDough', 4, 9);
    step();
    let top = 0;
    for (let i = 0; i < 60; i++) { h.pos[0] += 0.05; step(); top = Math.max(top, h.motion.position.y); }
    out.hop = top;
    out.hopRoot = Math.abs(h.root.position.y - (h.pos[1] - h.half[1]));
    return out;
  })()`);
  expect(r.squish[0]).toBeCloseTo(L.squishTall, 5);
  expect(r.squish[1]).toBeCloseTo(L.squishWide, 5);
  expect(r.flash).toBeCloseTo(L.flash, 5);
  expect(r.boxMoved).toBeLessThan(1e-9);
  expect(r.rootAtBox).toBeLessThan(1e-9);
  expect(r.after).toBeCloseTo(1, 5);
  expect(r.flashAfter).toBeCloseTo(1, 5);
  expect(r.blocked).toBeCloseTo(1, 5);
  expect(r.stretch[0]).toBeCloseTo(L.stretchTall, 5);
  expect(r.stretch[1]).toBeCloseTo(L.stretchWide, 5);
  expect(r.stretch[2]).toBeCloseTo((-L.stretchLean * Math.PI) / 180, 5);
  expect(r.squishOverStretch).toBeCloseTo(L.squishTall, 5);
  expect(r.backToStretch).toBeCloseTo(L.stretchTall, 5);
  expect(r.hop).toBeGreaterThan(L.hopHeight * 0.9);
  expect(r.hop).toBeLessThanOrEqual(L.hopHeight + 1e-9);
  expect(r.hopRoot).toBeLessThan(1e-9);
});

test('deaths splat (at most 12 at once), and 20 kills leave no meshes behind', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    step();
    g.pickups.clear();
    const base = counts();
    const list = [];
    for (let i = 0; i < 20; i++) list.push(still('moldyDough', 2 + (i % 10) * 1.6, 3 + Math.floor(i / 10) * 2));
    step();
    const sources = new Set(list.map((e) => e.body.sourceMesh));
    for (const e of list) g.enemies.damage(e, 9999);
    const playing = g.enemies.looks.splatting.length;
    step(3);
    const mid = g.enemies.looks.splatting[0]?.node.scaling.y;
    step(Math.ceil(${L.splatTime} * 60) + 2);
    g.pickups.clear(); // (kills drop pickups at random: not what this counts)
    return { sources: sources.size, playing, mid, left: g.enemies.looks.splatting.length, base, now: counts(), enemies: g.enemies.list.length };
  })()`);
  expect(r.sources).toBe(1); // 20 Moldy Doughs share one source mesh
  expect(r.playing).toBe(L.maxSplats);
  expect(r.mid).toBeLessThan(1);
  expect(r.mid).toBeGreaterThan(L.splatTall);
  expect(r.left).toBe(0);
  expect(r.enemies).toBe(0);
  expect(r.now).toEqual(r.base);
});

test("hit flashes and the Yeast Bomb's warning blink show on the models", async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    const s = still('sprinkle', 4, 4);
    step();
    g.enemies.damage(s, 0.5);
    const sprinkleFlash = s.tints[0].instancedBuffers.instanceColor.r;
    // The Yeast Bomb: its own material turns pink and its body blinks.
    const y = still('yeastBomb', 10, 4);
    step();
    const pale = y.ownMat.diffuseColor.g;
    y.awake = true;
    y.fuse = 0;
    let on = 0, off = 0;
    for (let i = 0; i < 20; i++) { step(); if (y.dead) break; y.body.renderOverlay ? on++ : off++; }
    return { sprinkleFlash, yeastOwn: !y.body.isAnInstance, pinker: y.ownMat ? y.ownMat.diffuseColor.g < pale : null, on, off };
  })()`);
  expect(r.sprinkleFlash).toBeCloseTo(L.flash, 5);
  expect(r.yeastOwn).toBe(true);
  expect(r.pinker).toBe(true);
  expect(r.on).toBeGreaterThan(0);
  expect(r.off).toBeGreaterThan(0);
});

test('switching looks in the middle of a warning keeps it going: a Pretzel coil and a Yeast Bomb fuse', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    g.player.reset(cc(10, 12), 0);
    // A Pretzel Roller lined up with you: wait for its coil.
    const e = g.enemies.spawn('pretzelRoller', cc(10, 4), { awake: true });
    let i = 0;
    while (e.mode !== 'coil' && i++ < 600) step();
    step(10);
    const glowBefore = e.ownMat.emissiveColor.r;
    setGraphics('simple');
    const simpleGlow = e.ownMat.emissiveColor.r;
    const wheelOk = !e.wheel.isDisposed() && e.wheel.parent?.parent === e.root;
    let rolled = false;
    for (let k = 0; k < 120 && !rolled; k++) { step(); rolled = e.mode === 'roll' || e.mode === 'dizzy'; }
    setGraphics('models');
    // A Yeast Bomb mid-fuse: switching keeps its swelling and it still pops.
    const y = g.enemies.spawn('yeastBomb', cc(4, 4), { awake: true });
    y.fuse = y.cfg.fuseTime * 0.5;
    step();
    const swell = y.root.scaling.x;
    setGraphics('simple');
    const swellAfter = y.root.scaling.x;
    step(Math.ceil(y.cfg.fuseTime * 60));
    return { coiled: i < 600, glowBefore, simpleGlow, wheelOk, rolled, swell, swellAfter, popped: y.dead === true };
  })()`);
  expect(r.coiled).toBe(true);
  expect(r.glowBefore).toBeGreaterThan(0);
  expect(r.simpleGlow).toBeCloseTo(r.glowBefore, 5);
  expect(r.wheelOk).toBe(true);
  expect(r.rolled).toBe(true);
  expect(r.swell).toBeGreaterThan(1);
  expect(r.swellAfter).toBeCloseTo(r.swell, 5);
  expect(r.popped).toBe(true);
});

test('Chromebook speed: meshes, materials and textures go back after leaving a level and after switching looks', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(`(() => { ${H}
    g.run.screen = null;
    const counts2 = () => { for (let i = 0; i < 3; i++) g.update(1 / 60); return counts(); };
    // (A first visit to a level fills shared caches: warm them up first.)
    g.startLevel(3); g.run.screen = null; counts2();
    g.startLevel(0); g.run.screen = null;
    const start = counts2();
    g.startLevel(3); g.run.screen = null; counts2();
    g.startLevel(0); g.run.screen = null;
    const back = counts2();
    setGraphics('simple'); counts2();
    setGraphics('models');
    const switched = counts2();
    return { start, back, switched, models: g.enemies.list.filter((e) => e.look === 'models').length };
  })()`);
  expect(r.models).toBeGreaterThan(0);
  expect(r.back).toEqual(r.start);
  expect(r.switched).toEqual(r.start);
});

test('holiday skins: a model rebuilt from another color table has those colors, and every recipe has a hat spot', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(() => {
    const lk = window.game.enemies.looks;
    const set = lk.buildTemplates('moldyDough', { dough: [1, 0, 0] });
    const colors = set.templates.body.getVerticesData('color');
    let red = 0;
    for (let i = 0; i < colors.length; i += 4) if (colors[i] === 1 && colors[i + 1] === 0 && colors[i + 2] === 0) red++;
    set.dispose();
    return { red, hats: Object.values(lk.recipes).every((rc) => Array.isArray(rc.hat) && rc.hat.length === 3), count: Object.keys(lk.recipes).length };
  });
  expect(r.red).toBeGreaterThan(100);
  expect(r.hats).toBe(true);
  expect(r.count).toBe(TYPES.length);
});

test('part 1b warnings on the models: the Swirl and Scoop stretch, the Starter stretches while its lid rattles, and poppers and splitters never splat', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    const out = {};
    for (const [t, col] of [['cinnamonSwirl', 4], ['iceCreamScoop', 8]]) {
      const e = still(t, col, 4);
      step();
      const rest = e.motion.scaling.y;
      e.windup = e.cfg.windup * 0.5;
      step();
      out[t] = { rest, tall: e.motion.scaling.y, wide: e.motion.scaling.x, lean: e.motion.rotation.x };
      e.windup = 0;
    }
    // The Starter: only while its lid rattles (the warning before each dough).
    const s = still('sourdoughStarter', 14, 4);
    step();
    const calm = s.motion.scaling.y;
    s.rattling = true;
    step();
    out.starter = { calm, rattle: s.motion.scaling.y, lean: s.motion.rotation.x, lid: !!s.lid && s.lid.parent?.parent?.parent === s.root };
    s.rattling = false;
    // A Popcorn Kernel and a Fortune Cookie die without a splat; a Jelly Bouncer splats.
    const before = g.enemies.looks.splatting.length;
    for (const [t, col] of [['popcornKernel', 4], ['fortuneCookie', 8]]) {
      const e = still(t, col, 9);
      step();
      g.enemies.damage(e, 1e9);
    }
    out.noSplat = g.enemies.looks.splatting.length - before;
    const j = still('jellyBouncer', 14, 9);
    step();
    g.enemies.damage(j, 1e9);
    out.jellySplat = g.enemies.looks.splatting.length - before;
    return out;
  })()`);
  for (const t of ['cinnamonSwirl', 'iceCreamScoop']) {
    expect(r[t].rest, t).toBeCloseTo(1, 5);
    expect(r[t].tall, t).toBeCloseTo(L.stretchTall, 5);
    expect(r[t].wide, t).toBeCloseTo(L.stretchWide, 5);
    expect(r[t].lean, t).toBeCloseTo((-L.stretchLean * Math.PI) / 180, 5);
  }
  expect(r.starter.calm).toBeCloseTo(1, 5);
  expect(r.starter.rattle).toBeCloseTo(L.stretchTall, 5);
  expect(r.starter.lean).toBeCloseTo(0, 5);
  expect(r.noSplat).toBe(0);
  expect(r.jellySplat).toBe(1);
});

test("the Popcorn's warning blink and the Fortune Cookie's crack glow show on the models, and the Starter's jar is see-through", async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup();
    // The Popcorn Kernel: its own material whitens and its body blinks as it puffs up.
    const k = still('popcornKernel', 4, 4);
    step();
    const yellow = k.ownMat.diffuseColor.b;
    k.awake = true;
    k.fuse = 0;
    let on = 0, off = 0, whiter = false;
    for (let i = 0; i < 30; i++) { step(); if (k.dead) break; k.body.renderOverlay ? on++ : off++; whiter ||= k.ownMat.diffuseColor.b > yellow; }
    // The Fortune Cookie: its crack is its own mesh and material, and glows as it cracks.
    const f = still('fortuneCookie', 10, 4);
    step();
    const crackOwn = !!f.crack && !f.crack.isAnInstance && f.crack.material === f.crackMat && f.crack.parent === f.wheel;
    const dark = f.crackMat.emissiveColor.r;
    f.awake = true;
    f.cracking = 0;
    step(Math.floor(f.cfg.crackTime * 60 * 0.7));
    const glow = f.crackMat?.emissiveColor.r ?? -1;
    // Switching looks mid-crack keeps the glow.
    setGraphics('simple');
    const simpleGlow = f.crack.material.emissiveColor.r;
    setGraphics('models');
    const modelsGlow = f.crack.material.emissiveColor.r;
    // The Sourdough jar's glass is its own see-through part.
    const s = still('sourdoughStarter', 16, 4);
    step();
    const glass = s.tints.filter((t) => t.material?.alpha < 1).length;
    return { kernelOwn: !k.body.isAnInstance, on, off, whiter, crackOwn, dark, glow, simpleGlow, modelsGlow, glass };
  })()`);
  expect(r.kernelOwn).toBe(true);
  expect(r.on).toBeGreaterThan(0);
  expect(r.off).toBeGreaterThan(0);
  expect(r.whiter).toBe(true);
  expect(r.crackOwn).toBe(true);
  expect(r.glow).toBeGreaterThan(r.dark);
  expect(r.simpleGlow).toBeCloseTo(r.glow, 5);
  expect(r.modelsGlow).toBeCloseTo(r.glow, 5);
  expect(r.glass).toBe(1);
});

test('bosses: both build in both looks, the phase-2 glow still lights the models, switching mid-windup keeps the attack going, and nothing is left behind', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    const counts2 = () => { for (let i = 0; i < 3; i++) g.update(1 / 60); return counts(); };
    for (const [lv, kind, glowMat] of [[2, 'burntLoaf', 'bossCrack'], [5, 'fruitcake', 'cakeIcing']]) {
      g.run.screen = null; g.startLevel(lv); g.run.screen = null; g.enemies.clear();
      const B = g.boss.boss;
      const o = { kind: B.kind, models: B.look.look, meshes: B.look.meshes.length };
      // The flash covers the whole model (once the fight is on).
      B.state = 'fight';
      g.player.reset([B.pos[0] + 5, B.floorY + 0.1, B.pos[2]], 0);
      g.boss.damage(1); g.update(1 / 60);
      o.flash = B.look.meshes.every((m) => m.renderOverlay);
      // Phase 2: the glowing parts are on the material the glow changes.
      const glowMeshes = B.look.meshes.filter((m) => m.material?.name === glowMat);
      const before = glowMeshes[0]?.material.emissiveColor.clone();
      B.state = 'fight';
      g.boss.damage(B.health - B.cfg.health * B.cfg.phase2.at + 1);
      o.glowParts = glowMeshes.length;
      o.glowChanged = !!before && !before.equals(glowMeshes[0].material.emissiveColor);
      // A windup, then switch looks in the middle of it.
      g.player.reset([B.pos[0] + 5, B.floorY + 0.1, B.pos[2]], 0);
      B.attack = null; B.attackTimer = 0;
      let i = 0;
      while (!B.attack && i++ < 300) g.update(1 / 60);
      for (let k = 0; k < 5; k++) g.update(1 / 60);
      const a = B.attack;
      o.attack = a?.kind ?? null;
      const t = a?.time ?? 0;
      setGraphics('simple');
      o.simple = B.look.look;
      o.sameAttack = B.attack === a && B.attack.time === t;
      o.armOk = !!B.look.arm && !B.look.arm.isDisposed();
      let fired = false;
      for (let k = 0; k < 300 && !fired; k++) { g.update(1 / 60); fired = B.attack !== a; }
      o.fired = fired;
      setGraphics('models');
      o.back = B.look.look;
      out[kind] = o;
    }
    // Counts go back after leaving a boss level and after switching looks.
    g.startLevel(5); g.run.screen = null; counts2();
    g.startLevel(2); g.run.screen = null;
    const start = counts2();
    g.startLevel(5); g.run.screen = null; counts2();
    g.startLevel(2); g.run.screen = null;
    const back = counts2();
    setGraphics('simple'); counts2();
    setGraphics('models');
    const switched = counts2();
    out.counts = { start, back, switched };
    return out;
  })()`);
  for (const kind of ['burntLoaf', 'fruitcake']) {
    const o = r[kind];
    expect(o.kind, kind).toBe(kind);
    expect(o.models, kind).toBe('models');
    expect(o.flash, kind).toBe(true);
    expect(o.glowParts, kind).toBeGreaterThan(0);
    expect(o.glowChanged, kind).toBe(true);
    expect(o.attack, kind).not.toBeNull();
    expect(o.simple, kind).toBe('simple');
    expect(o.sameAttack, kind).toBe(true);
    expect(o.armOk, kind).toBe(true);
    expect(o.fired, kind).toBe(true);
    expect(o.back, kind).toBe('models');
  }
  expect(r.counts.back).toEqual(r.counts.start);
  expect(r.counts.switched).toEqual(r.counts.start);
});

test('Chromebook speed: on Level 6, with every kind of enemy, Models draws far fewer meshes than Simple', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    for (const mode of ['simple', 'models']) {
      setGraphics(mode);
      g.run.screen = null; g.startLevel(5); g.run.screen = null;
      for (let i = 0; i < 3; i++) g.update(1 / 60);
      // Each source mesh is about one draw call, however many instances it has.
      const srcs = new Set();
      for (const e of g.enemies.list) {
        for (const m of e.root.getChildMeshes(false)) {
          if (m.isEnabled() && (m.isVisible || m.isAnInstance)) srcs.add(m.isAnInstance ? m.sourceMesh : m);
        }
      }
      out[mode] = { sources: srcs.size, types: new Set(g.enemies.list.map((e) => e.type)).size, looks: [...new Set(g.enemies.list.map((e) => e.look))] };
    }
    return out;
  })()`);
  expect(r.models.looks).toEqual(['models']);
  expect(r.models.types).toBeGreaterThanOrEqual(13); // (Level 6 has every kind but the split-off shards)
  expect(r.models.sources).toBeLessThan(r.simple.sources / 3);
});
