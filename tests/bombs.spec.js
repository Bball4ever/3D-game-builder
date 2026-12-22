// Bombs: tap, half and full throws, the wait between throws, none left,
// blast falloff and walls, half damage to yourself, cookers and Yeast Bombs,
// the 3 s fuse, pickups and their regrow, keeping bombs after a death.
// Uses the Bomb Test map. Stepped by hand, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom } from './helpers.js';

const TEXT = fs.readFileSync(new URL('./maps/bomb.txt', import.meta.url), 'utf8');

test('bombs', async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    R[k] = v;
  };
  await setCustomLevels(p, [{ id: 'bombtest', text: TEXT }]);
  await openCustom(p, 'Bomb Test');
  await freezeSim(p);
  out('custom start bombs', await p.evaluate(() => window.game.bombCount()));

  // Put the player at (col,row) facing +x, level look; remove enemies.
  const place = (c, r, yaw = Math.PI / 2, pitch = 0) => p.evaluate(([x, z, yaw, pitch]) => {
    const g = window.game; g.enemies.clear(); g.bombs.clear();
    g.player.reset([x, 0, z], yaw); g.player.state.pitch = pitch; g.run.health = g.run.maxHealth = 100; g.run.armor = 0;
    g.throwState.wait = 0; g.throwState.hold = null;
  }, [(c + 0.5) * 2, -(r + 0.5) * 2, yaw, pitch]);

  // Throw with a hold of n steps; follow the bomb until it pops.
  const throwRun = (holdSteps) => p.evaluate((holdSteps) => {
    const g = window.game; g.setBombCount(3);
    const p0 = [...g.player.state.position];
    g.__held = new Set(['bomb']);
    for (let i = 0; i < holdSteps; i++) g.update(1 / 60);
    const charge = g.throwState.hold;
    g.__held = new Set();
    g.update(1 / 60);
    const thrown = g.bombs.live.length, after = g.bombCount();
    let firstLand = null, t = 0, last = null, popped = null, bounces = 0;
    const sparkAtThrow = g.bombs.live[0]?.mesh.spark.isEnabled();
    let popAt = null; const n0 = g.bombs.live.length;
    for (let i = 0; i < 60 * 8 && g.bombs.live.length; i++) {
      g.update(1 / 60); t += 1 / 60;
      const bb = g.bombs.live[0];
      if (!bb) { popAt = t; break; }
      if (bb.landed && firstLand === null) firstLand = { t: +t.toFixed(2), pos: bb.pos.map((v) => +v.toFixed(2)) };
      bounces = bb.bounces; last = { t, pos: [...bb.pos], fuse: bb.fuse };
    }
    const dist = (q) => +Math.hypot(q[0] - p0[0], q[2] - p0[2]).toFixed(2);
    return { charge: +charge.toFixed(2), thrown, countAfter: after, firstLandDist: firstLand && dist(firstLand.pos), firstLandT: firstLand?.t,
      restDist: dist(last.pos), popAfterRelease: +((popAt ?? 0) + 1 / 60).toFixed(2), sparkAtThrow, bounces };
  }, holdSteps);

  await place(1, 9); // open floor in row 9 (the cooker is at col 13 row 9: aim along row 7 instead)
  await place(2, 7);
  out('tap throw', await throwRun(1));
  await place(2, 7);
  out('half throw', await throwRun(30));
  await place(2, 7);
  out('full throw', await throwRun(60));
  await place(2, 7);
  out('held 3 s (still full)', await throwRun(180));

  // Can't throw with none; flash.
  out('no bombs', await p.evaluate(() => {
    const g = window.game; g.setBombCount(0); g.bombs.clear(); g.throwState.wait = 0;
    g.__held = new Set(['bomb']); g.update(1 / 60); const flash = g.throwState.emptyFlash > 0;
    for (let i = 0; i < 30; i++) g.update(1 / 60); g.__held = new Set(); g.update(1 / 60);
    g.scene.render();
    return { thrown: g.bombs.live.length, flash, count: g.bombCount(), hudFlash: document.getElementById('bombBox').className };
  }));
  // Wait between throws.
  out('throw wait', await p.evaluate(() => {
    const g = window.game; g.setBombCount(3); g.bombs.clear(); g.throwState.wait = 0;
    const tap = () => { g.__held = new Set(['bomb']); g.update(1 / 60); g.__held = new Set(); g.update(1 / 60); };
    tap(); const a = g.bombs.live.length; tap(); const b2 = g.bombs.live.length;
    for (let i = 0; i < 30; i++) g.update(1 / 60); tap(); const c = g.bombs.live.length;
    g.bombs.clear();
    return { first: a, tooSoon: b2, after05s: c, left: g.bombCount() };
  }));

  // Blast damage: a Stale Loaf at given box-edge distances from a pop point.
  const blastAt = (edge, behindWall = false) => p.evaluate(([edge, behindWall]) => {
    const g = window.game; g.enemies.clear(); g.bombs.clear();
    // Player far away.
    g.player.reset([(25 + 0.5) * 2, 0, -(10 + 0.5) * 2], 0); g.run.health = 100;
    const pz = -(4 + 0.5) * 2; // row 4: wall at col 12 (x 24..26)
    const px = behindWall ? 23.5 : 10;
    const e = g.enemies.spawn('staleLoaf', [0, 0, 0], { awake: false });
    e.pos[0] = behindWall ? 26 + e.half[0] + 0.5 : px + edge + e.half[0]; e.pos[2] = pz; e.pos[1] = e.half[1];
    const h0 = e.health;
    g.bombs.spawn([px, 0.16, pz], [0, 0, 0]);
    for (let i = 0; i < 200 && g.bombs.live.length; i++) g.update(1 / 60);
    return { edge, behindWall, damage: +(h0 - e.health).toFixed(1) };
  }, [edge, behindWall]);
  out('blast middle', await blastAt(0));
  out('blast 2 m', await blastAt(2));
  out('blast 4.4 m', await blastAt(4.4));
  out('blast 4.8 m', await blastAt(4.8));
  out('blast behind wall', await blastAt(0, true));

  // Your own bomb: half damage.
  out('self damage', await p.evaluate(() => {
    const g = window.game; g.enemies.clear(); g.bombs.clear();
    g.player.reset([20, 0, -15], 0); g.run.health = 100; g.run.armor = 0;
    const pos = g.player.state.position; const d = 2;
    g.bombs.spawn([pos[0] + d + g.player.half[0], 0.16, pos[2]], [0, 0, 0]);
    for (let i = 0; i < 200 && g.bombs.live.length; i++) g.update(1 / 60);
    const point = [pos[0] + d + g.player.half[0], 0.32, pos[2]];
    return { health: +g.run.health.toFixed(1), expectedFull: +(120 * (1 - 0.75 * 2 / 4.5)).toFixed(1) };
  }));

  // Pressure cooker and Yeast Bomb.
  out('cooker + yeast', await p.evaluate(() => {
    const g = window.game; g.enemies.clear(); g.bombs.clear();
    g.player.reset([50, 0, -3], 0); g.run.health = 1000; g.run.maxHealth = 1000;
    const ck = g.lvl.built.cookers[0];
    const y = g.enemies.spawn('yeastBomb', [ck.center[0] - 4, 0.5, ck.center[2] + 2.5], { awake: false });
    y.health = 500; // tougher than normal: the bomb must still pop it
    g.bombs.spawn([ck.center[0] - 2, 0.16, ck.center[2] + 1], [0, 0, 0]);
    let popped = false;
    for (let i = 0; i < 240; i++) { g.update(1 / 60); }
    return { cookerAlive: ck.alive, yeastAlive: g.enemies.list.includes(y) };
  }));

  // Straight up (no landing until late) and off into the air: still 3 s.
  out('straight up', await p.evaluate(() => {
    const g = window.game; g.enemies.clear(); g.bombs.clear();
    g.bombs.spawn([20, 1, -15], [0, 30, 0]);
    let t = 0, landedAt = null; while (g.bombs.live.length && t < 10) { g.update(1 / 60); t += 1 / 60; const b = g.bombs.live[0]; if (b?.landed && landedAt === null) landedAt = +t.toFixed(2); }
    return { popAt: +t.toFixed(2), landedBeforePop: landedAt };
  }));
  out('hits enemy in the air', await p.evaluate(() => {
    const g = window.game; g.enemies.clear(); g.bombs.clear(); g.player.reset([4, 0, -15], Math.PI / 2); g.run.health = 1e6;
    const e = g.enemies.spawn('staleLoaf', [0, 0, 0], { awake: false }); e.pos[0] = 9; e.pos[1] = e.half[1]; e.pos[2] = -15; e.health = 1e5;
    g.bombs.spawn([5.5, 1, -15], [10, 1, 0]);
    let t = 0, dropX = null; while (g.bombs.live.length && t < 10) { g.update(1 / 60); t += 1 / 60; const b = g.bombs.live[0]; if (b?.landed && dropX === null) dropX = +b.pos[0].toFixed(2); }
    return { popAt: +t.toFixed(2), droppedAtX: dropX, enemyX: 9, hurt: 1e5 - e.health };
  }));
  // Pickup: +1, refused when full, grows back after 45 s.
  out('pickup', await p.evaluate(() => {
    const g = window.game; g.enemies.clear(); g.bombs.clear();
    const pk = () => g.pickups.live.filter((x) => x.kind === 'bomb').length;
    g.setBombCount(3);
    g.player.reset([(5 + 0.5) * 2, 0, -(6 + 0.5) * 2], 0);
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    const full = { count: g.bombCount(), onMap: pk() };
    g.setBombCount(1);
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    const took = { count: g.bombCount(), onMap: pk() };
    g.player.reset([40, 0, -15], 0);
    for (let i = 0; i < 60 * 44; i++) g.update(1 / 60);
    const at44 = pk();
    for (let i = 0; i < 60 * 1.5; i++) g.update(1 / 60);
    const at455 = pk();
    return { full, took, at44, at455 };
  }));
  // Pickup survives a death on its timer; dying keeps your bombs.
  out('death', await p.evaluate(() => {
    const g = window.game; g.setBombCount(2); g.run.health = g.run.maxHealth = 100; g.run.armor = 0;
    g.damagePlayer(9999); for (let i = 0; i < 5; i++) g.update(1 / 60);
    const screen = g.run.screen; g.respawn();
    return { screen, after: g.bombCount() };
  }));
  const hurt = R['hits enemy in the air'].hurt;
  delete R['hits enemy in the air'].hurt;
  expect(hurt).toBeCloseTo(71.33, 1);
  expect(R).toEqual({
  "custom start bombs": 1,
  "tap throw": {
    "charge": 0,
    "thrown": 1,
    "countAfter": 2,
    "firstLandDist": 6.22,
    "firstLandT": 0.6,
    "restDist": 7.33,
    "popAfterRelease": 3.02,
    "sparkAtThrow": true,
    "bounces": 2
  },
  "half throw": {
    "charge": 0.48,
    "thrown": 1,
    "countAfter": 2,
    "firstLandDist": 11.48,
    "firstLandT": 0.75,
    "restDist": 13.36,
    "popAfterRelease": 3.02,
    "sparkAtThrow": true,
    "bounces": 2
  },
  "full throw": {
    "charge": 0.98,
    "thrown": 1,
    "countAfter": 2,
    "firstLandDist": 18.74,
    "firstLandT": 0.92,
    "restDist": 21.71,
    "popAfterRelease": 3.02,
    "sparkAtThrow": true,
    "bounces": 2
  },
  "held 3 s (still full)": {
    "charge": 2.98,
    "thrown": 1,
    "countAfter": 2,
    "firstLandDist": 18.9,
    "firstLandT": 0.92,
    "restDist": 21.9,
    "popAfterRelease": 3.02,
    "sparkAtThrow": true,
    "bounces": 2
  },
  "no bombs": {
    "thrown": 0,
    "flash": true,
    "count": 0,
    "hudFlash": "hud-box bomb-box none flash"
  },
  "throw wait": {
    "first": 1,
    "tooSoon": 1,
    "after05s": 2,
    "left": 1
  },
  "blast middle": {
    "edge": 0,
    "behindWall": false,
    "damage": 120
  },
  "blast 2 m": {
    "edge": 2,
    "behindWall": false,
    "damage": 80
  },
  "blast 4.4 m": {
    "edge": 4.4,
    "behindWall": false,
    "damage": 32
  },
  "blast 4.8 m": {
    "edge": 4.8,
    "behindWall": false,
    "damage": 0
  },
  "blast behind wall": {
    "edge": 0,
    "behindWall": true,
    "damage": 0
  },
  "self damage": {
    "health": 60,
    "expectedFull": 80
  },
  "cooker + yeast": {
    "cookerAlive": false,
    "yeastAlive": false
  },
  "straight up": {
    "popAt": 3.02,
    "landedBeforePop": null
  },
  "hits enemy in the air": {
    "popAt": 3.02,
    "droppedAtX": 7.83,
    "enemyX": 9
  },
  "pickup": {
    "full": {
      "count": 3,
      "onMap": 1
    },
    "took": {
      "count": 2,
      "onMap": 0
    },
    "at44": 0,
    "at455": 1
  },
  "death": {
    "screen": "dead",
    "after": 2
  }
});
});
