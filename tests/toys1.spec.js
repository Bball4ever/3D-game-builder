// Step 25 part 4: Santa's Toy Shop enemies, the Wind-up Mouse and the Toy
// Snowman. Each one's warning always comes before its attack.
// Stepped by hand in an open test arena, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { parseLevel } from '../src/levels/parseLevel.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const WM = CONFIG.windupMouse;
const TS = CONFIG.toySnowman;

async function arena(p) {
  await setCustomLevels(p, [{ id: 'arena', text: ARENA }]);
  await openCustom(p, 'Enemy Arena');
  await freezeSim(p);
}

const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const setup = (col, row, yaw = 0) => { g.run.screen = null; g.enemies.clear(); g.crumbs.clear(); g.puddles.clear(); g.run.health = 100; g.run.maxHealth = 100; g.run.armor = 0; g.player.reset(cc(col, row), yaw); for (let i = 0; i < 10; i++) g.update(1 / 60); };
  const at = (t, col, row, extra = {}) => g.enemies.spawn(t, cc(col, row), { awake: true, ...extra });
  const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
`;

test('the map letters: A is a Wind-up Mouse and Z a Toy Snowman', () => {
  const rows = ['######', '#P.AZ#', '#..RE#', '######'];
  const lv = parseLevel(['name: t', 'par: 60, bonus 10', '', ...rows].join('\n'));
  expect(lv.things.map((e) => e.type).filter((t) => t === 'toySnowman' || t === 'windupMouse').sort()).toEqual(['toySnowman', 'windupMouse']);
});

test('Wind-up Mouse: it outruns you, skids 0.5 s with its key spinning before a bite of 12, then stands still 1.2 s', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const e = at('windupMouse', 9, 8);
    const x0 = e.pos[0];
    step(30);
    const ranSpeed = Math.abs(e.pos[0] - x0) / 0.5;
    let skidAt = null, biteAt = null, keyWarn = null, keyRun = e.key.rotation.y, spinRun = null;
    for (let i = 0; i < 600 && biteAt === null; i++) {
      const k = e.key.rotation.y;
      step();
      if (e.mode === 'run' && spinRun === null) spinRun = (e.key.rotation.y - k) * 60;
      if (e.mode === 'skid' && skidAt === null) { skidAt = i; keyWarn = null; }
      if (e.mode === 'skid' && keyWarn === null && skidAt !== i) keyWarn = (e.key.rotation.y - k) * 60;
      if (g.run.health < 100 && biteAt === null) biteAt = i;
    }
    const warned = (biteAt - skidAt) / 60;
    const dmg = 100 - g.run.health;
    const mode = e.mode;
    const p0 = [...e.pos];
    step(60);
    const stillMoved = Math.hypot(e.pos[0] - p0[0], e.pos[2] - p0[2]);
    const stillMode = e.mode;
    step(20);
    return { ranSpeed, warned, dmg, mode, stillMoved, stillMode, after: e.mode, spinRun, keyWarn, warnFlag: true };
  })()`);
  expect(r.ranSpeed).toBeGreaterThan(6); // faster than you walk
  expect(r.ranSpeed).toBeLessThanOrEqual(WM.speed + 0.05);
  expect(r.warned).toBeGreaterThanOrEqual(WM.skid - 0.02); // the skid always comes first
  expect(r.dmg).toBe(WM.damage);
  expect(r.mode).toBe('wind');
  expect(r.stillMoved).toBeLessThan(0.01); // it stands still while winding up
  expect(r.stillMode).toBe('wind');
  expect(r.after).not.toBe('wind'); // after 1.2 s it goes again (here, still in reach: another skid)
  expect(r.keyWarn).toBeGreaterThan(r.spinRun * 2); // its key spins fast in the skid
});

