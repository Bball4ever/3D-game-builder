// Step 30 (audit ADD 1), part a: the sound engine (made in code), the gun, hit,
// smack, reload, enemy, hurt, low health and menu sounds, the Settings, and the caps.
import { test, expect, play, freezeSim, sim, menuClick } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { RECIPES } from '../src/audio/recipes.js';

const GUNS = Object.keys(CONFIG.guns).filter((k) => CONFIG.guns[k] && typeof CONFIG.guns[k] === 'object' && 'fireInterval' in CONFIG.guns[k]);
const names = (p) => p.evaluate(() => window.game.sound.log.map((e) => e.name));
const clearLog = (p) => p.evaluate(() => { window.game.sound.log.length = 0; });

test('every gun has its own sound, and each one is made differently', async ({ game: p }) => {
  expect(GUNS.length).toBe(12);
  const recipes = GUNS.map((id) => RECIPES[`gun_${id}`]);
  expect(recipes.every(Boolean)).toBe(true);
  expect(new Set(recipes.map((r) => JSON.stringify(r))).size).toBe(GUNS.length);
  await play(p);
  await freezeSim(p);
  for (const id of GUNS) {
    await clearLog(p);
    await p.evaluate((id) => {
      const g = window.game;
      g.run.screen = null;
      g.enemies.clear();
      g.guns.equip(id === 'pistol' ? ['pistol'] : ['pistol', id]);
      if (id !== 'pistol') g.guns.select(1);
    }, id);
    await sim(p, 25); // (the switch time)
    await sim(p, 3, ['shoot'], ['shoot']);
    const got = (await names(p)).filter((n) => n.startsWith('gun_'));
    expect(got[0], id).toBe(`gun_${id}`);
  }
});

test('hits: a center hit and an edge hit sound different; a kill pops; getting hurt thumps (not every step)', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const out = {};
    const shootAt = (offset) => {
      g.run.screen = null;
      g.enemies.clear();
      g.guns.equip(['pistol']);
      g.run.health = g.run.maxHealth = 1000;
      const pos = g.player.state.position;
      const e = g.enemies.spawn('moldyDough', [pos[0], pos[1], pos[2] + 4], { awake: true });
      e.cfg = { ...e.cfg, speed: 0, damage: 0, attackRange: 0 };
      e.health = 1e6;
      const o = g.player.aim().origin;
      const t = [e.pos[0] + offset * e.half[0], e.pos[1], e.pos[2]];
      const d = t.map((v, i) => v - o[i]);
      g.player.state.yaw = Math.atan2(d[0], d[2]);
      g.player.state.pitch = -Math.atan2(d[1], Math.hypot(d[0], d[2]));
      g.sound.log.length = 0;
      for (let i = 0; i < 60; i++) {
        g.__press.add('shoot');
        g.update(1 / 60);
        for (let k = 0; k < 15; k++) g.update(1 / 60);
      }
      return g.sound.log.map((x) => x.name);
    };
    out.center = shootAt(0);
    out.edge = shootAt(0.85);
    // A kill.
    g.enemies.clear();
    g.sound.log.length = 0;
    const pos = g.player.state.position;
    const e = g.enemies.spawn('moldyDough', [pos[0] + 3, pos[1], pos[2]], {});
    g.enemies.damage(e, 1e6);
    g.update(1 / 60);
    out.kill = g.sound.log.map((x) => x.name);
    // Hurt 10 times in 10 steps: the thump plays once (hurtGap).
    g.sound.log.length = 0;
    g.enemies.clear();
    g.run.health = g.run.maxHealth = 1000;
    for (let i = 0; i < 10; i++) {
      g.damagePlayer(1, null);
      g.update(1 / 60);
    }
    out.hurt = g.sound.log.map((x) => x.name).filter((n) => n === 'hurt').length;
    // Low health: a heartbeat every lowHealthBeat seconds, not every step.
    g.sound.log.length = 0;
    g.run.health = g.run.maxHealth * 0.2;
    for (let i = 0; i < 180; i++) g.update(1 / 60); // 3 s
    out.beats = g.sound.log.filter((x) => x.name === 'lowHealth').length;
    return out;
  });
  expect(r.center).toContain('hitCenter');
  expect(r.edge).toContain('hit');
  expect(r.edge.filter((n) => n === 'hit').length).toBeGreaterThan(r.edge.filter((n) => n === 'hitCenter').length);
  expect(r.center).toContain('enemyHurt');
  expect(r.kill).toContain('enemyDeath');
  expect(r.hurt).toBe(1);
  // 3 s / 0.9 s: beats at 0, 0.9, 1.8 and 2.7 s.
  expect(r.beats).toBe(Math.floor(3 / CONFIG.sound.lowHealthBeat) + 1);
});

