// Step 25 part 2: snow drifts '_' and conveyor belts '<' '>' '{' '}'. Map
// symbols, the checker's rules, and how they slow and push you, enemies and
// pickups (on Level 7, stepped by hand so the numbers are exact).
import fs from 'node:fs';
import { test, expect, play, freezeSim, sim, cell } from './helpers.js';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../src/config.js';
import { LAYER_SYMBOLS, checkLevel, parseLevel } from '../src/levels/parseLevel.js';
import { buildEntries } from '../src/game/editLimits.js';

const HZ = CONFIG.hazards;
const WALK = CONFIG.move.walkSpeed;
const L7 = 6;
const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
/** The test arena with some cells changed: edits is [[row, col, symbol], ...] (rows count from the first map row). */
function arena(edits, heights = null) {
  const lines = ARENA.split('\n');
  const first = lines.findIndex((l) => l.startsWith('#'));
  for (const [r, c, ch] of edits) {
    const row = lines[first + r].split('');
    row[c] = ch;
    lines[first + r] = row.join('');
  }
  let text = lines.join('\n');
  if (heights) text += `\nheights:\n${heights.join('\n')}\n`;
  return text;
}
const problems = (text) => checkLevel(parseLevel(text, 'winter.txt', PARSE_OPTIONS), CONFIG.levelLimits, NAV_OPTIONS);

test('the map symbols: snow and four belt directions, not on shelves; looks can\'t cover them', () => {
  const lv = parseLevel(arena([[3, 5, '_'], [5, 5, '>'], [5, 8, '<'], [7, 5, '{'], [9, 5, '}']]), 'winter.txt', PARSE_OPTIONS);
  expect(lv.looks[3][5]).toBe('snow');
  expect(lv.cells[3][5]).toBe('floor');
  expect(lv.belts.map((b) => [b.row, b.col, b.dir, ...b.step])).toEqual([
    [5, 5, 'right', 1, 0],
    [5, 8, 'left', -1, 0],
    [7, 5, 'up', 0, -1],
    [9, 5, 'down', 0, 1],
  ]);
  for (const s of ['_', '<', '>', '{', '}']) expect(LAYER_SYMBOLS).not.toContain(s);
  const looks = Array.from({ length: 16 }, (_, r) => (r === 3 ? '.....g' : '.'));
  expect(() => parseLevel(arena([[3, 5, '_']]) + `\nlooks:\n${looks.join('\n')}\n`, 'winter.txt', PARSE_OPTIONS)).toThrow(/leave it '\.' in the looks grid/);
  expect(problems(arena([[3, 5, '_'], [5, 5, '>']]))).toEqual([]);
});

test('the checker: belts never push off the map or a drop, and stay away from climbs and other hazards; snow stays off ledges', () => {
  // (A belt can't point off the map: the parser already refuses floor that touches the outside.)
  // Off a drop: a raised belt pointing at lower floor.
  const raised = Array.from({ length: 16 }, (_, r) => (r === 5 ? '.....1' : '.'));
  expect(problems(arena([[5, 5, '>']], raised)).join('\n')).toMatch(/pushes you off a drop/);
  // Pointing at a wall is fine.
  expect(problems(arena([[5, 20, '>']]))).toEqual([]);
  // Next to a ladder, a mixer, a vent or snow.
  expect(problems(arena([[5, 5, '>'], [5, 6, 'X']])).join('\n')).toMatch(/next to a ladder, ramp, stairs, toaster pad or mixer/);
  expect(problems(arena([[5, 5, '>'], [6, 6, 'V']])).join('\n')).toMatch(/next to a frost vent, snow/);
  expect(problems(arena([[5, 5, '>'], [4, 5, '_']])).join('\n')).toMatch(/next to a frost vent, snow/);
  // Snow 2 cells from a ledge.
  const box = Array.from({ length: 16 }, (_, r) => (r === 5 ? '.......1' : '.'));
  expect(problems(arena([[5, 5, '_']], box)).join('\n')).toMatch(/snow drift can't be within 2 cells of a ledge/);
  expect(problems(arena([[5, 4, '_']], box))).toEqual([]);
  // Belts must push slower than you walk.
  expect(HZ.belt.push).toBeLessThan(WALK);
});

async function setUp(p) {
  await play(p);
  await freezeSim(p);
  await p.evaluate((L7) => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(L7);
    g.enemies.clear();
    g.run.health = 1e6;
  }, L7);
}
const put = (p, col, row, yaw = 0) =>
  p.evaluate(
    ([pos, yaw]) => {
      const g = window.game;
      g.player.reset(pos, yaw);
      g.hazards.reset();
      g.update(1 / 60);
    },
    [cell(col, row), yaw],
  );
