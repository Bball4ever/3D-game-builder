// Enemy types: Stale Loaf, Sprinkle Swarm, Yeast Bomb, and how hazards treat
// them. Stepped by hand, so the numbers are exact.
import { test, expect, play, freezeSim } from './helpers.js';

async function run(p, fn) {
  await play(p);
  await freezeSim(p);
  return p.evaluate(`(${fn})()`);
}

// Shared helpers, put into each page's evaluate.
const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const setup = (col, row, yaw = 0) => { g.run.screen = null; g.enemies.clear(); g.run.health = 100; g.run.armor = 0; g.player.reset(cc(col, row), yaw); for (let i = 0; i < 10; i++) g.update(1 / 60); };
  const sp = (t, dx, dz, extra = {}) => { const P = g.player.state.position; return g.enemies.spawn(t, [P[0] + dx, g.player.feetY, P[2] + dz], { awake: true, ...extra }); };
  const P = () => g.player.state.position;
`;

test('Stale Loaf: takes 13 pistol shots, slams and knocks you back', async ({ game: p }) => {
  const r = await run(
    p,
    `() => { ${H}
    setup(20, 18);
    sp('staleLoaf', 0, 6);
    const Lt = sp('staleLoaf', 12, 0); Lt.awake = false; Lt.cfg = { ...Lt.cfg, speed: 0 };
    let shots = 0; while (!Lt.dead && shots < 30) { g.enemies.damage(Lt, 20); shots++; }
    let slamT = null; const pos0 = [...P()];
    for (let i = 0; i < 600; i++) { g.update(1 / 60); if (g.run.health < 100) { slamT = i / 60; break; } }
    for (let i = 0; i < 40; i++) g.update(1 / 60);
    return { shots, slamT: +slamT.toFixed(2), dmg: 100 - g.run.health, pushed: Math.hypot(P()[0] - pos0[0], P()[2] - pos0[2]) };
  }`,
  );
  expect(r).toMatchObject({ shots: 13, slamT: 3.63, dmg: 35 });
  expect(r.pushed).toBeGreaterThan(3.5);
});

test('Stale Loaf takes the stairs to reach you on a counter', async ({ game: p }) => {
  const r = await run(
    p,
    `() => { ${H}
    setup(20, 18);
    g.player.reset([cc(8, 3)[0], 6, cc(8, 3)[2]], 0); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const l = g.enemies.spawn('staleLoaf', [cc(8, 5)[0], 0, cc(8, 5)[2]], { awake: true });
    let maxFeet = 0, hit = null;
    for (let i = 0; i < 60 * 28; i++) { g.update(1 / 60); maxFeet = Math.max(maxFeet, l.pos[1] - l.half[1]); if (g.run.health < 100 && hit === null) hit = i / 60; }
    return { hit, maxFeet: +maxFeet.toFixed(2) };
  }`,
  );
  expect(r.maxFeet).toBe(6);
  expect(r.hit).toBeGreaterThan(5); // not straight away: it has to walk round
  expect(r.hit).toBeLessThan(15);
});

test('Sprinkle Swarm: one shot each, a swarm kills you in about 8.6 s, keeps pace when you back off', async ({ game: p }) => {
  const r = await run(
    p,
    `() => { ${H}
    setup(20, 18);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; sp('sprinkle', Math.cos(a) * 3, Math.sin(a) * 3); }
    let t = 0; while (g.run.health > 0 && t < 30) { g.update(1 / 60); t += 1 / 60; }
    setup(20, 18);
    const oneShot = g.enemies.damage(sp('sprinkle', 5, 0), 20);
    setup(5, 27, Math.PI / 2);
    const s1 = sp('sprinkle', -3, 0);
    const gap = () => Math.hypot(s1.pos[0] - P()[0], s1.pos[2] - P()[2]);
    g.__held = new Set(['forward']); for (let i = 0; i < 180; i++) g.update(1 / 60); g.__held = new Set();
    return { killTime: t, oneShot, gap: gap() };
  }`,
  );
  expect(r.killTime).toBeGreaterThan(8);
  expect(r.killTime).toBeLessThan(9.2);
  expect(r.oneShot).toBe(true);
  expect(r.gap).toBeGreaterThan(3);
  expect(r.gap).toBeLessThan(5);
});

test('Yeast Bomb: pops when shot, hurts by distance, sets off cookers', async ({ game: p }) => {
  const r = await run(
    p,
    `() => { ${H}
    const out = {};
    setup(5, 27, Math.PI / 2);
    const yb = sp('yeastBomb', 12, 0, { awake: false }); const md = sp('moldyDough', 13.5, 0, { awake: false });
    const h0 = md.health; g.enemies.damage(yb, 40); for (let i = 0; i < 20; i++) g.update(1 / 60);
    out.shot = { dead: yb.dead, dough: +(h0 - md.health).toFixed(1), you: 100 - g.run.health };
    setup(5, 27, Math.PI / 2);
    const ck = g.lvl.built.cookers[0];
    const yb2 = g.enemies.spawn('yeastBomb', [ck.pos[0] + 1.5, ck.pos[1], ck.pos[2]], { awake: false });
    const before = ck.node.isEnabled();
    g.enemies.damage(yb2, 40); for (let i = 0; i < 40; i++) g.update(1 / 60);
    out.cooker = [before, ck.node.isEnabled()];
    out.pop = [];
    for (const d of [1, 2.5, 3.8, 5]) {
      setup(5, 27, Math.PI / 2);
      g.enemies.damage(sp('yeastBomb', d, 0, { awake: false }), 40); for (let i = 0; i < 20; i++) g.update(1 / 60);
      out.pop.push(+(100 - g.run.health).toFixed(1));
    }
    return out;
  }`,
  );
  expect(r).toMatchObject({ shot: { dead: true, you: 0 }, cooker: [true, false], pop: [35.8, 25.3, 16.2, 0] });
  // The Moldy Dough 1.5 m away: its pop splash has a little random spread.
  expect(r.shot.dough).toBeGreaterThan(30);
  expect(r.shot.dough).toBeLessThan(40);
});

test('hazards hurt the new enemy types too', async ({ game: p }) => {
  const r = await run(
    p,
    `() => { ${H}
    const out = { burner: {}, mixer: {} };
    const bu = g.lvl.built.burners[0];
    for (const t of ['yeastBomb', 'staleLoaf', 'sprinkle']) {
      setup(20, 27);
      const e = g.enemies.spawn(t, [bu.pos[0], bu.pos[1], bu.pos[2]], { awake: false });
      e.cfg = { ...e.cfg, speed: 0 };
      const h = e.health; for (let i = 0; i < 300; i++) g.update(1 / 60);
      out.burner[t] = e.dead ? 'killed' : +(h - e.health).toFixed(1);
    }
    const m = g.lvl.built.mixers[0];
    for (const t of ['sprinkle', 'creamPuff']) {
      setup(20, 27);
      const e = g.enemies.spawn(t, [m.pos[0] + 1.3, m.pos[1] + (t === 'creamPuff' ? -1.4 : 0), m.pos[2]], { awake: false });
      e.cfg = { ...e.cfg, speed: 0 }; if (t === 'creamPuff') e.homeY = e.pos[1];
      const h = e.health; for (let i = 0; i < 120; i++) g.update(1 / 60);
      out.mixer[t] = e.dead ? 'killed' : +(h - e.health).toFixed(1);
    }
    setup(20, 27);
    const ck = g.lvl.built.cookers[0];
    for (let k = 0; k < 5; k++) g.enemies.spawn('sprinkle', [ck.pos[0] + 1.5 + k * 0.3, ck.pos[1], ck.pos[2] + 1], { awake: false });
    g.hazards.damageCooker(ck, 100); for (let i = 0; i < 30; i++) g.update(1 / 60);
    out.sprinklesLeft = g.enemies.list.filter((e) => e.type === 'sprinkle').length;
    return out;
  }`,
  );
  // Yeast Bomb has 40 health: one or two burner flares in 5 s, by timing.
  expect([20, 'killed']).toContain(r.burner.yeastBomb);
  delete r.burner.yeastBomb;
  expect(r).toEqual({
    burner: { staleLoaf: 20, sprinkle: 'killed' },
    mixer: { sprinkle: 'killed', creamPuff: 15 },
    sprinklesLeft: 0,
  });
});
