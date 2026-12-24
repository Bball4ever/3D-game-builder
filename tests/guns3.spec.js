// Step 20 part 2: the Gumdrop Mine Layer and Marshmallow Mortar. Stepped by
// hand in open test arenas, so the numbers are exact. Blasts get no center
// bonus: damage falls off from the middle to splashMin at the edge.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom, play } from './helpers.js';
import { CONFIG } from '../src/config.js';

const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
// A wall down the middle (column 11), a 2 m box (cols 14-16, rows 9-11) and a 6 m counter (cols 14-16, rows 3-5).
const ARENA2 = fs.readFileSync(new URL('./maps/arena2.txt', import.meta.url), 'utf8');
const KEYS = fs.readFileSync(new URL('./maps/keys.txt', import.meta.url), 'utf8');
const GD = CONFIG.guns.gumdrop;
const M = CONFIG.guns.mortar;
const r2 = (v) => Math.round(v * 100) / 100;
const edge = (S, d) => r2(S.damage * (1 + (S.splashMin - 1) * Math.min(1, d / S.splashRadius)));

async function arena(p, text = ARENA, name = 'Enemy Arena') {
  await setCustomLevels(p, [{ id: 'arena', text }]);
  await openCustom(p, name);
  await freezeSim(p);
}

const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const step = (n = 1) => { for (let i = 0; i < n; i++) { g.run.health = Math.max(g.run.health, 1); g.update(1 / 60); } };
  const setup = (gun, col, row, yaw = Math.PI / 2) => {
    g.run.screen = null; g.enemies.clear(); g.gumdrops.clear(); g.mortars.clear(); g.shots.clear();
    g.run.health = 1000; g.run.maxHealth = 1000; g.run.armor = 0;
    g.guns.equip(gun); g.guns.select(1);
    g.player.reset(cc(col, row), yaw); g.player.state.pitch = 0; step(20);
  };
  const stats = () => g.guns.carried[1].stats;
  // A target dummy: stands still, does no harm, lots of health.
  const dummy = (pos, type = 'moldyDough') => {
    const e = g.enemies.spawn(type, pos, { awake: true });
    e.cfg = { ...e.cfg, speed: 0, damage: 0, attackRange: 0 }; e.health = 1000; return e;
  };
  const lost = (e) => r2(1000 - e.health);
  // Lay a gumdrop on the floor at (x, z): dropped from just above.
  const lay = (x, z) => { const m = g.gumdrops.throwOne([x, 0.4, z], [0, -1, 0], { ...stats(), lift: 0, throwSpeed: 0.1 }); step(); return m; };
  const r2 = (v) => Math.round(v * 100) / 100;
`;

test('Gumdrop Mine Layer: lobs about 5 m, sticks, arms, pops on a close enemy with the right falloff, and never hurts you', async ({ game: p }) => {
  await arena(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    // A level throw: lands about 5.5 m out and sticks to the floor.
    setup('gumdrop', 3, 8);
    const o = g.player.aim().origin;
    g.__press.add('shoot'); step();
    for (let i = 0; i < 120 && g.gumdrops.live[0].phase === 'fly'; i++) step();
    const m = g.gumdrops.live[0];
    out.throw = { dist: r2(m.pos[0] - o[0]), y: r2(m.pos[1]), phase: m.phase };
    // Laid on the floor, with doughs right on it, at 2.9 m and at 3.05 m (box distance).
    setup('gumdrop', 3, 8);
    const at = cc(10, 8);
    const gd = lay(at[0], at[2]);
    const a = dummy(at);
    const half = a.half[0];
    const b = dummy([at[0] + 2.9 + half, 0, at[2]]);
    const c = dummy([at[0], 0, at[2] - 3.05 - half]);
    step(Math.round((${GD.armTime} - 0.1) * 60));
    out.beforeArmed = [lost(a), g.gumdrops.live.length];
    step(Math.round((0.1 + ${GD.checkEvery} + ${GD.blinkTime}) * 60) + 2);
    out.blast = [lost(a), lost(b), lost(c), g.gumdrops.live.length];
    // Standing on your own gumdrop when it pops: no harm.
    setup('gumdrop', 10, 8);
    const me = g.player.state.position;
    lay(me[0], me[2]);
    dummy(cc(10, 9));
    step(90);
    out.self = [g.run.health, g.gumdrops.live.length];
    return out;
  })()`);
  expect(r.throw.phase).toBe('stuck');
  expect(r.throw.dist).toBeGreaterThan(4.5);
  expect(r.throw.dist).toBeLessThan(6.5);
  expect(r.throw.y).toBeCloseTo(0.15, 1);
  expect(r.beforeArmed).toEqual([0, 1]);
  expect(r.blast).toEqual([GD.damage, edge(GD, 2.9), 0, 0]);
  expect(edge(GD, 2.9)).toBe(22.63);
  expect(r.self).toEqual([1000, 0]);
});

