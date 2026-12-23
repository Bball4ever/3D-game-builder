// Step 19 part 2: the Cinnamon Swirl, Ice Cream Scoop, Jelly Donut Bouncer
// and Fortune Cookie. Each one's warning always comes before its attack.
// Stepped by hand in open test arenas, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom, startLevel, play } from './helpers.js';
import { CONFIG } from '../src/config.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
// A wall down the middle (column 11), a box (2 m, columns 14-16, rows 9-11),
// a counter (6 m, columns 14-16, rows 3-5) and grease (columns 2-3, rows 2-3).
const ARENA2 = fs.readFileSync(new URL('./maps/arena2.txt', import.meta.url), 'utf8');
const SW = CONFIG.cinnamonSwirl;
const SC = CONFIG.iceCreamScoop;
const JB = CONFIG.jellyBouncer;
const FC = CONFIG.fortuneCookie;

async function arena(p, text = ARENA, name = 'Enemy Arena') {
  await setCustomLevels(p, [{ id: 'arena', text }]);
  await openCustom(p, name);
  await freezeSim(p);
}

const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const setup = (col, row, yaw = 0, feet = 0) => { g.run.screen = null; g.enemies.clear(); g.crumbs.clear(); g.puddles.clear(); g.run.health = 100; g.run.maxHealth = 100; g.run.armor = 0; const c = cc(col, row); c[1] = feet; g.player.reset(c, yaw); for (let i = 0; i < 10; i++) g.update(1 / 60); };
  const at = (t, col, row, extra = {}, feet = 0) => { const c = cc(col, row); c[1] = feet; return g.enemies.spawn(t, c, { awake: true, ...extra }); };
  const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
`;

test('Cinnamon Swirl: the icing arc shows first; the ribbon does 15 and a 1.5 s slow that never stacks; jumping it or a wall means no hit', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const e = at('cinnamonSwirl', 8, 8);
    let warnAt = null, hitAt = null, arcOn = false, slowAfter = null;
    for (let i = 0; i < 600 && hitAt === null; i++) {
      step();
      if (e.windup > 0 && warnAt === null) { warnAt = i / 60; arcOn = e.arcMark.isEnabled(); }
      if (g.run.health < 100 && hitAt === null) hitAt = i / 60;
    }
    const dmg = 100 - g.run.health;
    const icing = +g.icing().toFixed(2);
    step();
    const scale = g.player.state.speedScale;
    step(Math.round(${SW.slowTime} * 60) + 5);
    const scaleLater = g.player.state.speedScale;
    // Two at once: 30 damage, but the slow is still 1.5 s (it never adds up).
    setup(3, 8, Math.PI / 2);
    const a = at('cinnamonSwirl', 8, 8), b = at('cinnamonSwirl', 8, 8);
    b.pos = [...a.pos]; b.strafeDir = a.strafeDir; b.strafeTimer = a.strafeTimer; b.cooldown = a.cooldown;
    let maxIcing = 0;
    for (let i = 0; i < 600 && g.run.health > 70; i++) { step(); maxIcing = Math.max(maxIcing, g.icing()); }
    const two = { dmg: 100 - g.run.health, maxIcing: +maxIcing.toFixed(2) };
    // Jump it: in the air above the ribbon at the whip, no hit.
    setup(3, 8, Math.PI / 2);
    const j = at('cinnamonSwirl', 8, 8);
    let n = 0; while (!(j.windup > 0) && n++ < 600) step();
    while (j.windup > 0.25) step();
    g.__press.add('jump');
    let feetAtWhip = null;
    while (j.windup > 0) { step(); if (!(j.windup > 0)) feetAtWhip = g.player.feetY; }
    step(20);
    const jumped = { feetAtWhip: +feetAtWhip.toFixed(2), health: g.run.health };
    return { warnAt, hitAt, arcOn, dmg, icing, scale, scaleLater, two, jumped };
  })()`);
  expect(r.arcOn).toBe(true);
  expect(r.hitAt - r.warnAt).toBeCloseTo(SW.windup, 1); // the warning comes first, every time
  expect(r.dmg).toBe(SW.damage);
  expect(r.icing).toBeCloseTo(SW.slowTime, 1);
  expect(r.scale).toBeCloseTo(SW.slow, 5);
  expect(r.scaleLater).toBe(1);
  expect(r.two.dmg).toBe(SW.damage * 2);
  expect(r.two.maxIcing).toBeCloseTo(SW.slowTime, 1);
  expect(r.jumped.feetAtWhip).toBeGreaterThan(SW.ribbonHeight);
  expect(r.jumped.health).toBe(100);

  // A wall between you: no hit, even mid-whip.
  await setCustomLevels(p, [{ id: 'arena', text: ARENA2 }]);
  await openCustom(p, 'Enemy Arena 2');
  await freezeSim(p);
  const wall = await p.evaluate(`(() => { ${H}
    setup(10, 8, Math.PI / 2);
    const e = at('cinnamonSwirl', 12, 8);
    step();
    e.whipYaw = -Math.PI / 2; e.windup = 0.05; e.cooldown = 99;
    step(30);
    return g.run.health;
  })()`);
  expect(wall).toBe(100);
});

