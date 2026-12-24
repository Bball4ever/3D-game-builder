// Step 22 part 1a: the Graphics setting (Models or Simple), Show FPS, and the
// first 8 enemy models: built in code, fitting their hit boxes, with faces,
// squash and stretch, hit flashes, and switching looks mid-level.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom, play } from './helpers.js';
import { CONFIG } from '../src/config.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const L = CONFIG.looks;
const TYPES = ['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkle', 'creamPuff', 'pretzelRoller', 'waffleGuard'];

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
  const pooled = (m) => ['coin', 'donut', 'ammo', 'bomb', 'stashAmmo'].includes(m.name) && !m.isEnabled();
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
      const e = still(t, 2 + (i % 4) * 4, 3 + Math.floor(i / 4) * 4);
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
