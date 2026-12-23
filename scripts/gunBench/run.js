// Runs the gun bench in a page: loads a setup once, then plays seeded runs.
// Used by bench.spec.js (the full bench) and tests/gunBench.spec.js (a quick check).
import { SETUPS } from './setups.js';
import { AIM_SRC } from './aim.js';

const UP = { damage: 3, fireRate: 3, ammo: 3, reload: 3, accuracy: 3 };

/** The bench bot, run inside the page. */
const BRAIN = `
window.__bench = (() => {
  const g = window.game;
  const H = 1 / 60;
  let rng = 1;
  const rand = () => ((rng = (rng * 16807) % 2147483647) - 1) / 2147483646;
  ${AIM_SRC}
  const P = () => g.player.state.position;
  const eye = () => g.player.aim().origin;
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const sees = (to) => g.bot.sees(eye(), to);
  let s = null;

  /** Everything that can be shot this run: enemies, and the boss when there is one. */
  function targets() {
    const out = g.enemies.list.filter((e) => !e.dead);
    if (s.setup.boss && g.boss.alive()) out.push(g.boss.boss);
    return out;
  }

  function spawnAll(list, awake) {
    for (const t of list) {
      const e = g.enemies.spawn(t.type, t.pos, { awake });
      if (!e) continue;
      if (t.track) s.tracks.set(e, { base: [...e.pos], track: t.track, phase: rand() * 4 });
    }
  }

  // The game's own chances (enemy strafing, spread, drops) come from Math.random:
  // seeded too, so a run plays the same every time.
  let grng = 1;
  Math.random = () => ((grng = (grng * 48271) % 2147483647) - 1) / 2147483646;

  function reset(setup, gun, seed, cap) {
    rng = seed;
    grng = (seed * 31 + 7) % 2147483647;
    s = { setup, gun, cap, time: 0, dmg: 0, bossDmg: 0, lost: 0, selfLost: 0, deaths: 0, switches: 0, shots: 0, clickT: 0, tracks: new Map(),
      wave: 0, stuck: 0, assists: 0, lastP: null, done: false, cleared: false, strafe: 1, strafeT: 0, dodge: 0, dodgeDir: null, pending: [], seen: new Set(), field: null, fieldFor: null, last: new Map() };
    g.run.screen = null;
    if (setup.boss) {
      g.startLevel(setup.level);
      g.enemies.clear();
      // Start on the arena floor (setups.js).
      const [c, r] = setup.arena;
      const f = g.bot.field(6);
      const cc = f.centerOf(c, r);
      g.player.reset([cc[0], f.heightOf(c, r) + 0.05, cc[2]], Math.atan2(g.boss.boss.pos[0] - cc[0], g.boss.boss.pos[2] - cc[2]));
    } else {
      g.respawn();
      g.enemies.clear();
      g.player.reset([setup.start[0], 0.05, setup.start[1]], setup.start[2]);
      spawnAll(setup.enemies ?? setup.waves[0], setup.kind !== 'job');
    }
    g.run.armor = 0;
    g.guns.select(1);
    s.field = g.bot.field(6);
    s.startAmmo = ammoLeft();
    for (const e of targets()) s.last.set(e, e.health);
  }

  function ammoLeft() {
    const c = g.guns.carried[1];
    return c ? c.mag + (c.reserve ?? 0) : 0;
  }

  // Warnings it can react to (as the fight bot): [key, from].
  function warnings() {
    const out = [];
    const p = P();
    for (const e of g.enemies.list) {
      if (e.dead) continue;
      const d = flat(e.pos, p);
      let w = false;
      if ((e.type === 'staleLoaf' || e.type === 'waffleGuard') && e.windup > 0 && d < 5) w = true;
      else if (e.warning && d < 12) w = true;
      if (w) out.push([e.id + ':' + (e.attackCount ?? 0) + ':' + Math.floor(s.time / 1.5), e]);
    }
    const b = g.boss.boss;
    if (s.setup.boss && b && g.boss.alive() && b.attack && b.attack.time < b.attack.windup) out.push(['boss:' + b.attack.kind + ':' + Math.floor(s.time), b]);
    return out;
  }

  // Would a step this way walk off a ledge (a drop of more than 1 m)? A person doesn't.
  function offLedge(dir) {
    const p = P();
    const l = Math.hypot(dir[0], dir[1]) || 1;
    for (const k of [0.6, 1.2]) {
      const x = p[0] + (dir[0] / l) * k, z = p[2] + (dir[1] / l) * k;
      const c = Math.floor(x / 2), r = Math.floor(-z / 2);
      let h;
      try { h = s.field.heightOf(c, r); } catch { continue; } // outside the map: walls, not a drop
      if (h < g.player.feetY - 1) return true;
    }
    return false;
  }

  function move(dir, held, walking = false) {
    if (!dir) return;
    if (!walking && offLedge(dir)) return; // (the flow field knows its own drops)
    const y = g.player.state.yaw;
    const f = dir[0] * Math.sin(y) + dir[1] * Math.cos(y);
    const r = dir[0] * Math.cos(y) - dir[1] * Math.sin(y);
    if (f > 0.38) held.add('forward');
    if (f < -0.38) held.add('back');
    if (r > 0.38) held.add('right');
    if (r < -0.38) held.add('left');
  }

  function step() {
    const held = new Set();
    s.time += H;
    const job = s.setup.kind === 'job';
    // Sleeping spitters walk their tracks; once a hit wakes one, the game takes over.
    for (const [e, t] of s.tracks) {
      if (e.dead || e.awake) { s.tracks.delete(e); continue; }
      const A = t.track[0];
      const k = ((s.time * 1.5) / (2 * A) + t.phase) % 2; // a triangle wave at 1.5 m/s
      e.pos[0] = t.base[0] - A + 2 * A * (k < 1 ? k : 2 - k);
    }
    const p = P();
    const all = targets();
    let e = null, d = Infinity;
    for (const x of all) { const dd = flat(x.pos, p); if (dd < d) { d = dd; e = x; } }
    // Out of ammo: the backup Pistol.
    const c = g.guns.carried[1];
    if (g.guns.active.slot === 1 && c && !c.stats.returns && c.mag === 0 && (c.reserve ?? 1) === 0 && g.guns.active.reload === null) { g.guns.select(0); s.switches++; }
    const id = g.guns.active.id;
    // Warnings: notice it (70%), react 0.4 s later for 0.7 s (not in job setups: it stands still there).
    for (const [k, w] of warnings()) {
      if (s.seen.has(k)) continue;
      s.seen.add(k);
      if (!job && rand() < 0.7) s.pending.push([s.time + 0.4, w]);
    }
    while (s.pending.length && s.pending[0][0] <= s.time) {
      const w = s.pending.shift()[1];
      const dx = p[0] - w.pos[0], dz = p[2] - w.pos[2];
      const l = Math.hypot(dx, dz) || 1;
      const side = rand() < 0.5 ? 1 : -1;
      s.dodgeDir = [dx / l * 0.5 + (-dz / l) * side, dz / l * 0.5 + (dx / l) * side];
      s.dodge = 0.7;
    }
    let firing = false;
    if (e) {
      const prev = s.lastPos?.get(e);
      e.vel = prev ? [(e.pos[0] - prev[0]) / H, 0, (e.pos[2] - prev[2]) / H] : [0, 0, 0];
      const play = PLAY[id];
      // Like a person: it shoots whenever it can (seen, and within the gun's real reach);
      // its best distance only says where it walks. (Lobbed guns check their own reach.)
      const S = g.guns.carried[g.guns.active.slot].stats;
      const d3 = Math.hypot(e.pos[0] - eye()[0], e.pos[1] - eye()[1], e.pos[2] - eye()[2]);
      const inReach = play.lob || d3 <= (job ? 40 : Math.max(play.far, S.range ?? 0)) + 0.5;
      if (inReach) firing = aimGun(id, e, { eye: eye(), sees, job: job ? s.setup : null });
      if (firing && !job && play.lob !== true && !sees(e.pos)) firing = false;
    }
    s.lastPos = new Map(all.map((x) => [x, [...x.pos]]));
    if (firing) {
      held.add('shoot');
      if (PLAY[id].scope && job) held.add('scope');
      s.clickT -= H;
      if (s.clickT <= 0) { g.__press.add('shoot'); s.clickT = CLICK_EVERY; }
    }
    // Moving (general setups only).
    if (!job && e) {
      const play = PLAY[id];
      if (s.dodge > 0) {
        s.dodge -= H;
        move(s.dodgeDir, held);
      } else if (firing && d < play.near) {
        move([(p[0] - e.pos[0]) / d, (p[2] - e.pos[2]) / d], held);
      } else if (firing && (d < play.far || e === g.boss.boss)) {
        // (A boss stays on its own platform: once it can shoot one, it holds its ground and strafes.)
        s.strafeT -= H;
        if (s.strafeT <= 0) { s.strafe = -s.strafe; s.strafeT = 1 + rand(); }
        move([-(e.pos[2] - p[2]) / d * s.strafe, (e.pos[0] - p[0]) / d * s.strafe], held);
      } else {
        // Walk closer with the flow field (aiming stays on the target while it fires).
        const key = s.field.keyAt(e.pos[0], e.pos[1], e.pos[2]);
        if (key !== s.fieldFor) { s.field.update(e.pos[0], e.pos[2], e.pos[1] + 0.9); s.fieldFor = key; }
        const n = s.field.next(p[0], g.player.feetY, p[2]);
        const dir = n?.dir ?? [(e.pos[0] - p[0]) / (d || 1), (e.pos[2] - p[2]) / (d || 1)];
        if (!firing) {
          g.player.state.yaw = Math.atan2(dir[0], dir[1]);
          g.player.state.pitch = 0;
        }
        move(dir, held, true);
        // Stuck (as the fight bot): jump; still stuck after 3 s, move it on a cell.
        if (s.lastP && Math.hypot(p[0] - s.lastP[0], p[2] - s.lastP[2]) < 0.02) s.stuck += H; else s.stuck = 0;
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
      s.lastP = [...p];
    }
    g.__held = held;
    const before = g.run.health;
    const blastsBefore = g.rockets.live.length + g.mortars.live.length + g.gumdrops.live.length;
    g.update(H);
    const blastsAfter = g.rockets.live.length + g.mortars.live.length + g.gumdrops.live.length;
    if (g.run.health < before) {
      const lost = before - g.run.health;
      // About: health lost in a step where one of your own blasts went off counts as your own.
      if (blastsAfter < blastsBefore) s.selfLost += lost; else s.lost += lost;
    }
    // Damage dealt: health that every target lost this step.
    for (const x of targets().concat([...s.last.keys()].filter((x) => !all.includes(x)))) {
      const was = s.last.get(x) ?? x.health;
      const now = Math.max(0, x.dead ? 0 : x.health);
      if (now < was) { if (x === g.boss.boss) s.bossDmg += was - now; s.dmg += was - now; }
      s.last.set(x, now);
    }
    for (const x of g.enemies.list) if (!s.last.has(x)) s.last.set(x, x.health);
    if (g.run.screen === 'dead') { s.deaths++; s.done = true; return; }
    if (g.run.screen === 'gift') g.run.screen = null;
    // Cleared?
    const left = targets().length;
    if (!left) {
      if (s.setup.waves && s.wave < s.setup.waves.length - 1) {
        s.wave++;
        spawnAll(s.setup.waves[s.wave], true);
      } else if (!s.setup.boss || !g.boss.alive()) {
        s.done = true;
        s.cleared = true;
      }
    }
    if (s.time >= s.cap) s.done = true;
  }

  return {
    reset,
    play(steps) {
      for (let i = 0; i < steps && !s.done; i++) step();
      const time = Math.min(s.time, s.cap);
      return {
        done: s.done, cleared: s.cleared, time: +time.toFixed(2), dps: +(s.dmg / Math.max(time, 1e-6)).toFixed(2), damage: Math.round(s.dmg),
        bossDps: +(s.bossDmg / Math.max(time, 1e-6)).toFixed(2), lost: Math.round(s.lost), selfLost: Math.round(s.selfLost), deaths: s.deaths,
        ammoUsed: Math.max(0, s.startAmmo - ammoLeft()), ammoLeft: ammoLeft(), switches: s.switches, assists: s.assists, wave: s.wave + 1,
      };
    },
  };
})();
`;