test('Gumdrop Mine Layer: no blast through a wall, no stacking, at most 5 out, fizzles after 30 s, rides an enemy, cleared on respawn', async ({ game: p }) => {
  await arena(p, ARENA2, 'Enemy Arena 2');
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    // A wall between: the dough behind it (2.9 m away) takes nothing.
    setup('gumdrop', 3, 12);
    const w = cc(10, 12);
    lay(w[0] + 0.8, w[2]); // 0.2 m from the wall (x = 22)
    const near = dummy(cc(9, 12));
    const far = dummy([24 + 2.7, 0, w[2]]);
    near.pos[0] = w[0] + 0.8 - 1; // within the trigger
    step(60);
    out.wall = [lost(near) > 0, lost(far)];
    // Three laid together: one blast, the other two fizzle.
    setup('gumdrop', 3, 12);
    const s = cc(6, 12);
    lay(s[0], s[2]); lay(s[0] + 0.2, s[2]); lay(s[0], s[2] + 0.2); // all three under the dough
    const d = dummy(s);
    step(60);
    out.stack = [lost(d), g.gumdrops.live.length];
    // A 6th makes the oldest fizzle.
    setup('gumdrop', 3, 12);
    const laid = [];
    for (let i = 0; i < 6; i++) laid.push(lay(cc(3 + i, 13)[0], cc(3 + i, 13)[2]));
    out.cap = [g.gumdrops.live.length, g.gumdrops.live.includes(laid[0]), g.gumdrops.live.includes(laid[5])];
    // 30 s later they've all fizzled.
    step(Math.round(${GD.lifetime} * 60) + 2);
    out.life = g.gumdrops.live.length;
    // Thrown at a dough: it sticks to it, rides along, and pops 0.85 s later.
    setup('gumdrop', 3, 12);
    const rider = dummy(cc(4, 12));
    const o = g.player.aim().origin;
    const dir = rider.pos.map((v, i) => v - o[i]); const L = Math.hypot(...dir);
    g.gumdrops.throwOne(o, dir.map((v) => v / L), { ...stats(), lift: 0 });
    let stuckAt = -1;
    for (let i = 0; i < 60 && stuckAt < 0; i++) { step(); if (g.gumdrops.live[0]?.ref === rider) stuckAt = i; }
    rider.pos[2] -= 1; // it moves: the gumdrop goes with it
    step(2);
    const gm = g.gumdrops.live[0];
    out.ride = gm?.ref === rider ? r2(Math.abs(gm.pos[2] - gm.offset[2] - rider.pos[2])) : 'not stuck';
    step(Math.round((${GD.armTime} + ${GD.blinkTime}) * 60) - 10);
    out.rideEarly = lost(rider);
    step(12);
    out.rideLate = [lost(rider), g.gumdrops.live.length];
    // Respawn clears them.
    setup('gumdrop', 3, 12);
    lay(cc(6, 12)[0], cc(6, 12)[2]);
    g.respawn();
    out.respawn = g.gumdrops.live.length;
    return out;
  })()`);
  expect(r.wall).toEqual([true, 0]);
  expect(r.stack).toEqual([GD.damage, 0]);
  expect(r.cap).toEqual([GD.maxOut, false, true]);
  expect(r.life).toBe(0);
  expect(r.ride).toBe(0);
  expect(r.rideEarly).toBe(0);
  expect(r.rideLate).toEqual([GD.damage, 0]);
  expect(r.respawn).toBe(0);
});

test("Gumdrop Mine Layer: doesn't stick to a door", async ({ game: p }) => {
  await arena(p, KEYS, 'Key Test');
  const r = await p.evaluate(`(() => { ${H}
    setup('gumdrop', 2, 2);
    // The locked door J at column 9, row 2: thrown straight at it from 2 m.
    const door = cc(9, 2);
    const from = [door[0] - 2, 1.5, door[2]];
    g.gumdrops.throwOne(from, [1, 0, 0], { ...stats(), lift: 0 });
    step(90);
    const m = g.gumdrops.live[0];
    return { phase: m.phase, y: r2(m.pos[1]), x: r2(m.pos[0]) };
  })()`);
  expect(r.phase).toBe('stuck');
  expect(r.y).toBeLessThan(0.3); // it slid down to the floor
  expect(r.x).toBeLessThan(19); // on your side of the door (its middle is x = 19)
});

test('Marshmallow Mortar: look higher to land farther, lands on the ring over cover, falloff, bursts on a counter in the way, hurts you at half', async ({ game: p }) => {
  await arena(p, ARENA2, 'Enemy Arena 2');
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    // Range: level → 8 m, 45° up → 30 m (from column 12, facing +x... only 18 m of room: use the west side instead).
    setup('mortar', 1, 13, Math.PI / 2);
    const o = g.player.aim().origin;
    const land = (pitchDeg) => { const u = pitchDeg * Math.PI / 180; return g.mortarLanding(o, [Math.cos(u), Math.sin(u), 0]); };
    out.level = r2(land(0)[0] - o[0]);
    out.mid = r2(land(4.5)[0] - o[0]); // 10% of the way: 8 + 2.2
    // Over the 2 m box: from column 12 to a dough hidden at column 18.
    setup('mortar', 12, 10);
    const hidden = dummy(cc(18, 10));
    const o2 = g.player.aim().origin;
    const want = hidden.pos[0] - o2[0];
    const u = ((want - ${M.minRange}) / (${M.maxRange} - ${M.minRange})) * ${M.maxRangePitch};
    g.player.state.pitch = -u * Math.PI / 180;
    step(Math.round(${M.ringEvery} * 60) + 1);
    out.ring = [!!g.mortars.aimRing, r2(Math.abs(g.mortars.aimRing.position.x - hidden.pos[0]))];
    g.__press.add('shoot'); step();
    out.flying = g.mortars.live.length; // Shoot fires one
    g.mortars.clear();
    // Exactly on the aim (no spread): it lands on the ring, right on the hidden dough.
    const spot = g.mortarLanding(o2, g.player.aim().dir);
    hidden.pos[0] = spot[0]; hidden.pos[2] = spot[2];
    out.blocked = g.player.aim().origin[1] < 2; // the 2 m box hides it from your eyes
    g.mortars.fire(o2, spot, stats());
    step(Math.round(${M.flightTime} * 60) + 2);
    out.over = [lost(hidden), g.mortars.live.length];
    // Falloff: no one in the middle, a dough just inside the blast and one just outside it.
    setup('mortar', 3, 8);
    const o3 = g.player.aim().origin;
    const spot3 = g.mortarLanding(o3, [1, 0, 0]);
    const e1 = dummy([spot3[0], 0, spot3[2]]);
    const half = e1.half[0];
    e1.pos[2] = spot3[2] - ${M.splashRadius - 0.05} - half;
    const e2 = dummy([spot3[0], 0, spot3[2] + ${M.splashRadius + 0.1} + half]);
    g.mortars.fire(o3.map((v, i) => v + [1, 0, 0][i] * 0.5), spot3, stats());
    step(Math.round(${M.flightTime} * 60) + 2);
    out.falloff = [lost(e1), lost(e2)];
    // The 6 m counter in the way: the shell bursts on it, short of the dough behind.
    setup('mortar', 12, 4);
    const behind = dummy(cc(18, 4));
    const o4 = g.player.aim().origin;
    g.mortars.fire(o4, [behind.pos[0], 0, behind.pos[2]], stats());
    let gone = -1;
    for (let i = 0; i < 80 && gone < 0; i++) { step(); if (!g.mortars.live.length) gone = i; }
    out.counter = [gone > 0 && gone < Math.round(${M.flightTime} * 60), lost(behind)];
    // Your own shell, 1.5 m away (inside its blast): it hurts you at half.
    setup('mortar', 3, 8);
    const o5 = g.player.aim().origin;
    const close = [o5[0] + 1.5, 0, o5[2]];
    g.mortars.fire(o5.map((v, i) => v + [1, 0, 0][i] * 0.5), close, stats());
    step(Math.round(${M.flightTime} * 60) + 2);
    const pp = g.player.state.position, ph = g.player.half;
    const pt = [close[0], ${M.size / 2}, close[2]];
    let sum = 0; for (let i = 0; i < 3; i++) { const d = Math.max(0, Math.abs(pt[i] - pp[i]) - ph[i]); sum += d * d; }
    out.self = [r2(1000 - g.run.health), Math.sqrt(sum)];
    return out;
  })()`);
  expect(r.level).toBeCloseTo(M.minRange, 0);
  expect(r.mid).toBeCloseTo(M.minRange + (M.maxRange - M.minRange) * 0.1, 0);
  expect(r.ring[0]).toBe(true);
  expect(r.ring[1]).toBeLessThan(0.5);
  expect(r.flying).toBe(1);
  expect(r.blocked).toBe(true);
  expect(r.over).toEqual([M.damage, 0]);
  expect(r.falloff).toEqual([edge(M, M.splashRadius - 0.05), 0]);
  expect(edge(M, M.splashRadius)).toBe(r2(M.damage * M.splashMin));
  expect(r.counter).toEqual([true, 0]);
  expect(r.self[0]).toBeCloseTo(edge(M, r.self[1]) * M.selfDamageScale, 1);
});

