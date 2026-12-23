// The Cookie Cutter: bounces round a corner to hit what you can't see,
// passes through you on the way back, breaks after 3 bounces or 3 s, and
// never hurts you. Uses the Corner Test map through the Level Builder.
import fs from 'node:fs';
import { test, expect, freezeSim, startClick } from './helpers.js';

test('Cookie Cutter bounces', async ({ game: p }) => {
  const ev = (f, a) => p.evaluate(f, a);
  const out = {};
  await ev(() => { localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'cutter'], loadout: 'cutter' })); });
  await p.reload(); await p.waitForTimeout(1200);
  // Load the corner level through the builder's Paste Map Text, then Test Play.
  await p.click('#settingsBtn'); await p.click('#builderBtn'); await p.click('#bNewBtn'); await p.waitForTimeout(700);
  await p.click('#bPasteBtn'); await p.fill('#bPasteText', fs.readFileSync(new URL('./maps/corner.txt', import.meta.url), 'utf8')); await p.click('#bPasteLoad'); await p.waitForTimeout(900);
  out.problems = await ev(() => window.game.builder.state.result.problems.length);
  await p.click('#bTestBtn'); await p.waitForTimeout(800);
  if (await p.isVisible('#loadoutPanel')) { await startClick(p, '#loadoutList button:has-text("Cookie Cutter")'); await p.waitForTimeout(400); }
  await freezeSim(p);
  out.level = await ev(() => window.game.lvl.custom?.level?.name);
  const run = (setup) => ev((setup) => {
    const g = window.game; g.shots.clear(); g.run.health = 100; g.run.armor = 0; g.enemies.clear();
    const S = eval('(' + setup + ')'); return S(g);
  }, setup.toString());
  // 1. Corner: enemy behind the wall at col 13 row 5; you at col 3 row 5. Bounce off the top wall.
  out.corner = await run((g) => {
    g.player.reset([7, 0, -11], Math.PI / 2);
    const e = g.enemies.spawn('moldyDough', [27, 0, -11], { id: 'hid' }); e.cfg = { ...e.cfg, speed: 0, damage: 0 }; e.health = 1000;
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    const canSee = e.canSee;
    const a = g.player.aim();
    // Aim at the enemy's mirror image in the top wall's face (z = -2).
    const tx = 27, tz = -2 + (-2 - -11); const dx = tx - a.origin[0], dz = tz - a.origin[2], dy = e.pos[1] - a.origin[1];
    const L = Math.hypot(dx, dz, dy);
    g.shots.spawn(a.origin, [dx / L, dy / L, dz / L], g.guns.carried[1].stats, a.origin);
    const s = g.shots.live[0]; let steps = 0, bounces = 0;
    while (g.shots.live.length && steps < 300) { const bl = s.bouncesLeft; g.update(1 / 60); if (s.bouncesLeft < bl) bounces++; steps++; }
    return { canSeeEnemy: canSee, steps, bounces, damage: 1000 - e.health, crumbs: g.particles.live?.filter?.(q => q.look === 'bit_cookie').length };
  });
  // 2. Straight at the west wall: it bounces back through you and hits the dough behind you.
  out.selfBounce = await run((g) => {
    g.player.reset([7, 0, -15], -Math.PI / 2); // facing west, wall face at x = 2
    const e = g.enemies.spawn('moldyDough', [17, 0, -15], { id: 'behind' }); e.cfg = { ...e.cfg, speed: 0, damage: 0 }; e.health = 1000;
    const a = g.player.aim(); g.player.state.pitch = 0;
    const path = (a.origin[0] - 2) + (17 - 2); const dy = (e.pos[1] - a.origin[1]) / path; const L = Math.hypot(1, dy);
    g.shots.spawn(a.origin, [-1 / L, dy / L, 0], g.guns.carried[1].stats, a.origin);
    const s = g.shots.live[0]; let passedYou = false; let steps = 0;
    while (g.shots.live.length && steps < 300) { const x0 = s.pos[0]; g.update(1 / 60); if (s.dir[0] > 0 && x0 < 7 && s.pos[0] >= 7) passedYou = true; steps++; }
    return { passedThroughYou: passedYou, yourHealth: g.run.health, dead: g.run.screen, enemyDamage: 1000 - e.health };
  });
  // 3. Bounce back and forth in a 1-row gap with no enemy: 3 bounces, then it breaks.
  out.limit = await run((g) => {
    g.player.reset([7, 0, -15], -Math.PI / 2);
    const a = g.player.aim();
    g.shots.spawn(a.origin, [-1, 0, 0], { ...g.guns.carried[1].stats, projectileSpeed: 200, range: 1000 }, a.origin); // fast, so it runs out of bounces before time
    const s = g.shots.live[0]; let steps = 0; let bounces = 0;
    while (g.shots.live.length && steps < 400) { const bl = s.bouncesLeft; g.update(1 / 60); if (s.bouncesLeft < bl) bounces++; steps++; }
    return { bounces, seconds: +(steps / 60).toFixed(2), yourHealth: g.run.health };
  });
  // 4. Lifetime: straight down a long open run, no walls for 3 s? Fire up into the open air on a slant.
  out.lifetime = await run((g) => {
    g.player.reset([7, 0, -15], Math.PI / 2);
    const st = { ...g.guns.carried[1].stats, projectileSpeed: 5 }; // slow, so time runs out before range
    const a = g.player.aim(); g.shots.spawn(a.origin, [1, 0, 0], st, a.origin);
    let steps = 0; while (g.shots.live.length && steps < 400) { g.update(1 / 60); steps++; }
    return { seconds: +(steps / 60).toFixed(2) };
  });
  // 5. Real trigger pull at a wall many times: you never take damage.
  out.spam = await run((g) => {
    g.player.reset([4, 0, -15], -Math.PI / 2); g.guns.select(1); for (let i = 0; i < 20; i++) g.update(1 / 60);
    g.guns.carried[1].mag = 15; g.guns.carried[1].reserve = 0; let fired = 0;
    for (let i = 0; i < 600; i++) { if (i % 45 === 0) { g.__press.add('shoot'); fired++; } g.update(1 / 60); }
    return { triggerPulls: fired, ammoLeft: g.guns.carried[1].reserve, yourHealth: g.run.health, screen: g.run.screen };
  });
  expect(out).toEqual({
  "problems": 0,
  "level": "Corner Test",
  "corner": {
    "canSeeEnemy": false,
    "steps": 53,
    "bounces": 1,
    "damage": 68.75,
    "crumbs": 6
  },
  "selfBounce": {
    "passedThroughYou": true,
    "yourHealth": 100,
    "dead": null,
    "enemyDamage": 68.75
  },
  "limit": {
    "bounces": 3,
    "seconds": 0.58,
    "yourHealth": 100
  },
  "lifetime": {
    "seconds": 3.02
  },
  "spam": {
    "triggerPulls": 14,
    "ammoLeft": 0,
    "yourHealth": 100,
    "screen": null
  }
});
});