test('the smack whooshes; a reload ends with a click', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    g.run.screen = null;
    g.enemies.clear();
    g.guns.equip(['pistol', 'shotgun']);
    g.guns.select(1);
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    g.sound.log.length = 0;
    g.__press.add('smack');
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    const smack = g.sound.log.map((x) => x.name);
    g.sound.log.length = 0;
    g.guns.carried[1].mag = 0;
    g.__press.add('reload');
    for (let i = 0; i < 60 * (g.guns.carried[1].stats.reloadTime + 0.5); i++) g.update(1 / 60);
    return { smack, reload: g.sound.log.map((x) => x.name), mag: g.guns.carried[1].mag };
  });
  expect(r.smack).toContain('smack');
  expect(r.mag).toBeGreaterThan(0);
  expect(r.reload).toContain('reloadDone');
});

test('sound starts on the first click; the caps hold, and a warning still plays over a wall of gunfire', async ({ game: p }) => {
  // Before any click: nothing has started, but play() still records.
  const before = await p.evaluate(() => {
    const s = window.game.sound;
    const played = s.play('click');
    return { started: s.started, played, logged: s.log.at(-1)?.name };
  });
  expect(before).toEqual({ started: false, played: false, logged: 'click' });
  await p.mouse.click(5, 5); // (any click starts sound)
  await expect.poll(() => p.evaluate(() => window.game.sound.started)).toBe(true);
  const r = await p.evaluate(async () => {
    const s = window.game.sound;
    s._unlock();
    // (The test browser may hold the context until it's resumed.)
    for (let i = 0; i < 20 && s.state !== 'running'; i++) await new Promise((r) => setTimeout(r, 50));
    const out = { state: s.state };
    const guns = ['gun_pistol', 'gun_shotgun', 'gun_whisk', 'gun_sniper', 'gun_mortar', 'gun_zapper', 'gun_chili', 'gun_croissant', 'gun_gumdrop', 'gun_baguette', 'gun_frosting', 'gun_cutter'];
    let played = 0;
    for (let i = 0; i < 50; i++) if (s.play(guns[i % guns.length])) played++;
    out.played = played;
    out.active = s.active;
    out.mostOfOne = Math.max(...guns.map((n) => s.playingCount(n)));
    for (let i = 0; i < 10; i++) s.play('gun_pistol');
    out.pistols = s.playingCount('gun_pistol');
    out.hurtPlayed = s.play('hurt'); // high priority: takes a gun sound's place
    out.activeAfter = s.active;
    return out;
  });
  expect(r.state).toBe('running');
  expect(r.active).toBeLessThanOrEqual(CONFIG.sound.maxVoices);
  expect(r.played).toBe(CONFIG.sound.maxVoices);
  expect(r.mostOfOne).toBeLessThanOrEqual(CONFIG.sound.perSound);
  expect(r.pistols).toBeLessThanOrEqual(CONFIG.sound.perSound);
  expect(r.hurtPlayed).toBe(true);
  expect(r.activeAfter).toBeLessThanOrEqual(CONFIG.sound.maxVoices);
});

test('Settings: master, effects and mute are saved and work; Reset to defaults restores them; Reset Progress keeps them', async ({ game: p }) => {
  await play(p);
  await p.evaluate(() => document.exitPointerLock());
  await menuClick(p, '#settingsBtn');
  await p.locator('#soundMaster').fill('40');
  await p.locator('#soundEffects').fill('60');
  await p.locator('#soundMute').check();
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('3dgb.settings.v1')).sound);
  expect(saved).toEqual({ master: 0.4, effects: 0.6, muted: true });
  await expect(p.locator('#soundMasterValue')).toHaveText('40%');
  const g1 = await p.evaluate(() => { window.game.sound._unlock(); return window.game.sound.gains; });
  expect(g1.master).toBe(0); // muted
  expect(g1.effects).toBeCloseTo(0.6, 5);
  expect(g1.music).toBe(1); // (room for music: its own gain, nothing in it yet)
  await p.locator('#soundMute').uncheck();
  expect((await p.evaluate(() => window.game.sound.gains)).master).toBeCloseTo(0.4, 5);
  // A reload keeps them.
  await p.reload();
  await expect.poll(() => p.evaluate(() => !!window.game?.sound)).toBe(true);
  expect(await p.evaluate(() => window.game.sound.settings)).toEqual({ master: 0.4, effects: 0.6, muted: false });
  // Reset Progress keeps them (like your controls and graphics).
  await p.evaluate(() => window.game.resetProgress());
  expect(await p.evaluate(() => window.game.sound.settings)).toEqual({ master: 0.4, effects: 0.6, muted: false });
  // Reset to defaults restores them.
  await menuClick(p, '#settingsBtn');
  await p.click('#resetBtn');
  expect(await p.evaluate(() => window.game.sound.settings)).toEqual({ master: 0.8, effects: 0.8, muted: false });
});

test('menu clicks tick', async ({ game: p }) => {
  await p.evaluate(() => { window.game.sound.log.length = 0; });
  await p.click('#settingsBtn');
  expect(await names(p)).toContain('click');
});