test('Lobbed guns and the boss: a blast only hurts a boss that sees you, an unseen one starts no fight, and gumdrops clear when the fight starts', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate((GD) => {
    const g = window.game;
    const out = {};
    g.run.screen = null; g.startLevel(2); g.input.enabled = true; g.enemies.clear(); g.run.health = 1000; g.run.maxHealth = 1000;
    g.guns.equip('mortar'); g.guns.select(1);
    const B = g.boss.boss;
    const S = g.guns.carried[1].stats;
    const step = (n) => { for (let i = 0; i < n; i++) { g.run.health = 1000; const at = [...B.pos]; g.update(1 / 60); B.pos.splice(0, 3, ...at); } }; // the boss holds still
    const blastOnBoss = () => {
      const top = [B.pos[0], B.pos[1] + B.half[1] + 3, B.pos[2]];
      g.mortars.fire(top, [B.pos[0], B.pos[1] + B.half[1] - S.size / 2, B.pos[2]], S);
      step(Math.round(S.flightTime * 60) + 2);
    };
    const see = g.boss.canSee;
    // Out of sight, before the fight: nothing, and the fight doesn't start.
    g.boss.canSee = () => false;
    blastOnBoss();
    out.idle = [B.state, B.health === B.cfg.health];
    // A gumdrop laid now is cleared when the fight starts.
    g.gumdrops.throwOne([B.pos[0] + 8, 1, B.pos[2]], [0, -1, 0], { ...GD, id: 'gumdrop' });
    step(30);
    out.laid = g.gumdrops.live.length;
    g.boss.canSee = () => true;
    blastOnBoss(); // seen: this starts the fight (the first hit on an idle boss only starts it)
    out.started = [B.state, g.gumdrops.live.length];
    const h = B.health;
    blastOnBoss();
    out.seen = Math.round((h - B.health) * 100) / 100;
    g.boss.canSee = () => false;
    const h2 = B.health;
    blastOnBoss();
    out.unseen = Math.round((h2 - B.health) * 100) / 100;
    g.boss.canSee = see;
    return out;
  }, GD);
  expect(r.idle).toEqual(['idle', true]);
  expect(r.laid).toBe(1);
  expect(r.started).toEqual(['fight', 0]);
  expect(r.seen).toBe(M.damage);
  expect(r.unseen).toBe(0);
});
