// The Level 3 boss (The Burnt Loaf): waking it, its attacks and phases,
// staying on its platform, dying mid-fight, and the kill. The game is
// stepped by hand, so the numbers are exact.
import { test, expect, play, freezeSim } from './helpers.js';

test('the boss fight', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(() => {
    const g = window.game; const out = {};
    const cc = (c, r, y) => [(c + .5) * 2, y, -(r + .5) * 2];
    const step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
    const put = (c, r, y, yaw = 0) => { g.player.reset(cc(c, r, y), yaw); step(5); };
    const B = () => g.boss.boss;
    const fresh = () => { g.run.screen = null; g.startLevel(2); g.input.enabled = true; g.enemies.clear(); g.run.health = 1000; g.run.maxHealth = 1000; g.run.armor = 0; };
    const aimAt = (pos) => { const a = g.player.aim().origin; const d = pos.map((v, i) => v - a[i]); g.player.state.yaw = Math.atan2(d[0], d[2]); g.player.state.pitch = -Math.atan2(d[1], Math.hypot(d[0], d[2])); };
    const bar = () => !document.getElementById('bossBar').hidden;

    // 1. Shoot the idle boss from the east top shelf (off the platform).
    fresh(); put(20, 2, 16, -Math.PI / 2);
    out.idle = { state: B().state, bar: bar() };
    aimAt(B().pos); g.__press.add('shoot'); step(40);
    out.shotFromShelf = { health: B().health, state: B().state, bar: bar() };
    // 2. Stay on the shelf in its sight for 10 s: rolling pins keep coming, no slams or summons.
    let h = g.run.health, waves = 0, maxSummoned = 0;
    for (let i = 0; i < 600; i++) { g.update(1 / 60); waves = Math.max(waves, g.boss.waves.length); maxSummoned = Math.max(maxSummoned, B().summoned.length); }
    out.offPlatformInSight = { damageTaken: h - g.run.health, waves, summons: maxSummoned };
    // 3. Out of sight: right under the platform edge on the floor.
    fresh(); put(8, 9, 0, Math.PI); B().state = 'fight';
    h = g.run.health; let pinsSeen = 0;
    for (let i = 0; i < 360; i++) { g.update(1 / 60); pinsSeen = Math.max(pinsSeen, g.boss.pins.length); }
    out.outOfSight = { damageTaken: h - g.run.health, pinsSeen };
    // Any damage while idle (e.g. splash from below) does nothing but starts the fight.
    fresh(); put(8, 12, 0, Math.PI);
    const ret = g.boss.damage(50);
    out.idleDamage = { returned: ret, health: B().health, state: B().state };
    // 4. Recipe locked while alive.
    fresh(); put(2, 1, 18);
    out.recipeWhileAlive = { hasRecipe: g.lvl.hasRecipe, state: B().state, bar: bar() };
    // 5. Rolling pin: stand still 8 m away; then strafe.
    fresh(); put(8, 1, 18, Math.PI); B().state = 'fight'; B().attackTimer = 99;
    B().pos[0] = 17; B().pos[2] = -15; // center of the arena, south
    h = g.run.health; B().attack = { kind: 'pin', time: 0, windup: 0.5 }; step(90);
    out.pinStill = h - g.run.health;
    h = g.run.health; B().attack = { kind: 'pin', time: 0, windup: 0.5 }; step(30); g.__held = new Set(['left']); step(60); g.__held = new Set();
    out.pinStrafe = h - g.run.health;
    // 6. Shockwave: stand still; then jump over it.
    fresh(); put(2, 6, 18); B().state = 'fight'; B().attackTimer = 99;
    h = g.run.health; B().attack = { kind: 'slam', time: 0, windup: 0.8 };
    let vy = 0; for (let i = 0; i < 150; i++) { g.update(1 / 60); vy = Math.max(vy, g.player.state.velocity[1]); }
    out.waveStill = { dmg: h - g.run.health, bumpUp: +vy.toFixed(1), wavesLeft: g.boss.waves.length };
    put(2, 6, 18); B().pos = [...B().home]; h = g.run.health; B().attack = { kind: 'slam', time: 0, windup: 0.8 };
    let jumped = false, maxR = 0;
    for (let i = 0; i < 150; i++) {
      const w = g.boss.waves[0];
      if (w) maxR = Math.max(maxR, w.r);
      if (w && !jumped) { const P = g.player.state.position; const d = Math.hypot(P[0] - w.center[0], P[2] - w.center[1]); if (d - w.r < 2.2) { g.__press.add('jump'); jumped = true; } }
      g.update(1 / 60);
    }
    out.waveJump = { dmg: h - g.run.health, maxRingRadius: +maxR.toFixed(1) };
    // 7. Summons: three in a row, never more than 4.
    fresh(); put(2, 6, 18); B().state = 'fight'; B().attackTimer = 99;
    for (let k = 0; k < 3; k++) { B().attack = { kind: 'summon', time: 0, windup: 1 }; step(65); }
    out.summon1 = g.enemies.list.filter(e => e.noDrops).length;
    // 8. Phase 2.
    g.enemies.clear(); B().summoned = [];
    g.boss.damage(800);
    out.phase = B().phase;
    for (let k = 0; k < 3; k++) { B().attack = { kind: 'summon', time: 0, windup: 1 }; step(65); }
    out.summon2 = g.enemies.list.filter(e => e.noDrops).length;
    g.enemies.clear(); B().summoned = []; B().attackTimer = 99;
    B().attack = { kind: 'pin', time: 0, windup: 0.5 }; step(31); out.fanPins = g.boss.pins.length;
    step(60);
    B().attack = { kind: 'slam', time: 0, windup: 0.8 }; let mw = 0; for (let i = 0; i < 120; i++) { g.update(1 / 60); mw = Math.max(mw, g.boss.waves.length); }
    out.phase2Waves = mw;
    // Speed: boss walk distance in 1 s, phase 1 vs 2
    fresh(); put(2, 1, 18); B().state = 'fight'; B().attackTimer = 99;
    let x0 = B().pos[0], z0 = B().pos[2]; step(60); const s1 = Math.hypot(B().pos[0] - x0, B().pos[2] - z0);
    g.boss.damage(800); B().attack = null; B().attackTimer = 99; put(13, 7, 18); x0 = B().pos[0]; z0 = B().pos[2]; step(30); const s2 = Math.hypot(B().pos[0] - x0, B().pos[2] - z0) * 2;
    out.speed = { phase1: +s1.toFixed(2), phase2: +s2.toFixed(2) };
    // 9. Stays on its platform over 25 s of a full fight while you run around (and off).
    fresh(); put(12, 6, 18); B().state = 'fight';
    const pf = B().platform; let off = 0; const fits = () => { const [hx, , hz] = B().half; return [[-1,-1],[1,-1],[-1,1],[1,1]].every(([a, c]) => pf.cells.has(Math.floor(-(B().pos[2] + c * hz) / 2) * g.lvl.built.nav.width + Math.floor((B().pos[0] + a * hx) / 2))); };
    const spots = [[1, 1], [14, 7], [1, 7], [14, 1], [20, 2], [6, 12]];
    for (let i = 0; i < 1500; i++) { if (i % 250 === 0) { const [c, r2] = spots[(i / 250) % spots.length]; const y = c > 14 ? 16 : r2 > 7 ? 0 : 18; g.player.reset(cc(c, r2, y), 0); g.run.health = 1000; } g.update(1 / 60); if (!fits() || Math.abs(B().pos[1] - (18 + 1.5)) > 0.01) off++; }
    out.offPlatformSteps = off;
    // 10. Touching it hurts and shoves.
    fresh(); B().state = 'fight'; B().attackTimer = 99;
    g.player.reset([B().pos[0] + 2.3, 18, B().pos[2]], 0); h = g.run.health; step(20);
    out.contact = { dmg: +(h - g.run.health).toFixed(1), pushedTo: +Math.abs(g.player.state.position[0] - B().pos[0]).toFixed(1) };
    // 11. Baguette splash hurts it.
    const h0 = B().health; g.explode([B().pos[0] + 2.5, B().pos[1], B().pos[2]], { damage: 90, splashRadius: 4, splashMin: 0.25, selfDamageScale: 0 });
    out.splash = +(h0 - B().health).toFixed(1);
    // 12. Death mid-fight: back to full health, helpers gone, at the ladder checkpoint.
    fresh(); put(8, 9, 0); out.checkpointAtLadder = !!g.lvl.checkpoint && g.lvl.checkpoint.pos[0] === 17;
    put(2, 6, 18); B().attackTimer = 99; B().attack = { kind: 'summon', time: 0, windup: 1 }; step(70);
    g.boss.damage(800);
    const before = { health: B().health, phase: B().phase, helpers: g.enemies.list.filter(e => e.noDrops).length };
    g.damagePlayer(1e6); g.respawn();
    out.afterDeath = { before, health: B().health, phase: B().phase, state: B().state, helpers: g.enemies.list.filter(e => e.noDrops).length, at: g.player.state.position.map(v => +v.toFixed(1)), bar: (step(1), bar()) };
    // 13. Kill: coins, dome lifts, recipe, You Win.
    put(2, 6, 18); B().attackTimer = 99;
    const coinsBefore = g.pickups.list ? g.pickups.list.length : null;
    g.boss.damage(5000);
    out.killed = { state: B().state, bar: (step(1), bar()), alive: g.boss.alive() };
    step(220);
    const dome = g.scene.getMeshByName('recipeDome');
    out.domeGone = dome ? !dome.isEnabled() : 'no dome';
    put(2, 1, 18); out.recipeAfter = g.lvl.hasRecipe;
    g.player.reset(g.lvl.built.exit.pos, 0); step(10);
    out.screen = g.run.screen;
    return out;
  });
  expect(r).toEqual({
 "idle": {
  "state": "idle",
  "bar": false
 },
 "shotFromShelf": {
  "health": 1500,
  "state": "fight",
  "bar": true
 },
 "offPlatformInSight": {
  "damageTaken": 80,
  "waves": 0,
  "summons": 0
 },
 "outOfSight": {
  "damageTaken": 0,
  "pinsSeen": 0
 },
 "idleDamage": {
  "returned": 0,
  "health": 1500,
  "state": "fight"
 },
 "recipeWhileAlive": {
  "hasRecipe": false,
  "state": "fight",
  "bar": true
 },
 "pinStill": 20,
 "pinStrafe": 0,
 "waveStill": {
  "dmg": 25,
  "bumpUp": 6,
  "wavesLeft": 0
 },
 "waveJump": {
  "dmg": 0,
  "maxRingRadius": 16
 },
 "summon1": 4,
 "phase": 2,
 "summon2": 6,
 "fanPins": 3,
 "phase2Waves": 2,
 "speed": {
  "phase1": 2.5,
  "phase2": 3.5
 },
 "offPlatformSteps": 0,
 "contact": {
  "dmg": 3.8,
  "pushedTo": 3.7
 },
 "splash": 81.6,
 "checkpointAtLadder": true,
 "afterDeath": {
  "before": {
   "health": 700,
   "phase": 2,
   "helpers": 2
  },
  "health": 1500,
  "phase": 1,
  "state": "idle",
  "helpers": 0,
  "at": [
   17,
   0.9,
   -19
  ],
  "bar": false
 },
 "killed": {
  "state": "dead",
  "bar": false,
  "alive": false
 },
 "domeGone": true,
 "recipeAfter": true,
 "screen": "worldDone"
});
});