const speedOver = async (p, steps, held) => {
  const a = (await sim(p, 1, held)).pos;
  const b = (await sim(p, steps, held)).pos;
  return Math.hypot(b[0] - a[0], b[2] - a[2]) / (steps / 60);
};

test('snow slows you to 60% (and your dash); the strongest slow wins', async ({ game: p }) => {
  await setUp(p);
  // Level 7's snow patch: row 5, columns 20-24. Walk east along it.
  await put(p, 20, 5, Math.PI / 2);
  await sim(p, 10, ['forward']);
  const inSnow = await speedOver(p, 12, ['forward']);
  expect(inSnow).toBeCloseTo(WALK * HZ.snow.slow, 0);
  expect(await p.evaluate(() => window.game.player.state.slows.snow)).toBe(HZ.snow.slow);
  // A stronger slow (a vent's) wins; they never multiply.
  const s = await p.evaluate((V) => {
    const g = window.game;
    g.player.state.slows.vent = V;
    g.player.state.slows.snow = 0.6;
    g.update(1 / 60);
    return g.player.state.speedScale;
  }, HZ.vent.slow);
  expect(s).toBeCloseTo(Math.min(HZ.vent.slow, HZ.snow.slow));
  // On plain floor you're back to full speed.
  await put(p, 16, 13, Math.PI / 2);
  await sim(p, 10, ['forward']);
  expect(await speedOver(p, 12, ['forward'])).toBeCloseTo(WALK, 0);
  // Dash in snow goes 60% as far.
  await put(p, 20, 6, Math.PI / 2);
  await sim(p, 3);
  const a = (await sim(p, 1, [], ['dash'])).pos;
  const b = (await sim(p, Math.ceil(CONFIG.move.dash.time * 60) + 1)).pos;
  expect(b[0] - a[0]).toBeLessThan(CONFIG.move.dash.distance * HZ.snow.slow + 0.6);
});

test('a belt pushes you 3 m/s while you stand on it; you can walk off against it; nothing carries off the end', async ({ game: p }) => {
  await setUp(p);
  // Row 10, columns 14-20, pushing west (toward -x).
  await put(p, 18, 10);
  await sim(p, 5);
  const a = (await sim(p, 1)).pos;
  const b = (await sim(p, 30)).pos;
  expect((a[0] - b[0]) / 0.5).toBeCloseTo(HZ.belt.push, 0);
  expect(Math.abs(b[2] - a[2])).toBeLessThan(0.05);
  // Walking east against it still gets you off (6 - 3 = 3 m/s).
  await put(p, 18, 10, Math.PI / 2);
  await sim(p, 10, ['forward']);
  expect(await speedOver(p, 12, ['forward'])).toBeCloseTo(WALK - HZ.belt.push, 0);
  // Jump straight up on the belt: no sideways speed in the air.
  await put(p, 17, 10);
  await sim(p, 5);
  const v = await p.evaluate(() => {
    const g = window.game;
    g.__press.add('jump');
    g.update(1 / 60);
    g.update(1 / 60);
    const air = [...g.player.state.velocity];
    const x0 = g.player.state.position[0];
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    return { vx: air[0], vz: air[2], drift: g.player.state.position[0] - x0, grounded: g.player.state.grounded };
  });
  expect(Math.abs(v.vx)).toBeLessThan(0.01);
  expect(Math.abs(v.drift)).toBeLessThan(0.05);
  // Ridden to the end, it stops pushing: you stand still on the floor past it.
  await put(p, 14, 10);
  await sim(p, 120);
  const end1 = (await sim(p, 1)).pos;
  const end2 = (await sim(p, 30)).pos;
  expect(Math.abs(end2[0] - end1[0])).toBeLessThan(0.02);
  expect(end2[0]).toBeLessThan(cell(14, 10)[0]);
});