/** Open a setup's map (or level) for one gun, at no upgrades or full upgrades. Call once per gun and setup. */
export async function openSetup(p, setupId, gun, upgraded) {
  const setup = SETUPS[setupId];
  const guns = ['pistol', gun].filter((v, i, a) => a.indexOf(v) === i);
  const gunUpgrades = upgraded ? Object.fromEntries(guns.map((id) => [id, UP])) : {};
  await p.evaluate(
    ([shop, custom]) => {
      localStorage.clear();
      localStorage.setItem('doughm.shop.v1', JSON.stringify(shop));
      if (custom) localStorage.setItem('doughm.customLevels.v1', JSON.stringify([{ id: 'bench', text: custom, updated: Date.now() }]));
    },
    [{ guns, loadout: gun === 'pistol' ? null : gun, gunUpgrades, health: 0, speed: 0, dash: 0, armor: 0, bombs: 0 }, setup.map ?? null],
  );
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.waitForTimeout(300);
  if (setup.map) {
    await p.click('#settingsBtn');
    await p.click('#builderBtn');
    await p.waitForTimeout(300);
    await p.click('#bMyList .b-row button:has-text("Play")');
  } else {
    await p.click('#playBtn');
  }
  await p.waitForTimeout(400);
  // Owning a gun brings up the gun pick first.
  if (gun !== 'pistol' && (await p.locator(`#loadoutList button[data-gun="${gun}"]`).isVisible())) await p.click(`#loadoutList button[data-gun="${gun}"]`);
  await p.waitForTimeout(400);
  const ok = await p.evaluate(([custom, gn]) => (custom ? Boolean(window.game.lvl.custom) : true) && window.game.guns.carried.at(-1).id === gn, [Boolean(setup.map), gun]);
  if (!ok) throw new Error(`setup ${setupId} didn't open with the ${gun}`);
  await p.evaluate(() => {
    const g = window.game;
    g.engine.stopRenderLoop(); // no drawing: the bench steps the game as fast as it can
    g.__held = new Set();
    g.__press = new Set();
    g.input._setEnabled?.(true);
    Object.defineProperty(g.input, 'enabled', { get: () => true, configurable: true });
    g.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    g.input.isDown = (a) => g.__held.has(a);
    g.input.pressed = (a) => (g.__press.has(a) ? (g.__press.delete(a), true) : false);
    g.run.screen = null;
  });
  await p.evaluate(BRAIN);
}

/** One seeded run in an opened setup. Returns its result row. */
export async function runOnce(p, setupId, gun, seed, cap) {
  const setup = SETUPS[setupId];
  await p.evaluate(([st, gn, sd, cp]) => window.__bench.reset(st, gn, sd, cp), [setup, gun, seed, cap ?? setup.cap]);
  let r;
  do r = await p.evaluate(() => window.__bench.play(3600));
  while (!r.done);
  return r;
}
