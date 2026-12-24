// The fight bot. For each main level it plays a few runs and prints a table:
// whether it killed every enemy it could get to, deaths, health lost and time.
//
// How it plays, like an average player:
// - walks the level with its own flow field to the nearest live enemy it can reach
// - fights from where it can see the enemy: keeps 6-14 m away and strafes
// - aims at a random spot around the enemy, so about half its shots miss
// - reacts to an attack warning only 70% of the time, 0.4 s late, by stepping
//   aside or backing off
// - takes donuts when it's hurt; dies and respawns at checkpoints like you
// - gives up after 10 minutes of game time
// If it's stuck against something for 3 s it's moved one cell on (counted as "assists").
//
// Settings (environment): BOT_LEVELS=1,2,3 (default all 6), BOT_RUNS=5,
// BOT_PISTOL=1 (pistol only), BOT_OUT=file.json (save the results),
// BOT_GUN=mortar (carry this gun next to the Pistol instead of the usual
// guns) or BOT_GUN=shotgun,whisk (carry this pair), used with the gun bench's
// fighting distances and aim rules (scripts/gunBench/aim.js). With a pair it
// uses whichever gun suits the distance. BOT_SMACK=0 turns its smack off.
// Without BOT_PISTOL it has a usual loadout for where you'd be by then:
// Level 1 the pistol only, Levels 2-3 the Sprinkle Shotgun and Whisk Blaster,
// Levels 4-6 the Whisk Blaster with the Pistol, a health and an armor upgrade (as
// before part 3: a bot that misses a lot plays the Whisk + Sniper pair badly, so
// it would make those levels look harder than they are).
//
// The smack, like a person (as the gun bench): only when an enemy is in reach
// and it isn't a Yeast Bomb, and only when it helps (the gun is empty or
// reloading, or it's the Pistol); it lets a chance go 25% of the time and is
// 0.4 s late 25% of the time, aiming with the same wobble as its shots.
import fs from 'node:fs';
import { test } from '../../tests/helpers.js';
import { AIM_SRC } from '../gunBench/aim.js';
import { CONFIG } from '../../src/config.js';

const LEVELS = (process.env.BOT_LEVELS || '1,2,3,4,5,6').split(',').map(Number);
const RUNS = Number(process.env.BOT_RUNS || 5);
const PISTOL = process.env.BOT_PISTOL === '1';
const LIMIT = 600; // seconds of game time
const GUN = process.env.BOT_GUN || null;
const SMACK = process.env.BOT_SMACK !== '0';

/** What it carries on level n: { guns, loadout, ... } for the shop save. */
const loadout = (n) => {
  const extra = n >= 4 ? { health: 1, armor: 1 } : {};
  const list = GUN ? (GUN.includes(',') ? GUN.split(',') : ['pistol', GUN]) : PISTOL || n === 1 ? ['pistol'] : n <= 3 ? ['shotgun', 'whisk'] : ['pistol', 'whisk'];
  return { guns: ['pistol', ...list].filter((v, i, a) => a.indexOf(v) === i), loadout: list, ...(list.length > 1 ? extra : {}) };
};
/** 'backup' (a gun with the Pistol), 'pair' (2 guns) or 'pistol' (the Pistol only). */
const modeFor = (n) => {
  const l = loadout(n).loadout;
  return l.length === 1 ? 'pistol' : l[0] === 'pistol' ? 'backup' : 'pair';
};
const label = () => (PISTOL ? ' (pistol only)' : GUN ? ` (${GUN})` : ' (L1 pistol, L2-3 shotgun+whisk, L4-6 whisk with the pistol)') + (SMACK ? ', with the smack' : ', no smack');