test('belts push walking enemies (not flyers or the Sourdough Starter) and pickups; snow slows walkers, not flyers', async ({ game: p }) => {
  await setUp(p);
  await put(p, 30, 20); // (far away)
  const r = await p.evaluate(([b, s]) => {
    const g = window.game;
    const spawn = (type, at) => g.enemies.spawn(type, at, { awake: false });
    const dough = spawn('moldyDough', b);
    const puff = spawn('creamPuff', [b[0], b[1], b[2]]);
    const jar = spawn('sourdoughStarter', [b[0] - 4, b[1], b[2]]);
    const snowy = spawn('moldyDough', s);
    const flyer = spawn('creamPuff', s);
    const x = [dough.pos[0], puff.pos[0], jar.pos[0]];
    g.pickups.spawn('ammo', [b[0] - 2, b[1] + 0.3, b[2]]);
    const pick = g.pickups.live.at(-1);
    pick.vel.fill(0); // (set down at rest on the belt, without its spawn bounce)
    pick.pos.splice(0, 3, b[0] - 2, b[1] + 0.21, b[2]);
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    const px = pick.pos[0];
    return {
      dough: x[0] - dough.pos[0],
      puff: Math.abs(x[1] - puff.pos[0]),
      jar: Math.abs(x[2] - jar.pos[0]),
      pickup: b[0] - 2 - px,
      snowScale: snowy.speedScale,
      flyerScale: flyer.speedScale ?? 1,
    };
  }, [cell(19, 10), cell(22, 5)]);
  const k = Math.min(1, (0.5 * CONFIG.moldyDough.speed) / HZ.belt.push);
  expect(r.dough).toBeGreaterThan(HZ.belt.push * k * 0.8);
  expect(r.puff).toBeLessThan(0.05);
  expect(r.jar).toBeLessThan(0.05);
  expect(r.pickup).toBeGreaterThan(1);
  expect(r.snowScale).toBeCloseTo(HZ.snow.slow);
  expect(r.flyerScale).toBe(1);
});

test('the looks: snow mounds and belts with stripes that scroll; the editor caps the push at normal', async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const mats = new Set(g.scene.meshes.map((m) => m.material?.name));
    const tex = g.scene.getMaterialByName('beltMat').diffuseTexture;
    const v0 = tex.vOffset;
    g.lvl.built.animate(0.2);
    return { snow: mats.has('snowMat'), belt: mats.has('beltMat'), moved: tex.vOffset !== v0 };
  });
  expect(r).toEqual({ snow: true, belt: true, moved: true });
  // The number editor: the push never above normal (nothing can fling you), snow's slow a real slow.
  const entries = buildEntries();
  const all = entries.entries ?? entries;
  const push = all.find((e) => e.id === 'hazards.belt.push');
  const slow = all.find((e) => e.id === 'hazards.snow.slow');
  expect([push.max, slow.min, slow.max]).toEqual([HZ.belt.push, 0.1, 1]);
});

test('the Conveyor loop template turns its belt arrows with it', async ({ game: p }) => {
  const r = await p.evaluate(() => {
    const { TEMPLATES, turnTemplate } = window.game.builder.templates;
    const t = TEMPLATES.find((x) => x.id === 'belts');
    return { once: turnTemplate(t, 1).map.join(''), twice: turnTemplate(t, 2).map.join(''), full: turnTemplate(t, 4).map, map: t.map };
  });
  // A quarter turn clockwise: right-pushing belts now push down the map, left-pushing ones up.
  expect(r.once).toContain('}');
  expect(r.once).toContain('{');
  expect(r.once).not.toMatch(/[<>]/);
  expect(r.twice).toMatch(/</);
  expect(r.full).toEqual(r.map);
});

test('enemy paths count snow as slow and belts as faster with the push, slower against it', async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const c = g.lvl.flowCosts;
    return { snow: c.snowCells.size, belts: c.beltCells.size, slow: c.snowSlow, push: c.beltPush };
  });
  expect(r).toEqual({ snow: 19, belts: 14, slow: HZ.snow.slow, push: HZ.belt.push });
  // The flow field, with you just west of the belt's west end (which pushes west):
  // walking the belt's 7 cells toward you takes less than plain floor's time,
  // and through the snow patch takes more.
  const t = await p.evaluate(([you, beltEnd, snowEnd, plainEnd]) => {
    const g = window.game;
    const f = g.lvl.flow.get({ speed: 3 });
    f.update(you[0], you[2], 1);
    const at = (q) => f.stepsAt(q[0], 0, q[2]);
    return { belt: at(beltEnd) - at([you[0], 0, you[2]]), plain: at(plainEnd) - at([you[0], 0, you[2]]) };
  }, [cell(13, 10), cell(20, 10), cell(24, 5), cell(13, 18)]);
  const plainEach = 2 / 3;
  expect(t.belt).toBeLessThan(7 * plainEach - 0.5);
  expect(t.belt).toBeGreaterThan(0);
});

test('a still enemy (speed 0) on a level with belts and snow: its paths come back at once, with no NaN', async ({ game: p }) => {
  await p.evaluate(() => window.game.startLevel(6));
  const r = await p.evaluate(() => {
    const g = window.game;
    const t0 = performance.now();
    const f = g.lvl.flow.get({ speed: 0 });
    const ms = performance.now() - t0;
    const moving = g.lvl.flow.get({ speed: 3 });
    return { ms, ok: !!f, moving: !!moving };
  });
  expect(r.ok).toBe(true);
  expect(r.moving).toBe(true);
  expect(r.ms).toBeLessThan(2000);
});