test('Ice Cream Scoop: the pink ring is where you stood; the lob lands there; a slippery puddle that adds to grease, lasts 4 s, at most 6', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const e = at('iceCreamScoop', 10, 8);
    e.cfg = { ...e.cfg, speed: 0 };
    let warnAt = null, ring = null, landAt = null, hitAt = null;
    for (let i = 0; i < 900 && landAt === null; i++) {
      step();
      if (e.windup > 0 && warnAt === null) { warnAt = i / 60; ring = [e.ring.position.x, e.ring.position.z]; }
      if (g.run.health < 100 && hitAt === null) hitAt = i / 60;
      if (g.puddles.live.length && landAt === null) landAt = i / 60;
    }
    const pud = g.puddles.live[0];
    const dmg = 100 - g.run.health;
    step(2);
    const greasy = g.player.state.onGrease;
    g.enemies.clear();
    step(Math.round(${SC.puddleTime} * 60) + 5);
    const after = g.puddles.live.length;
    // Move once the ring shows: it misses.
    setup(3, 8, Math.PI / 2);
    const m = at('iceCreamScoop', 10, 8);
    m.cfg = { ...m.cfg, speed: 0 };
    let n = 0; while (!(m.windup > 0) && n++ < 900) step();
    g.player.reset(cc(3, 10), Math.PI / 2);
    n = 0; while (!g.puddles.live.length && n++ < 300) step();
    const moved = 100 - g.run.health;
    // At most 6 puddles.
    for (let i = 0; i < 9; i++) g.puddles.spawn([10 + i, 0, -10]);
    return { warnAt, ring, landAt, hitAt, dmg, greasy, puddle: [pud.pos[0], pud.pos[2]], after, moved, cap: g.puddles.live.length };
  })()`);
  expect(r.landAt - r.warnAt).toBeCloseTo(SC.windup + SC.flightTime, 1);
  expect(r.hitAt).toBeGreaterThanOrEqual(r.landAt);
  expect(r.dmg).toBe(SC.damage);
  expect(Math.hypot(r.puddle[0] - r.ring[0], r.puddle[1] - r.ring[1])).toBeLessThan(0.05);
  expect(r.greasy).toBe(true);
  expect(r.after).toBe(0);
  expect(r.moved).toBe(0);
  expect(r.cap).toBe(SC.maxPuddles);

  // Puddles add to a real grease spill (never wipe it out), and only count at their height.
  await setCustomLevels(p, [{ id: 'arena', text: ARENA2 }]);
  await openCustom(p, 'Enemy Arena 2');
  await freezeSim(p);
  const g2 = await p.evaluate(`(() => { ${H}
    setup(2, 2);
    g.puddles.spawn([cc(8, 8)[0], 0, cc(8, 8)[2]]);
    step(3);
    const onSpill = g.player.state.onGrease;
    setup(15, 10, 0, 2); // on the box, 2 m up
    g.puddles.spawn([cc(15, 10)[0], 0, cc(15, 10)[2]]); // on the floor under it
    step(3);
    const onBox = g.player.state.onGrease;
    return { onSpill, onBox };
  })()`);
  expect(g2).toEqual({ onSpill: true, onBox: false });
});

test('Jelly Bouncer: the red ring shows where it lands; the shockwave does 20 and knocks you back; jump it; never through a wall or more than 2 m up', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    setup(3, 8, Math.PI / 2);
    const e = at('jellyBouncer', 8, 8);
    let up = null, ring = null, down = null, hitAt = null, push = 0;
    for (let i = 0; i < 600 && hitAt === null; i++) {
      step();
      if (e.hop && up === null) { up = i / 60; ring = [e.ring.position.x, e.ring.position.z]; }
      if (up !== null && !e.hop && down === null) down = i / 60;
      if (g.run.health < 100 && hitAt === null) { hitAt = i / 60; push = Math.hypot(g.player.state.velocity[0], g.player.state.velocity[2]); }
    }
    const land = [e.pos[0], e.pos[2]];
    const dmg = 100 - g.run.health;
    // Jump just before it lands: no hit.
    setup(3, 8, Math.PI / 2);
    const j = at('jellyBouncer', 8, 8);
    let n = 0; while (!j.hop && n++ < 600) step();
    while (j.hop && j.hop.t < ${JB.flightTime} - 0.25) step();
    g.__press.add('jump');
    step(40);
    return { up, ring, down, hitAt, land, dmg, push, jumped: g.run.health };
  })()`);
  expect(r.down - r.up).toBeCloseTo(JB.flightTime, 1); // the ring shows for the whole flight
  expect(Math.hypot(r.land[0] - r.ring[0], r.land[1] - r.ring[1])).toBeLessThan(0.1);
  expect(r.hitAt).toBeCloseTo(r.down, 1);
  expect(r.dmg).toBe(JB.damage);
  expect(r.push).toBeGreaterThan(2);
  expect(r.jumped).toBe(100);

  await setCustomLevels(p, [{ id: 'arena', text: ARENA2 }]);
  await openCustom(p, 'Enemy Arena 2');
  await freezeSim(p);
  const w = await p.evaluate(`(() => { ${H}
    // A wall between you: it never bounces through it.
    setup(9, 8, Math.PI / 2);
    const e = at('jellyBouncer', 13, 8);
    let minX = Infinity;
    for (let i = 0; i < 60 * 15; i++) { g.run.health = 100; step(); minX = Math.min(minX, e.pos[0]); }
    // You up on the counter (6 m): it never lands more than 2 m up (the box is fine).
    setup(15, 4, 0, 6);
    const b = at('jellyBouncer', 15, 7);
    let maxFeet = 0, hops = 0, wasHop = false;
    for (let i = 0; i < 60 * 20; i++) {
      g.run.health = 100;
      step();
      if (b.hop) wasHop = true;
      else if (wasHop) { wasHop = false; hops++; maxFeet = Math.max(maxFeet, b.pos[1] - b.half[1]); }
    }
    return { minX, wallX: 12 * 2, maxFeet: +maxFeet.toFixed(2), hops };
  })()`);
  expect(w.minX).toBeGreaterThan(w.wallX);
  expect(w.hops).toBeGreaterThan(0);
  expect(w.maxFeet).toBeLessThanOrEqual(JB.hopUp + 0.01);
});