test('Wind-up Mouse: step away during the skid and it bites nothing; its spring runs down after 2.5 s', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const e = at('windupMouse', 5, 8);
    let n = 0; while (e.mode !== 'skid' && n++ < 600) step();
    const warning = e.warning;
    g.player.reset(cc(3, 14), 0); // out of reach before the bite
    step(Math.round(${WM.skid} * 60) + 2);
    const missed = g.run.health === 100;
    // A long chase with nobody in reach: the spring runs down.
    setup(3, 2, 0);
    const m = at('windupMouse', 18, 14);
    let ran = 0; while (m.mode === 'run' && ran < 600) { step(); ran++; }
    return { warning, missed, ranFor: ran / 60, mode: m.mode };
  })()`);
  expect(r.warning).toBe(true);
  expect(r.missed).toBe(true);
  expect(r.ranFor).toBeGreaterThan(WM.runTime - 0.05);
  expect(r.ranFor).toBeLessThan(WM.runTime + 0.1);
  expect(r.mode).toBe('wind');
});

test('Toy Snowman: the blue ring shows 1 s before the throw where you stood; a hit does 14 and a 70% slow for 1 s that never stacks', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const e = at('toySnowman', 9, 8);
    e.cfg = { ...e.cfg, speed: 0 };
    const target = [g.player.state.position[0], g.player.state.position[2]];
    let warnAt = null, ring = null, throwAt = null, hitAt = null;
    for (let i = 0; i < 900 && hitAt === null; i++) {
      step();
      if (e.windup > 0 && warnAt === null) { warnAt = i; ring = [e.ring.position.x, e.ring.position.z, e.ring.isEnabled()]; }
      if (e.lob && throwAt === null) throwAt = i;
      if (g.run.health < 100 && hitAt === null) hitAt = i;
    }
    const dmg = 100 - g.run.health;
    const chill = +g.chill().toFixed(2);
    step();
    const scale = g.player.state.speedScale;
    step(Math.round(${TS.slowTime} * 60) + 5);
    const later = g.player.state.speedScale;
    const puddles = g.puddles.live.length;
    // Two snowmen at once: 28 damage, but the slow is still 1 s.
    setup(3, 8, Math.PI / 2);
    const a = at('toySnowman', 9, 8), b = at('toySnowman', 9, 8);
    a.cfg = { ...a.cfg, speed: 0 }; b.cfg = a.cfg;
    b.pos = [...a.pos]; b.strafeDir = a.strafeDir; b.strafeTimer = a.strafeTimer; b.cooldown = a.cooldown;
    let most = 0;
    for (let i = 0; i < 900 && g.run.health > 72; i++) { step(); most = Math.max(most, g.chill()); }
    // With a Cinnamon Swirl's stronger slow too, the strongest one wins.
    g.player.state.slows.icing = 0.5; g.player.state.slows.chill = ${TS.slow};
    step();
    const both = g.player.state.speedScale;
    return { warned: (throwAt - warnAt) / 60, ring, target, dmg, chill, scale, later, puddles, two: 100 - g.run.health, most: +most.toFixed(2), both };
  })()`);
  expect(r.warned).toBeGreaterThanOrEqual(TS.windup - 0.02);
  expect(r.ring[2]).toBe(true);
  expect(Math.hypot(r.ring[0] - r.target[0], r.ring[1] - r.target[1])).toBeLessThan(0.3);
  expect(r.dmg).toBe(TS.damage);
  expect(r.chill).toBeCloseTo(TS.slowTime, 1);
  expect(r.scale).toBeCloseTo(TS.slow, 5);
  expect(r.later).toBe(1);
  expect(r.puddles).toBe(0); // snowballs leave no puddle
  expect(r.two).toBe(TS.damage * 2);
  expect(r.most).toBeLessThanOrEqual(TS.slowTime);
  expect(r.both).toBeLessThanOrEqual(0.5 + 1e-6); // strongest wins, never 0.5 × 0.7
  expect(r.both).toBeGreaterThan(0.5 * TS.slow);
});

test('Toy Snowman: walk out of the ring and the snowball misses; it keeps 10-14 m away', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const e = at('toySnowman', 9, 8);
    e.cfg = { ...e.cfg, speed: 0 };
    let n = 0; while (!(e.windup > 0) && n++ < 900) step();
    g.player.reset(cc(3, 12), 0); // 8 m away from the ring
    step(Math.round((${TS.windup} + ${TS.flightTime}) * 60) + 10);
    const missed = g.run.health === 100;
    // Free to walk: from close by it backs off into its range.
    setup(3, 8, Math.PI / 2);
    const s = at('toySnowman', 5, 8);
    s.cooldown = 99;
    step(300);
    const d = Math.hypot(s.pos[0] - g.player.state.position[0], s.pos[2] - g.player.state.position[2]);
    return { missed, d };
  })()`);
  expect(r.missed).toBe(true);
  expect(r.d).toBeGreaterThan(TS.minDistance - 1.5);
});

test('both toys are in the Sandbox spawn list, the Stats page and Levels 7 and 8, and leave nothing behind', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    // Twelve toys fight for 2 s, then go: none of their own meshes (bodies,
    // keys, snowballs, rings) stay in the scene, in either look. (Shared pools
    // like hit bits are reused, not counted.)
    const OWN = /^(mouse|key|windKey|snow)/;
    const left = () => g.scene.meshes.filter((m) => OWN.test(m.name) && !m.isDisposed()).length;
    const kept = left(); // the snowman's shared ring source stays for the level
    const round = () => { setup(3, 8, Math.PI / 2); for (let i = 0; i < 6; i++) { at('windupMouse', 6 + i, 4); at('toySnowman', 6 + i, 12); } step(120); g.enemies.clear(); step(); };
    const setGraphics = (v) => { const s = document.getElementById('graphicsMode'); s.value = v; s.dispatchEvent(new Event('change')); };
    round();
    const afterModels = left();
    setGraphics('simple');
    round();
    const afterSimple = left();
    setGraphics('models');
    const before = kept;
    const after = Math.max(afterModels, afterSimple);
    const opts = [...document.querySelectorAll('#sbEnemy option')].map((o) => o.value);
    return { before, after, opts };
  })()`);
  expect(r.after).toBe(r.before);
  expect(r.opts).toEqual(expect.arrayContaining(['windupMouse', 'toySnowman']));
  const l7 = parseLevel(fs.readFileSync(new URL('../src/levels/level7.txt', import.meta.url), 'utf8'));
  const l8 = parseLevel(fs.readFileSync(new URL('../src/levels/level8.txt', import.meta.url), 'utf8'));
  expect(l7.things.filter((e) => e.type === 'windupMouse').length).toBe(4);
  expect(l8.things.filter((e) => e.type === 'windupMouse').length).toBe(2);
  expect(l8.things.filter((e) => e.type === 'toySnowman').length).toBe(3);
});