// The bot's brain, run inside the page. One call plays `steps` fixed steps.
const BRAIN = `
window.__bot = (() => {
  const g = window.game;
  const H = 1 / 60;
  const ALL = { ladders: true, toasters: true };
  let rng = 1;
  const rand = () => ((rng = (rng * 16807) % 2147483647) - 1) / 2147483646;
  const MODE = window.__botMode;
  const SMACK = ${SMACK};
  const SMACK_RANGE = ${CONFIG.smack.range};
  ${AIM_SRC}
  const s = { hurtBy: {}, field: null, fieldFor: null, target: null, retarget: 0, strafe: 1, strafeT: 0, dodge: 0, dodgeDir: null,
    pending: [], seen: new Set(), skip: new Set(), chase: 0, stuck: 0, last: null, shotT: 0, deaths: 0, lost: 0, assists: 0, time: 0, done: false, hp: 0,
    smacks: 0, smackAt: null, smackSkip: 0, lastSwitch: -9 };
  const mainSlot = () => (MODE === 'backup' ? 1 : 0);
  const hasAmmo = (c) => c.stats.returns || c.reserve === null || c.mag + (c.reserve ?? 0) > 0;
  /** With a pair: switch to the gun that suits distance d clearly better (by 2 m, or this one is empty), at most once a second. */
  function pickPairGun(d) {
    const cs = g.guns.carried;
    const off = (c) => (hasAmmo(c) ? Math.max(0, PLAY[c.id].near - d, d - PLAY[c.id].far) : 999);
    const cur = g.guns.active.slot, other = 1 - cur;
    if (!cs[other]) return;
    const a = off(cs[cur]), b = off(cs[other]);
    if ((b + 2 < a || (a >= 999 && b < 999)) && s.time - s.lastSwitch > 1) { g.guns.select(other); s.lastSwitch = s.time; }
  }
  const gap = (e) => Math.max(0, flat(e.pos, eye()) - (e.half?.[0] ?? 0.5));
  /** The smack (see the top of this file). Returns true on the step it presses. */
  function trySmack(e) {
    if (!SMACK || !e || e.donut) return false;
    const info = g.smackInfo();
    const c = g.guns.active;
    const S = g.guns.carried[c.slot];
    const helps = c.id === 'pistol' || c.reload !== null || (S && (!hasAmmo(S) || S.mag === 0));
    const inReach = e.type !== 'yeastBomb' && gap(e) <= SMACK_RANGE - 0.2 && Math.abs(e.pos[1] - eye()[1]) < 2;
    if (!inReach || !helps || !info.ready || g.guns.swinging || s.time < s.smackSkip) { if (!inReach) s.smackAt = null; return false; }
    if (s.smackAt === null) {
      const r = rand();
      if (r < 0.25) { s.smackSkip = s.time + 0.8; return false; }
      s.smackAt = s.time + (r < 0.5 ? 0.4 : 0);
    }
    if (s.time < s.smackAt) return false;
    s.smackAt = null;
    aimAt(e);
    g.__press.add('smack');
    s.smacks++;
    return true;
  }
  const P = () => g.player.state.position;
  const feet = () => g.player.feetY;
  const eye = () => g.player.aim().origin;
  const alive = () => g.enemies.list.filter((e) => !e.dead);
  const mid = (e) => [e.pos[0], e.pos[1] + (e.half?.[1] ?? 0.6), e.pos[2]];
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const sees = (e) => g.bot.sees(eye(), mid(e));
  function reset(seed) {
    rng = seed;
    Object.assign(s, { field: g.bot.field(6), fieldFor: null, target: null, retarget: 0, dodge: 0, pending: [], seen: new Set(), skip: new Set(), chase: 0, stuck: 0, last: null, deaths: 0, lost: 0, assists: 0, time: 0, done: false, hp: g.run.health, smacks: 0, smackAt: null, smackSkip: 0, lastSwitch: -9 });
    g.guns.select(mainSlot());
  }
  // Warnings it can react to: [key, enemy] for each attack about to happen.
  function warnings() {
    const out = [];
    const p = P();
    for (const e of alive()) {
      const d = flat(e.pos, p);
      let w = false;
      if (e.type === 'pretzelRoller' && e.mode === 'coil') w = true;
      else if ((e.type === 'staleLoaf' || e.type === 'waffleGuard') && e.windup > 0 && d < 5) w = true;
      else if (e.type === 'yeastBomb' && (e.fuse ?? null) !== null && d < 6) w = true;
      else if (e.type === 'popcornKernel' && e.fuse !== null && e.fuse !== undefined && d < 5) w = true;
      else if (e.type === 'creamPuff' && e.mode === 'wobble') w = true;
      else if (e.warning && d < 12) w = true; // new enemies flag their own warnings
      if (w) out.push([e.id + ':' + (e.attackCount ?? 0) + ':' + Math.floor(s.time / 1.5), e]);
    }
    return out;
  }
  // Hold keys to move along the flat direction [dx, dz] while facing yaw.
  function move(dir, held) {
    if (!dir) return;
    const y = g.player.state.yaw;
    const f = dir[0] * Math.sin(y) + dir[1] * Math.cos(y);
    const r = dir[0] * Math.cos(y) - dir[1] * Math.sin(y);
    if (f > 0.38) held.add('forward');
    if (f < -0.38) held.add('back');
    if (r > 0.38) held.add('right');
    if (r < -0.38) held.add('left');
  }
  function aimAt(e) {
    const a = eye();
    const m = mid(e);
    // A random spot around it: inside its own width half the time.
    const R = Math.max(0.3, (e.half?.[0] ?? 0.5)) * Math.SQRT2;
    const ang = rand() * Math.PI * 2;
    const rr = R * Math.sqrt(rand());
    const dx0 = m[0] - a[0], dz0 = m[2] - a[2];
    const len = Math.hypot(dx0, dz0) || 1;
    const t = [m[0] + (dz0 / len) * Math.cos(ang) * rr, m[1] + Math.sin(ang) * rr, m[2] - (dx0 / len) * Math.cos(ang) * rr];
    const dx = t[0] - a[0], dy = t[1] - a[1], dz = t[2] - a[2];
    g.player.state.yaw = Math.atan2(dx, dz);
    g.player.state.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
  }
  function pickTarget() {
    const near = g.lvl.flow.get({ climbs: ALL, speed: 6 });
    const p = P();
    let best = null, bestT = Infinity;
    for (const e of alive()) {
      if (s.skip.has(e)) continue;
      let t = near.stepsAt(e.pos[0], e.pos[1], e.pos[2]);
      // No walking way (up on a counter, say): straight there, jumping.
      if (t < 0) t = 30 + flat(e.pos, p) / 6;
      if (t < bestT) { bestT = t; best = e; }
    }
    // Hurt: a donut nearby first.
    if (g.run.health < 50) {
      for (const d of g.pickups.live ?? []) {
        if (d.kind !== 'donut') continue;
        const t = near.stepsAt(d.pos[0], d.pos[1] ?? 0, d.pos[2]);
        if (t >= 0 && t < Math.min(bestT, 8)) { bestT = t; best = { donut: d, pos: d.pos }; }
      }
    }
    return best;
  }
  function step() {
    const held = new Set();
    if (g.run.screen === 'gift') g.run.screen = null;
    if (g.run.screen === 'dead') { if (window.__botLog) window.__botLog.push({ t: +s.time.toFixed(1), at: P().map((v) => +v.toFixed(0)), near: g.enemies.list.filter((x) => flat(x.pos, P()) < 8).map((x) => x.type), gun: g.guns.active?.id }); s.deaths++; g.respawn(); s.skip.clear(); s.hp = g.run.health; g.guns.select(mainSlot()); s.target = null; }
    if (g.run.screen) return;
    s.time += H;
    s.retarget -= H;
    const p = P();
    if (!s.target || s.target.dead || s.retarget <= 0 || (s.target.donut && !(g.pickups.live ?? []).includes(s.target.donut))) {
      const was = s.target;
      s.target = pickTarget();
      if (s.target !== was) s.noWay = 0; // (each target gets its own 8 s)
      s.retarget = 0.5;
    }
    if (!s.target) { if (!alive().some((e) => !s.skip.has(e))) s.done = true; g.__held = held; g.update(H); return; }
    const e = s.target;
    if (e === s.chasing) s.chase += H; else { s.chasing = e; s.chase = 0; }
    // No way there and out of sight for 8 s (up on a counter, say): leave it.
    if (!e.donut && !sees(e) && !s.field.next(p[0], feet(), p[2])) s.noWay = (s.noWay ?? 0) + H; else s.noWay = 0;
    if ((s.chase > 90 || s.noWay > 8) && !e.donut) { s.skip.add(e); s.target = null; s.skipped = (s.skipped ?? 0) + 1; g.__held = held; g.update(H); return; }
    // Warnings: notice it (70%), react 0.4 s later for 0.7 s.
    for (const [k, w] of warnings()) {
      if (s.seen.has(k)) continue;
      s.seen.add(k);
      if (rand() < 0.7) s.pending.push([s.time + 0.4, w]);
    }
    while (s.pending.length && s.pending[0][0] <= s.time) {
      const w = s.pending.shift()[1];
      const dx = p[0] - w.pos[0], dz = p[2] - w.pos[2];
      const l = Math.hypot(dx, dz) || 1;
      const side = rand() < 0.5 ? 1 : -1;
      s.dodgeDir = [dx / l * 0.5 + (-dz / l) * side, dz / l * 0.5 + (dx / l) * side];
      s.dodge = 0.7;
    }
    const d = flat(e.pos, p);
    if (MODE === 'pair' && !e.donut) pickPairGun(d);
    const gun = MODE !== 'pistol' ? g.guns.active.id : null;
    const play = gun ? PLAY[gun] : null;
    const fighting = !e.donut && d < (play ? Math.max(18, play.far) : 18) && sees(e);
    if (fighting && trySmack(e)) {
      // (this step it smacks instead of shooting)
    } else if (fighting && play) {
      // With BOT_GUN: the bench's aim rule for the gun in hand, and its click rate.
      const firing = aimGun(gun, e, { eye: eye(), sees: (pt) => g.bot.sees(eye(), pt), job: null });
      s.shotT -= H;
      if (firing && !play.click) held.add('shoot');
      if (firing && play.click && s.shotT <= 0) { g.__press.add('shoot'); s.shotT = CLICK_EVERY; }
    } else if (fighting) {
      aimAt(e);
      s.shotT -= H;
      if (s.shotT <= 0) { g.__press.add('shoot'); s.shotT = 0.3; }
      held.add('shoot');
    }
    if (s.dodge > 0) {
      s.dodge -= H;
      move(s.dodgeDir, held);
    } else if (fighting && d < (play ? play.near : g.guns.active.id === 'shotgun' ? 3 : 6)) {
      move([(p[0] - e.pos[0]) / d, (p[2] - e.pos[2]) / d], held);
    } else if (fighting && d < (play ? play.far : g.guns.active.id === 'shotgun' ? 8 : 14)) {
      s.strafeT -= H;
      if (s.strafeT <= 0) { s.strafe = -s.strafe; s.strafeT = 1 + rand(); }
      const dx = (e.pos[0] - p[0]) / d, dz = (e.pos[2] - p[2]) / d;
      move([-dz * s.strafe, dx * s.strafe], held);
    } else {
      // Walk there with its own flow field.
      const key = s.field.keyAt(e.pos[0], e.pos[1], e.pos[2]);
      if (key !== s.fieldFor) { s.field.update(e.pos[0], e.pos[2], e.pos[1] + 0.9); s.fieldFor = key; }
      const n = s.field.next(p[0], feet(), p[2]);
      let dir = n?.dir;
      if (!dir) { const l = d || 1; dir = [(e.pos[0] - p[0]) / l, (e.pos[2] - p[2]) / l]; }
      if (!fighting) { g.player.state.yaw = Math.atan2(dir[0], dir[1]); g.player.state.pitch = 0; }
      move(dir, held);
      // Stuck: jump; still stuck after 3 s, move it on a cell.
      if (s.last && Math.hypot(p[0] - s.last[0], p[2] - s.last[2]) < 0.02 ) s.stuck += H; else s.stuck = 0;
      if ((s.stuck > 0.5 && s.stuck < 0.52) || (s.stuck > 1.5 && s.stuck < 1.52)) g.__press.add('jump');
      if (s.stuck > 3 && n?.to) {
        const [c, r] = n.to;
        const cc = s.field.centerOf(c, r);
        g.player.state.climbing = null;
        g.player.reset([cc[0], s.field.heightOf(c, r) + 0.05, cc[2]], g.player.state.yaw);
        s.assists++;
        s.stuck = 0;
      }
    }
    s.last = [...p];
    // On a ladder: face it and hold only forward, with no fighting, so the
    // ladder controls never read a stray key as "climb down" or a stuck-jump
    // as "let go". Rising counts as moving (no stuck checks).
    const lad = g.player.state.climbing;
    if (lad) {
      held.clear();
      held.add('forward');
      g.__press.delete('jump');
      g.__press.delete('dash');
      g.__press.delete('smack');
      g.__press.delete('shoot');
      g.player.state.yaw = Math.atan2(lad.dir[0], lad.dir[2]);
      g.player.state.pitch = 0;
      s.stuck = 0;
    }
    g.__held = held;
    const before = g.run.health;
    g.update(H);
    if (g.run.health < before) {
      s.lost += before - g.run.health;
      // Who hurt it: the nearest enemy (good enough to see which kind does the damage).
      let who = 'other', best = 10;
      for (const x of g.enemies.list) { const dd = Math.hypot(x.pos[0] - P()[0], x.pos[2] - P()[2]); if (dd < best) { best = dd; who = x.type; } }
      s.hurtBy[who] = (s.hurtBy[who] ?? 0) + before - g.run.health;
    }
    if (s.time >= ${LIMIT}) s.done = true;
  }
  return {
    reset,
    play(steps) {
      for (let i = 0; i < steps && !s.done; i++) step();
      const t = s.target;
      const dbg = { pos: P().map((v) => +v.toFixed(1)), target: t ? (t.donut ? 'donut' : t.type) + '@' + t.pos.map((v) => +v.toFixed(1)) : null, screen: g.run.screen, next: t ? s.field.next(P()[0], feet(), P()[2]) : null, sees: t && !t.donut ? sees(t) : null };
      return { dbg, done: s.done, time: +s.time.toFixed(1), smacks: s.smacks, deaths: s.deaths, lost: Math.round(s.lost), assists: s.assists, left: alive().length, skipped: s.skipped ?? 0, hurtBy: Object.fromEntries(Object.entries(s.hurtBy).map(([k, v]) => [k, Math.round(v)])) };
    },
  };
})();
`;