test('Fortune Cookie: a huge hit only cracks it; it splits into 3 shards; coins only when the last shard dies; die first and it comes back whole', async ({ game: p }) => {
  // Coins: in Level 1 (custom levels of your own don't pay).
  await play(p);
  await startLevel(p, 0);
  await freezeSim(p);
  const r = await p.evaluate(`(() => {
    const g = window.game;
    const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
    const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
    g.enemies.clear(); g.pickups.clear();
    g.run.screen = null; g.run.health = 100;
    g.player.reset(cc(5, 11), Math.PI / 2);
    const e = g.enemies.spawn('fortuneCookie', cc(9, 11), { id: 'cookieTest', awake: true });
    e.cfg = { ...e.cfg, speed: 0, damage: 0 };
    const killedNow = g.enemies.damage(e, 999);
    const health = e.health, cracking = e.cracking === 0, more = g.enemies.damage(e, 999), healthAfter = e.health;
    let splitAt = null;
    for (let i = 0; i < 120 && splitAt === null; i++) { step(); if (e.dead) splitAt = (i + 1) / 60; }
    const shards = g.enemies.list.filter((x) => x.type === 'cookieShard');
    for (const s of shards) s.cfg = { ...s.cfg, speed: 0, damage: 0 };
    const coins = () => g.pickups.live.filter((x) => x.kind === 'coin').length;
    g.enemies.damage(shards[0], 20); g.enemies.damage(shards[1], 20);
    const two = { coins: coins(), dead: g.lvl.deadIds.has('cookieTest') };
    g.enemies.damage(shards[2], 20);
    return { killedNow, health, cracking, more, healthAfter, splitAt, shards: shards.length, shardHealth: shards[0].health, two, coins: coins(), dead: g.lvl.deadIds.has('cookieTest') };
  })()`);
  expect(r.killedNow).toBe(false);
  expect(r.health).toBe(FC.health / 2);
  expect(r.cracking).toBe(true);
  expect(r.more).toBe(false);
  expect(r.healthAfter).toBe(FC.health / 2); // can't be hurt while it cracks
  expect(r.splitAt).toBeCloseTo(FC.crackTime, 1);
  expect(r.shards).toBe(FC.shards);
  expect(r.two).toEqual({ coins: 0, dead: false });
  expect(r.coins).toBeGreaterThanOrEqual(FC.coins[0]);
  expect(r.coins).toBeLessThanOrEqual(FC.coins[1]);
  expect(r.dead).toBe(true);
});

test('Fortune Cookie: die before its last shard and it comes back whole', async ({ game: p }) => {
  // A cookie placed on the map, 3 cells east of the start.
  const lines = ARENA.split('\n');
  const row = lines.findIndex((l) => l.startsWith('#P'));
  lines[row] = '#P..x' + lines[row].slice(5);
  await arena(p, lines.join('\n'));
  const r = await p.evaluate(`(() => { ${H}
    const step2 = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
    const cookie = () => g.enemies.list.find((x) => x.type === 'fortuneCookie');
    const c = cookie();
    g.enemies.damage(c, 999);
    step2(40);
    const shards = g.enemies.list.filter((x) => x.type === 'cookieShard');
    g.enemies.damage(shards[0], 20);
    g.respawn();
    const back = cookie();
    return { split: shards.length, back: !!back, health: back?.health, shardsLeft: g.enemies.list.filter((x) => x.type === 'cookieShard').length };
  })()`);
  expect(r).toEqual({ split: FC.shards, back: true, health: FC.health, shardsLeft: 0 });
});
