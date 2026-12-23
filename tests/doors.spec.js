// Doors (Level 1's fridge doors): opening when you come near, closing 3 s
// after you leave, blocking sight, shots, crumbs, blasts and enemies while
// shut, someone in the doorway keeping it open, respawn shutting them, and a
// level's own door timing. Stepped by hand, so the numbers are exact.
import { test, expect, play, freezeSim, sim } from './helpers.js';

test('doors', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const out = {};
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const door = () => ev(() => window.game.doors.list.find((d) => d.col === 8 && d.row === 19));
  const steps = (n) => ev((n) => { for (let i = 0; i < n; i++) window.game.update(1 / 60); }, n);
  out.doors = await ev(() => window.game.doors.list.map((d) => `${d.col},${d.row}`));
  out.timing = await ev(() => window.game.doors.timing);
  // Door A of level 1: col 8, row 19 -> x 17, z -39. Fridge inside is to the east.
  await ev(() => { const g = window.game; g.enemies.clear(); g.run.health = 1e6; g.player.reset([9, 0, -39], Math.PI / 2); });
  await steps(30);
  out.farClosed = await door();
  const e = await ev(() => { const g = window.game; const e = g.enemies.spawn('moldyDough', [21, 0, -39]); e.cfg = { ...e.cfg, speed: 0 }; window.__e = e; return e.health; });
  await steps(40);
  out.sightClosed = await ev(() => window.__e.canSee);
  // Pistol shot at it through the closed door.
  const aim = () => ev(() => { const g = window.game, e = window.__e, a = g.player.aim(); const dx = e.pos[0] - a.origin[0], dy = e.pos[1] - a.origin[1], dz = e.pos[2] - a.origin[2]; g.player.state.yaw = Math.atan2(dx, dz); g.player.state.pitch = -Math.atan2(dy, Math.hypot(dx, dz)); });
  await aim(); await sim(p, 2, [], ['shoot']); await steps(90);
  out.shotClosed = { health: await ev(() => window.__e.health), start: e };
  // A crumb from the enemy toward you.
  const crumbHits = await ev(() => { const g = window.game; const h0 = g.run.health; const e = window.__e; const pp = g.player.state.position; const d = [pp[0] - e.pos[0], pp[1] - e.pos[1], pp[2] - e.pos[2]]; const l = Math.hypot(...d); g.crumbs.spawn([e.pos[0] - 1, e.pos[1], e.pos[2]], d.map((v) => v / l)); for (let i = 0; i < 240; i++) g.update(1 / 60); return h0 - g.run.health; });
  out.crumbDamageClosed = crumbHits;
  // A blast on your side of the door.
  out.blastClosed = await ev(() => { const g = window.game, e = window.__e; const h0 = e.health; g.explode([15, 1, -39], { damage: 200, splashRadius: 8, splashMin: 1, selfDamageScale: 0, quiet: true }); return h0 - e.health; });
  // Walk up: door opens.
  await ev(() => window.game.player.reset([13.5, 0, -39], Math.PI / 2));
  await steps(5); out.opening = await door();
  await steps(40); out.openNear = await door();
  await steps(20);
  out.sightOpen = await ev(() => window.__e.canSee);
  await aim(); const h1 = await ev(() => window.__e.health); await sim(p, 2, [], ['shoot']); await steps(60);
  out.shotOpen = { before: h1, after: await ev(() => window.__e.health) };
  out.crumbDamageOpen = await ev(() => { const g = window.game; const h0 = g.run.health; const e = window.__e; const pp = g.player.state.position; const d = [pp[0] - e.pos[0], pp[1] - e.pos[1], pp[2] - e.pos[2]]; const l = Math.hypot(...d); g.crumbs.spawn([e.pos[0] - 1, e.pos[1], e.pos[2]], d.map((v) => v / l)); for (let i = 0; i < 240; i++) g.update(1 / 60); return h0 - g.run.health; });
  out.blastOpen = await ev(() => { const g = window.game, e = window.__e; const h0 = e.health; g.explode([15, 1, -39], { damage: 10, splashRadius: 8, splashMin: 1, selfDamageScale: 0, quiet: true }); return h0 - e.health; });
  // The enemy walks out through the open door.
  await ev(() => { const g = window.game; g.enemies.clear(); const e = g.enemies.spawn('moldyDough', [21, 0, -39], { awake: true }); window.__e = e; e.cfg = { ...e.cfg, damage: 0 }; });
  await steps(240);
  out.walkedOut = await ev(() => ({ x: +window.__e.pos[0].toFixed(1), out: window.__e.pos[0] < 16 }));
  // Leave: open for 3 s, then shut.
  await ev(() => { const g = window.game; g.enemies.clear(); g.player.reset([5, 0, -39], 0); });
  await steps(170); out.at2_8s = await door();
  await steps(40); out.at3_5s = await door();
  await steps(30); out.at4s = await door();
  // Someone in the doorway keeps it open.
  await ev(() => window.game.player.reset([14, 0, -39], 0)); await steps(40);
  await ev(() => { const g = window.game; const e = g.enemies.spawn('moldyDough', [17, 0, -39]); e.cfg = { ...e.cfg, speed: 0, damage: 0 }; g.player.reset([5, 0, -39], 0); });
  await steps(400); out.enemyInDoorway6s = await door();
  await ev(() => window.game.enemies.clear()); await steps(10); out.afterEnemyLeft = await door();
  await steps(220); out.closedAfter = await door();
  // You in the doorway: stand there, it never shuts (you're "near" too).
  await ev(() => window.game.player.reset([14, 0, -39], 0)); await steps(40);
  await ev(() => window.game.player.reset([17, 0, -39], 0)); await steps(600); out.youInDoorway10s = await door();
  // Even with door timing that would close (you count as near), check the doorway rule alone: open distance 0.
  await ev(() => { const g = window.game; g.lvl.__saved = 1; }); 
  // A closed door holds enemies in: awake dough and a Cream Puff in the fridge, you outside past 4 m.
  await ev(() => { const g = window.game; g.player.reset([7, 0, -39], Math.PI / 2); });
  await steps(300);
  await ev(() => { const g = window.game; g.enemies.clear(); window.__d = g.enemies.spawn('moldyDough', [21, 0, -37], { awake: true }); window.__u = g.enemies.spawn('creamPuff', [23, 0, -39], { awake: true }); window.__d.cfg = { ...window.__d.cfg, damage: 0 }; });
  await steps(600);
  out.heldIn = await ev(() => ({ dough: +window.__d.pos[0].toFixed(1), puff: +window.__u.pos[0].toFixed(1), puffY: +window.__u.pos[1].toFixed(1), doughSteps: window.game.lvl.flow.stepsAt(window.__d.pos[0], window.__d.pos[2]), door: window.game.doors.list.find((d) => d.col === 8 && d.row === 19).amount }));
  // Then you open it and they come out.
  await ev(() => window.game.player.reset([13, 0, -39], Math.PI / 2)); await steps(300);
  out.cameOut = await ev(() => ({ dough: +window.__d.pos[0].toFixed(1), doughSteps: window.game.lvl.flow.stepsAt(window.__d.pos[0], window.__d.pos[2]) }));
  // Respawn: all doors shut at once.
  await ev(() => window.game.respawn()); out.afterRespawn = await ev(() => window.game.doors.list.map((d) => d.amount));
  // Custom timing: level 1 with 'doors: open 8, close 1'.
  await ev(() => { const g = window.game; g.startCustom({ ...g.levels[0], doorTiming: { openDistance: 8, closeDelay: 1 } }, { source: 'mine', id: 'x' }); });
  await freezeSim(p);
  out.customTiming = await ev(() => window.game.doors.timing);
  await ev(() => { const g = window.game; g.enemies.clear(); g.run.health = 1e6; g.player.reset([10, 0, -39], 0); }); await steps(40);
  out.custom7m = await door();
  await ev(() => window.game.player.reset([3, 0, -39], 0)); await steps(54); out.custom0_9s = await door();
  await steps(36); out.custom1_5s = await door();
  // Speed: a frame with doors ticking.
  const stepMs = await ev(() => { const t = performance.now(); for (let i = 0; i < 600; i++) window.game.update(1 / 60); return +((performance.now() - t) / 600).toFixed(3); });
  expect(out).toEqual({
  "doors": [
    "8,19",
    "13,19"
  ],
  "timing": {
    "openDistance": 4,
    "closeDelay": 3
  },
  "farClosed": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 0,
    "open": false,
    "away": Infinity
  },
  "sightClosed": false,
  "shotClosed": {
    "health": 70,
    "start": 70
  },
  "crumbDamageClosed": 0,
  "blastClosed": 0,
  "opening": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 0.20833333333333331,
    "open": true,
    "away": 0
  },
  "openNear": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 1,
    "open": true,
    "away": 0
  },
  "sightOpen": true,
  "shotOpen": {
    "before": 70,
    "after": 42.5
  },
  "crumbDamageOpen": 10,
  "blastOpen": 10,
  "walkedOut": {
    "x": 14.8,
    "out": true
  },
  "at2_8s": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 1,
    "open": true,
    "away": 2.833333333333328
  },
  "at3_5s": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 0,
    "open": false,
    "away": 3.4999999999999925
  },
  "at4s": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 0,
    "open": false,
    "away": 3.9999999999999907
  },
  "enemyInDoorway6s": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 1,
    "open": true,
    "away": 6.666666666666648
  },
  "afterEnemyLeft": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 0.5833333333333337,
    "open": false,
    "away": 6.833333333333314
  },
  "closedAfter": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 0,
    "open": false,
    "away": 10.500000000000101
  },
  "youInDoorway10s": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 1,
    "open": true,
    "away": 0
  },
  "heldIn": {
    "dough": 21,
    "puff": 17.8,
    "puffY": 4.5,
    "doughSteps": -1,
    "door": 0
  },
  "cameOut": {
    "dough": 14.3,
    "doughSteps": -1
  },
  "afterRespawn": [
    0,
    0
  ],
  "customTiming": {
    "openDistance": 8,
    "closeDelay": 1
  },
  "custom7m": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 1,
    "open": true,
    "away": 0
  },
  "custom0_9s": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 1,
    "open": true,
    "away": 0.9000000000000011
  },
  "custom1_5s": {
    "col": 8,
    "row": 19,
    "lock": null,
    "amount": 0,
    "open": false,
    "away": 1.4999999999999996
  }
});
  expect(stepMs).toBeLessThan(1); // a game step with doors ticking stays cheap
});