const results = [];

for (const n of LEVELS) {
  for (let run = 0; run < RUNS; run++) {
    test(`level ${n}, run ${run + 1}`, async ({ game: p }) => {
      await p.evaluate((s) => localStorage.setItem('doughm.shop.v1', JSON.stringify({ ...JSON.parse(s) })), JSON.stringify(loadout(n)));
      await p.reload();
      await p.waitForFunction(() => window.game?.update);
      await p.click('#playBtn');
      await p.waitForTimeout(400);
      // Owning 3 guns, the gun pick comes first: the saved pick is filled in.
      if (await p.isVisible('#loadoutPanel')) { await p.click('#loadoutStartBtn'); await p.waitForTimeout(400); }
      await p.evaluate((i) => window.game.startLevel(i), n - 1);
      await p.waitForTimeout(400);
      await p.evaluate(() => {
        const g = window.game;
        g.engine.stopRenderLoop();
        g.__held = new Set();
        g.__press = new Set();
        g.input._setEnabled?.(true);
        Object.defineProperty(g.input, 'enabled', { get: () => true, configurable: true });
        g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
        g.input.isDown = (a) => g.__held.has(a);
        g.input.pressed = (a) => (g.__press.has(a) ? (g.__press.delete(a), true) : false);
        g.run.screen = null;
      });
      await p.evaluate((m) => (window.__botMode = m), modeFor(n));
      await p.evaluate(BRAIN);
      if (process.env.BOT_DEBUG) await p.evaluate(() => (window.__botLog = []));
      await p.evaluate((seed) => window.__bot.reset(seed), 1000 + n * 97 + run * 7919);
      let r;
      do {
        r = await p.evaluate(() => window.__bot.play(1200));
        if (process.env.BOT_DEBUG) console.log(JSON.stringify(r), JSON.stringify(await p.evaluate(() => (window.__botLog ?? []).splice(0))));
      } while (!r.done);
      delete r.dbg;
      // Cleared: it killed every enemy it could get to, in time (it can't jump up onto counters, so it leaves the ones up there).
      const row = { level: n, run: run + 1, cleared: r.left <= r.skipped && r.time < LIMIT, ...r };
      results.push(row);
      console.log(JSON.stringify(row));
    });
  }
}

test.afterAll(() => {
  const by = new Map();
  for (const r of results) by.set(r.level, [...(by.get(r.level) ?? []), r]);
  console.log(`\nFight bot${label()}: ${RUNS} runs per level`);
  console.log('Level | Cleared | Deaths (avg) | Health lost (avg) | Time (avg s) | Enemies left (avg) | Assists');
  for (const [n, rs] of [...by].sort((a, b) => a[0] - b[0])) {
    const avg = (k) => (rs.reduce((t, r) => t + r[k], 0) / rs.length).toFixed(1);
    console.log(`${n} | ${rs.filter((r) => r.cleared).length}/${rs.length} | ${avg('deaths')} | ${avg('lost')} | ${avg('time')} | ${avg('left')} | ${avg('assists')}`);
  }
  if (process.env.BOT_OUT) fs.writeFileSync(process.env.BOT_OUT, JSON.stringify(results, null, 1));
});
