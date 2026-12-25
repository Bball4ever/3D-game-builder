import { CONFIG } from '../config.js';
import { createPlayer } from '../player/playerController.js';
import { raycast, raycastBox, raycastHit } from '../physics/collision.js';
import { LEVELS, SANDBOX_LEVEL, WORLDS, worldOf } from '../levels/index.js';
import { buildLevel, cellCenter } from '../levels/buildLevel.js';
import { ENEMY_TYPES, KEY_COLORS } from '../levels/parseLevel.js';
import { createFlowField, createFlowFields } from './pathfinding.js';
import { createDoors } from './doors.js';
import { createGuns } from './guns.js';
import { createRockets } from './rockets.js';
import { createBombs } from './bombs.js';
import { createLooks, randomSprinkle, GUM_COLORS } from './effectLooks.js';
import { createShots } from './shots.js';
import { createSplats } from './splats.js';
import { createParticles } from './particles.js';
import { createEnemies } from './enemies.js';
import { createCrumbs } from './projectiles.js';
import { createPuddles } from './puddles.js';
import { zapJumps, createZapLines } from './zaps.js';
import { createBurns } from './burns.js';
import { createCroissants } from './croissants.js';
import { createGumdrops } from './gumdrops.js';
import { createMortars } from './mortars.js';
import { createPickups } from './pickups.js';
import { createHazards } from './hazards.js';
import { createBoss } from './boss.js';
import { createShadows } from './shadows.js';
import * as edits from './edits.js';
import { getCustomGun } from './customGuns.js';
import { getCustomEnemy } from './customEnemies.js';
import { createSecrets } from './secrets.js';
import { addCoins, getCoins, resetCoins } from './wallet.js';
import { loadProgress, newProgress, saveProgress } from './progress.js';
import { claimSecret, enterWorld, freeUpgrade, freeUpgradeItems, getBombs, getLoadout, playerStats, resetShop, secretClaimed, setBombs, smackStats } from './shop.js';
import { getBinding, getScopeMode, getShowStats } from '../input/settings.js';
import { bindingLabel } from '../input/actions.js';
import { createStatsOverlay } from '../ui/stats.js';
import { enemyInfo } from './enemyInfo.js';
import { kitchenTest } from '../levels/textures.js';
import { createSound } from '../audio/sound.js';

/**
 * The game: loads levels and runs the fixed-step simulation in this order:
 * movement → guns → baguettes → shots → enemies → crumbs → pickups → level triggers.
 * The simulation only runs while playing (mouse locked, no screen open),
 * so pausing freezes everything.
 *
 * Level rules: grab the recipe (wakes every enemy, opens the exit, saves a
 * checkpoint), then leave through the exit. Dying respawns you at the last
 * checkpoint: enemies killed before reaching it stay dead, enemies killed since
 * come back, and everyone goes back to their spots. Anything left on the
 * ground is lost except unpicked map donuts; map ammo comes back every life.
 * Each life starts with full health, full ammo and your armor.
 */
export function createGame({ scene, input, hud, menu }) {
  const dt = 1 / CONFIG.tickRate;
  const player = createPlayer(scene, input);
  scene.activeCamera = player.camera;
  const guns = createGuns(scene, player.camera);
  const sound = createSound(); // Step 30: every sound effect, made in code
  const SND = CONFIG.sound;
  const lastHurtSound = { t: -Infinity }; // (getting hurt plays at most once per hurtGap)
  const crumbs = createCrumbs(scene);
  const puddles = createPuddles(scene);
  let icingTime = 0; // seconds left of a Cinnamon Swirl's sticky slow
  const pickups = createPickups(scene);
  const rockets = createRockets(scene, {
    onExplode: (point, stats) => {
      secrets.shotAt(point); // a rocket counts as a shot
      explode(point, stats);
    },
  });
  const SE = CONFIG.secrets;
  const secrets = createSecrets({
    // The first shot on a secret wall: its crack shows, with a little puff of flour.
    onCrack: (n, point) => particles.burst('bit_flour', point, 6, { speed: 2, up: 1.5, gravity: 2, size: 0.8 }),
    onOpen(n) {
      lvl.secretsOpen.add(n);
      lvl.built.openSecretForNav(n);
      lvl.flow.reset();
      const s = lvl.built.secrets.find((x) => x.n === n);
      for (const c of s?.cells ?? []) particles.burst('bit_flour', [c.pos[0], c.pos[1] + 1, c.pos[2]], 14, { speed: 4, up: 3, gravity: 2, size: 1.2 });
      hud.showBanner('Secret found!');
      // Its stash appears now (and every life after this, from placeThings).
      for (const t of level().things) {
        if (t.type !== 'stash' || t.secret !== n) continue;
        const [x, , z] = cellCenter(t.col, t.row);
        placeStash(t, [x, lvl.built.cellHeight(t.col, t.row, t.layer) + 0.4, z]);
      }
    },
  });
  const BOMB = CONFIG.bomb;
  const bombs = createBombs(scene, {
    onFuseTick: (pos) => sound.playAt('bombFuse', pos, { volume: 0.6 }),
    onPop: (point) => bombPop(point),
    // A thrown bomb drops when it reaches an enemy or the boss.
    touches: (pos) =>
      enemies.list.some((e) => distToBox(pos, e.pos, e.half) < 0.1) || (boss.alive() && distToBox(pos, boss.boss.pos, boss.boss.half) < 0.1),
  });
  // Throwing: hold the key to wind up (`hold` seconds), let go to throw.
  const throwState = { hold: null, wait: 0, wasDown: false, emptyFlash: 0 };

  const run = {
    health: CONFIG.player.maxHealth,
    maxHealth: CONFIG.player.maxHealth,
    armor: 0,
    maxArmor: 0,
    screen: null, // null while playing; 'dead' | 'complete' | 'win' when a screen is up
  };

  // Per-level state
  const lvl = {
    index: 0,
    custom: null, // { level, source: 'mine' | 'zane' | 'sandbox', id } while playing a custom level
    sandbox: null, // { cantDie } while in the Sandbox (its test kitchen runs as a custom level)
    built: null,
    flow: null,
    hasRecipe: false,
    checkpoint: null, // { pos, yaw }
    usedCheckpoints: new Set(),
    deadIds: new Set(), // enemies killed in this level (by map id)
    savedDeadIds: new Set(), // ...as they were at the last checkpoint: these stay dead
    takenIds: new Set(), // map donuts picked up
    bombRegrow: new Map(), // map Cherry Bombs picked up: id -> seconds until it grows back
    ammoRegrow: new Map(), // map ammo picked up: id -> seconds until it grows back (all of it is back every life too)
    loadout: ['pistol'], // the guns you carry in this level, picked at its start (kept through deaths)
    secretsOpen: new Set(), // secret numbers opened in this level (they stay open after a death)
    keys: new Set(), // key colors you hold in this level (cookie cutters: 'red', 'blue', 'yellow')
    savedKeys: new Set(), // ...as they were at the last checkpoint: these stay yours
    customBombs: 0, // bombs you carry in a custom level (they don't touch your saved count)
    coins: 0, // coins picked up in this level
    nearExit: false,
    time: 0, // seconds played on this level (only while playing, across deaths), for the par time
  };

  // The rolling pin smack: `wait` until you can smack again, `hitIn` until a swing lands.
  const SMK = CONFIG.smack;
  const smack = { wait: 0, hitIn: 0, warned: false };

  const enemies = createEnemies(scene, {
    onMeleeHit: (damage, from) => damagePlayer(damage, from),
    onSlam: (damage, from, [vx, vy, vz]) => {
      damagePlayer(damage, from);
      if (!run.screen) player.knock(vx, vy, vz); // a Stale Loaf slam throws you back
    },
    onSpit: (origin, dir) => {
      crumbs.spawn(origin, dir);
      sound.playAt('spit', origin);
    },
    onPop: (point) => {
      const Y = CONFIG.yeastBomb;
      explode(point, { damage: Y.popDamage, splashRadius: Y.popRadius, splashMin: Y.popMin, selfDamageScale: 1, quiet: true, hazard: true }); // not your hit: shown like a hazard's
    },
    onSummon: (pos) => {
      // A Sourdough Starter's dough: awake, and it drops nothing (no farming).
      const e = enemies.spawn('moldyDough', pos, { awake: true });
      e.noDrops = true;
      particles.burst('bit_flour', [pos[0], pos[1] + 0.6, pos[2]], 6, { speed: 2, up: 2, gravity: 2, size: 0.5 });
      return e;
    },
    onWarn: (kind, pos) => sound.playAt(`warn_${kind}`, pos), // Step 30: every attack warning, panned toward the enemy
    onKernels: (center, cfg) => {
      sound.playAt('kernels', center);
      // A ring of hot kernels flying out flat, just off the floor: jump them or get behind cover.
      const y = center[1] - cfg.size[1] / 2 + 0.35;
      for (let i = 0; i < cfg.kernels; i++) {
        const a = (i / cfg.kernels) * Math.PI * 2;
        crumbs.spawn([center[0], y, center[2]], [Math.sin(a), 0, Math.cos(a)], { damage: cfg.kernelDamage, speed: cfg.kernelSpeed, lifetime: cfg.kernelLife, kernel: true });
      }
      particles.burst('bit_flour', center, 8, { speed: 4, up: 3, gravity: 3, size: 0.6 });
    },
    onIcing: (damage, from) => {
      damagePlayer(damage, from);
      icingTime = CONFIG.cinnamonSwirl.slowTime; // a new hit starts it again; it never adds up
    },
    onPuddle: (point) => {
      puddles.spawn(point);
      particles.burst('bit_flour', [point[0], point[1] + 0.3, point[2]], 6, { speed: 3, up: 2, gravity: 3, size: 0.6 });
    },
    onSplit: (cookie) => {
      // Its shards: awake, and they drop nothing on their own. The last one
      // to die counts as the cookie's kill (its coins and its map id).
      const n = cookie.cfg.shards;
      const feetY = cookie.pos[1] - cookie.half[1];
      const shared = { cookie, left: n };
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const s = enemies.spawn('cookieShard', [cookie.pos[0] + Math.sin(a) * 0.5, feetY, cookie.pos[2] + Math.cos(a) * 0.5], { awake: true });
        s.split = shared;
        s.noDrops = true;
      }
      particles.burst('bit_crumb', cookie.pos, 10, { speed: 4, up: 3 });
    },
    onKilled: (e, { drops = true } = {}) => {
      sound.playAt('enemyDeath', e.pos, { rate: 0.9 + Math.random() * 0.2 });
      if (e.split) {
        // A cookie shard: the last one pays out for the whole cookie.
        if (--e.split.left > 0) return;
        const c = e.split.cookie;
        if (c.id) lvl.deadIds.add(c.id);
        if (c.noDrops) return; // (a custom cookie's shards pay nothing either)
        const [min, max] = c.cfg.coins;
        const n = !paysCoins() ? 0 : min + Math.floor(Math.random() * (max - min + 1));
        for (let i = 0; i < n; i++) pickups.spawn('coin', e.pos);
        return;
      }
      if (e.id) lvl.deadIds.add(e.id);
      if (!drops || e.noDrops) return; // a Yeast Bomb that popped on its own, or dough the boss called in
      const [min, max] = e.cfg.coins;
      // Custom levels give coins only if their kind pays (customCoins).
      const n = !paysCoins() ? 0 : min + Math.floor(Math.random() * (max - min + 1));
      for (let i = 0; i < n; i++) pickups.spawn('coin', e.pos);
      if (e.cfg.donutChance && Math.random() < e.cfg.donutChance) pickups.spawn('donut', e.pos);
    },
  });

  const level = () => lvl.custom?.level ?? LEVELS[lvl.index];
  /** Does this level give coins? Main levels do; custom levels only if their kind pays (Zane's Levels). */
  // Zane's Levels pay only with no edits on and no custom gun carried (checked at the level start and again at every payout).
  const isCustomGun = (id) => !CONFIG.guns[id]?.name;
  const paysCoins = () => !lvl.custom || (CONFIG.customCoins[lvl.custom.source] === true && !lvl.workshop && !edits.editsOn() && !lvl.loadout.some(isCustomGun) && !Object.keys(level().customEnemies ?? {}).length);

  // Custom guns (Step 23 part 2): 'ws:<id>' is one of your Gun Workshop's guns
  // (the Sandbox only), 'lv:<n>' is the level's own n-th 'gun:' line (custom
  // levels only). The main game never carries either.
  guns.setCustomGuns((id) => {
    if (id.startsWith('ws:') && lvl.sandbox) return getCustomGun(id.slice(3));
    if (id.startsWith('lv:') && lvl.custom && !lvl.sandbox) return lvl.custom.level.customGuns?.[Number(id.slice(3))] ?? null;
    return null;
  });
  let levelPick = null; // { level, ids }: the guns picked for a custom level that has custom guns (never saved as your pick)
  function setLevelPick(ids, level) {
    levelPick = ids ? { level, ids: [...ids] } : null;
  }
  let progress = loadProgress(WORLDS);
  /** The LEVELS index of the level you're on in world w. */
  const placeIn = (w) => WORLDS[w].levels[progress.at[w]];
  /** "World 2 · Level 1" for the level you're playing. */
  const where = () => {
    const { world, place } = worldOf(lvl.index);
    return `World ${world + 1} · Level ${place + 1}`;
  };

  const doors = createDoors();
  const hazards = createHazards({
    hurtPlayer: (amount, from) => damagePlayer(amount, from),
    onSound: (name, pos) => hazardSound(name, pos),
    hurtEnemy: (e, amount) => damageEnemy(e, amount, 'hazard'),
    blast: (point, stats) => explode(point, { ...stats, hazard: true }), // a pressure cooker going off
    burst: (point) => {
      particles.burst('bit_flour', point, FX.blastFlour, { speed: 6, up: 5, gravity: 2, size: 1.4 });
      particles.burst('bit_crumb', point, FX.blastCrumbs, { speed: 8, up: 6 });
    },
    shatter: (point) => particles.burst('bit_ice', point, 14, { speed: 5, up: 4 }),
  });
  const boss = createBoss(scene, {
    hurtPlayer: (amount, from) => damagePlayer(amount, from),
    knockPlayer: (vx, vy, vz) => {
      if (!run.screen) player.knock(vx, vy, vz);
    },
    summon: (pos, type = 'moldyDough') => {
      const e = enemies.spawn(type, pos, { awake: true });
      e.noDrops = true; // no coin farming off the boss's helpers
      return e;
    },
    shatter: (point) => particles.burst('bit_ice', point, 12, { speed: 5, up: 4 }),
    onWarn: (kind, pos) => sound.playAt(`warn_${kind}`, pos), // Step 30: the boss's attack warnings
    onStart: (name) => {
      sound.play('bossStart');
      hud.showBanner(`${name}!`);
      gumdrops.clear(); // no traps laid before the fight
    },
    onDefeated: (pos, cfg) => {
      sound.playAt('bossDown', pos);
      if (paysCoins()) for (let i = 0; i < cfg.coins; i++) pickups.spawn('coin', pos);
      particles.burst('bit_flour', pos, FX.blastFlour, { speed: 8, up: 7, gravity: 2, size: 1.8 });
      particles.burst('bit_crumb', pos, FX.blastCrumbs, { speed: 10, up: 8 });
      lvl.built.recipe.setLocked(false);
      hud.showBanner(`${cfg.name} is beaten! Grab the recipe!`);
    },
  });

  /** Shots and baguettes hit enemies, pressure cookers and the boss, whichever is nearest. */
  function hitTarget(origin, dir) {
    let best = enemies.raycastEnemies(origin, dir);
    for (const t of [hazards.raycastCookers(origin, dir), boss.raycastBoss(origin, dir)]) {
      if ((t?.t ?? Infinity) < (best?.t ?? Infinity)) best = t;
    }
    return best;
  }

  // --- Shot effects: flying shots, splats and bursts -------------------------
  const FX = CONFIG.effects;
  const looks = createLooks(scene);
  for (const [name, pool] of Object.entries(looks)) pool.warm(name === 'shot_whisk' || name === 'shot_frosting' ? 24 : 12);
  const particles = createParticles(looks);
  const splats = createSplats(looks, enemies);
  const stepHits = { hit: false, killed: false, center: false }; // shots landing this step, for one hit marker
  const FR = CONFIG.frost;
  /** A Cookie Cutter disc breaking into crumbs. */
  const cookieBreak = (point) => particles.burst('bit_cookie', point, 6, { speed: 4, up: 3 });
  /**
   * A shot reached a target (an enemy, the boss or a pressure cooker). Returns
   * { blocked, killed, hurt }: whether a Waffle Guard's shield took it, whether
   * it killed, and whether it did any damage.
   */
  function hitWithShot(shot, enemy, point) {
    const { stats } = shot;
    if (stats.id === 'cutter') cookieBreak(point);
    if (enemy.isCooker) {
      hazards.damageCooker(enemy, stats.damage * falloff(stats, shot.traveled));
      guns.showImpact(point);
      return { blocked: false, killed: false, hurt: true };
    }
    const aim = centerFactor(point, shot.dir, enemy.pos, enemy.half);
    if (enemy.isBoss) {
      // Before the fight it takes no damage, but shooting it starts the fight.
      const hurt = hurtBoss(stats.damage * falloff(stats, shot.traveled) * aim.k, { point, center: aim.center }) > 0;
      if (hurt) {
        stepHits.hit = true;
        stepHits.center ||= aim.center;
        stepHits.killed ||= !boss.alive();
      }
      if (stats.slows) boss.frost(FR.time);
      guns.showImpact(point);
      return { blocked: false, killed: !boss.alive(), hurt };
    }
    // A Waffle Guard's shield takes most of a shot from the front.
    const blocked = enemies.shieldBlocks(enemy, shot.dir);
    if (blocked) particles.burst('bit_crumb', point, 4, { speed: 3, up: 2 });
    const share = blocked ? enemy.cfg.shieldShare : 1;
    const killed = damageEnemy(enemy, stats.damage * falloff(stats, shot.traveled) * aim.k * share, stats.id, { point, center: aim.center && !blocked, blocked });
    stepHits.hit = true;
    stepHits.center ||= aim.center;
    stepHits.killed ||= killed;
    guns.showImpact(point);
    if (stats.id === 'whisk' && !killed) splats.onEnemy('splat_dollop', enemy, point);
    if (stats.slows && !killed) {
      enemy.frostTime = FR.time;
      // Frosting builds up on it while it's slowed (one dollop every half second at most).
      if (lvl.time - (enemy.frostMarkAt ?? -1) >= 0.5) {
        enemy.frostMarkAt = lvl.time;
        splats.onEnemy('splat_frostDollop', enemy, point, FR.time);
      }
    }
    return { blocked, killed, hurt: true };
  }

  const shots = createShots(looks, {
    onHitEnemy(shot, enemy, point) {
      const { stats } = shot;
      const res = hitWithShot(shot, enemy, point);
      if (stats.id === 'zapper') {
        particles.burst('bit_spark', point, 5, { speed: 4, up: 2, gravity: 4, size: 0.8 });
        zapOn(enemy, point, stats);
      } else if (stats.id === 'chili') {
        particles.burst('bit_flame', point, 4, { speed: 2, up: 2.5, gravity: 2, size: 0.8 });
        // A pepper the shield blocks doesn't light it; cookers only take the hit.
        if (res.hurt && !res.killed && !res.blocked && !enemy.isCooker) burns.ignite(enemy, burnRate(stats), !!enemy.isBoss);
      }
    },
    onHitSurface(shot, point, normal) {
      secrets.shotAt(point, normal);
      const id = shot.stats.id;
      if (id === 'pistol') splats.onSurface('splat_dough', point, normal);
      else if (id === 'whisk') splats.onSurface('splat_cream', point, normal);
      else if (id === 'shotgun') splats.onSurface(shot.look.replace('shot_', 'splat_'), point, normal);
      else if (id === 'sniper') splats.onSurface('splat_icing', point, normal);
      else if (id === 'frosting') splats.onSurface('splat_frosting', point, normal);
      else if (id === 'zapper') {
        splats.onSurface('splat_scorch', point, normal);
        particles.burst('bit_spark', point, 4, { speed: 4, up: 2, gravity: 4, size: 0.8 });
      } else if (id === 'chili') splats.onSurface('splat_chili', point, normal);
      else if (id === 'cutter') {
        // Out of bounces: it breaks against the surface.
        cookieBreak(point);
        splats.onSurface('splat_cookie', point, normal);
      }
    },
    onBounce(shot, point) {
      particles.burst('bit_flour', point, 3, { speed: 2, up: 1.5, gravity: 2, size: 0.35 });
    },
    onExpire(shot) {
      if (shot.stats.id === 'cutter') cookieBreak(shot.pos);
    },
  });

  // --- Toaster Zapper: the zap jumps on from its first hit ----------------------
  const zapLines = createZapLines(looks);
  /** Living targets a zap can jump to: enemies and the boss (never cookers). */
  function zapTargets() {
    const out = [];
    for (const e of enemies.list) if (!e.dead) out.push({ ref: e, pos: e.pos });
    if (boss.alive()) out.push({ ref: boss.boss, pos: boss.boss.pos });
    return out;
  }
  function zapOn(first, point, stats) {
    const start = first.isCooker ? point : first.pos;
    const hops = zapJumps(start, zapTargets(), new Set([first]), stats, clearLine);
    let from = point;
    let amount = stats.damage;
    for (const t of hops) {
      amount *= stats.jumpShare;
      zapLines.line(from, t.pos);
      const d = t.pos.map((v, i) => v - from[i]);
      const len = Math.hypot(...d) || 1;
      directHit(t.ref, amount, 'zapper', t.pos, d.map((v) => v / len));
      particles.burst('bit_spark', t.pos, 4, { speed: 4, up: 2, gravity: 4, size: 0.8 });
      from = t.pos;
    }
  }

  /**
   * Damage with no center bonus (zap jumps, croissants): a Waffle Guard's shield
   * still takes its share from the front. `dir` is the way it's travelling.
   */
  function directHit(ref, amount, gunId, point, dir) {
    if (ref.isCooker) {
      hazards.damageCooker(ref, amount);
      return;
    }
    if (ref.isBoss) {
      if (hurtBoss(amount, { point }) > 0) {
        stepHits.hit = true;
        stepHits.killed ||= !boss.alive();
      }
      return;
    }
    const blocked = enemies.shieldBlocks(ref, dir);
    if (blocked) particles.burst('bit_crumb', point, 4, { speed: 3, up: 2 });
    const killed = damageEnemy(ref, amount * (blocked ? ref.cfg.shieldShare : 1), gunId, { point, blocked });
    stepHits.hit = true;
    stepHits.killed ||= killed;
  }

  // --- Chili Pepper Popper: burns --------------------------------------------
  /** A pepper's burn per second, scaled by the Chili's damage upgrade like its hit. */
  const burnRate = (stats) => stats.burnDps * (stats.damage / CONFIG.guns.chili.damage);
  const burns = createBurns({
    damage(ref, amount) {
      if (ref.isBoss) hurtBoss(amount, { point: ref.pos });
      else damageEnemy(ref, amount, 'chili', { point: ref.pos });
    },
    neighbor(ref, range) {
      let best = null;
      let bestD = range;
      for (const e of enemies.list) {
        if (e === ref || e.dead || burns.isBurning(e)) continue;
        const d = distToBox(ref.pos, e.pos, e.half);
        if (d <= bestD) {
          best = e;
          bestD = d;
        }
      }
      return best;
    },
    puff(ref) {
      particles.burst('bit_flame', [ref.pos[0], ref.pos[1] + ref.half[1] * 0.5, ref.pos[2]], 3, { speed: 1, up: 2.5, gravity: 1, size: 1.4 });
    },
    gone: (ref) => (ref.isBoss ? ref !== boss.boss || !boss.alive() : !!ref.dead),
  });

  // --- Croissant Boomerang: out and back ---------------------------------------
  const croissants = createCroissants(looks, {
    segmentHits(a, b, r) {
      const d = b.map((v, i) => v - a[i]);
      const len = Math.hypot(...d);
      if (len < 1e-6) return [];
      const dir = d.map((v) => v / len);
      const out = [];
      const test = (ref, min, max) => {
        const t = raycastBox(a, dir, { min: min.map((v) => v - r), max: max.map((v) => v + r) });
        if (t <= len) out.push({ ref, t, point: a.map((v, i) => v + dir[i] * t) });
      };
      for (const e of enemies.list) {
        if (e.dead) continue;
        test(e, e.pos.map((v, i) => v - e.half[i]), e.pos.map((v, i) => v + e.half[i]));
      }
      if (boss.alive()) {
        const bb = boss.boss;
        test(bb, bb.pos.map((v, i) => v - bb.half[i]), bb.pos.map((v, i) => v + bb.half[i]));
      }
      for (const c of lvl.built?.cookers ?? []) if (c.alive) test(c, c.box.min, c.box.max);
      return out.sort((x, y) => x.t - y.t);
    },
    wallHit(a, dir, len) {
      const hit = raycastHit(a, dir, lvl.built.colliders);
      return hit && hit.t <= len ? hit : null;
    },
    home() {
      const o = player.aim().origin;
      return [o[0], o[1] - 0.4, o[2]];
    },
    onHit(c, ref, point) {
      if (ref.isCooker || ref.isBoss || !ref.dead) directHit(ref, c.stats.damage, 'croissant', point, c.dir);
      particles.burst('bit_flour', point, 3, { speed: 2, up: 1.5, gravity: 2, size: 0.35 });
    },
    onWall(c, point, normal) {
      secrets.shotAt(point, normal);
      splats.onSurface('splat_butter', point, normal);
      particles.burst('bit_butter', point, 4, { speed: 3, up: 2 });
    },
    onBack(c) {
      guns.caught(c.stats.key ?? 'croissant'); // (a custom croissant goes back to its own gun)
    },
  });

  // --- Gumdrop Mine Layer and Marshmallow Mortar: lobbed blasts --------------
  /** The first collider along a→a+dir*len: { t, normal, box } or null. */
  function colliderHit(a, dir, len) {
    let best = null;
    let bestT = len;
    for (const box of lvl.built.colliders) {
      const t = raycastBox(a, dir, box);
      if (t <= bestT) {
        best = box;
        bestT = t;
      }
    }
    if (!best) return null;
    return { t: bestT, normal: raycastHit(a, dir, [best])?.normal ?? [0, 1, 0], box: best };
  }
  /** The first enemy or boss along a→b (boxes grown by r): { ref, point } or null. */
  function bodyHit(a, b, r) {
    const d = b.map((v, i) => v - a[i]);
    const len = Math.hypot(...d);
    if (len < 1e-6) return null;
    const dir = d.map((v) => v / len);
    let best = null;
    const test = (ref) => {
      const t = raycastBox(a, dir, { min: ref.pos.map((v, i) => v - ref.half[i] - r), max: ref.pos.map((v, i) => v + ref.half[i] + r) });
      if (t > len || t >= (best?.t ?? Infinity)) return;
      // The point where it touches, moved onto the body itself (so its blast starts right on it).
      const point = a.map((v, i) => Math.max(ref.pos[i] - ref.half[i], Math.min(ref.pos[i] + ref.half[i], v + dir[i] * t)));
      best = { ref, t, point };
    };
    for (const e of enemies.list) if (!e.dead) test(e);
    if (boss.alive()) test(boss.boss);
    return best;
  }
  /** A lobbed gun's blast: the flash, secret walls, and the splash (boss only if it sees you). */
  function lobBlast(point, stats, splat) {
    rockets.flash(point, stats.splashRadius);
    secrets.shotAt(point);
    splats.onFloor(splat, [point[0], point[1] - 0.15, point[2]]);
    explode(point, { ...stats, splatId: stats.id, bossNeedsSight: true });
  }
  const gumdrops = createGumdrops(looks, {
    wallHit: colliderHit,
    bodyHit,
    alive: (ref) => (ref.isBoss ? ref === boss.boss && boss.alive() : !ref.dead),
    triggered(point, radius) {
      for (const e of enemies.list) if (!e.dead && distToBox(point, e.pos, e.half) <= radius && clearLine(point, e.pos)) return true;
      const b = boss.boss;
      return Boolean(b && boss.alive() && distToBox(point, b.pos, b.half) <= radius && clearLine(point, b.pos));
    },
    onPop(point, stats) {
      particles.burst('bit_sugar', point, 12, { speed: 5, up: 3 });
      particles.burst(() => `bit_${GUM_COLORS[Math.floor(Math.random() * 3)]}`, point, 8, { speed: 4, up: 3 });
      lobBlast(point, stats, 'splat_gum');
    },
  });
  const mortars = createMortars(looks, {
    wallHit: (a, dir, len) => colliderHit(a, dir, len),
    bodyHit,
    onBurst(point, stats) {
      particles.burst('bit_marsh', point, 10, { speed: 4, up: 4, gravity: 3, size: 1.2 });
      lobBlast(point, stats, 'splat_marsh');
    },
  });

  /**
   * Where a Mortar shell fired along `dir` lands: a spot on a floor. Looking
   * level it goes minRange, looking maxRangePitch up or more it goes maxRange;
   * looking down it lands where your aim meets the floor (never closer than
   * nearRange, never farther than minRange). Spots inside walls, or with no
   * floor under them, are pulled back toward you.
   */
  function mortarLanding(origin, dir, stats) {
    const up = Math.asin(Math.max(-1, Math.min(1, dir[1]))); // radians, positive looks up
    const flat = Math.hypot(dir[0], dir[2]);
    const fx = flat > 1e-6 ? dir[0] / flat : 0;
    const fz = flat > 1e-6 ? dir[2] / flat : 1;
    let dist;
    if (up >= 0) dist = stats.minRange + (stats.maxRange - stats.minRange) * Math.min(1, up / ((stats.maxRangePitch * Math.PI) / 180));
    else {
      const t = raycast(origin, dir, lvl.built.colliders);
      dist = Math.max(stats.nearRange, Math.min(stats.minRange, Number.isFinite(t) ? t * flat : stats.minRange));
    }
    const down = [0, -1, 0];
    for (let d = dist; d >= 0.5; d -= 0.5) {
      const top = [origin[0] + fx * d, origin[1] + 3, origin[2] + fz * d];
      if (lvl.built.colliders.some((b) => top[0] > b.min[0] && top[0] < b.max[0] && top[1] > b.min[1] && top[1] < b.max[1] && top[2] > b.min[2] && top[2] < b.max[2])) continue;
      const t = raycast(top, down, lvl.built.colliders);
      if (Number.isFinite(t) && t < 40) return [top[0], top[1] - t, top[2]];
    }
    return [origin[0], player.feetY, origin[2]];
  }

  // The aiming ring follows your aim while you hold the Mortar (updated 10 times a second).
  let mortarAimWait = 0;
  function updateMortarAim(dt) {
    const stats = guns.carried[guns.active.slot]?.stats;
    if (!lvl.built || run.screen || stats?.lobbed !== 'mortar') {
      mortars.aim(null);
      return;
    }
    mortarAimWait -= dt;
    if (mortarAimWait > 0 && mortars.aimRing) return;
    mortarAimWait = stats.ringEvery;
    const { origin, dir } = player.aim();
    mortars.aim(mortarLanding(origin, dir, stats), stats.splashRadius);
  }

  /** Damage an enemy with a gun; a kill leaves that gun's kill splat. Returns true on a kill. */
  function damageEnemy(e, amount, gunId, info = {}) {
    const before = e.health;
    const killed = enemies.damage(e, amount, { blocked: info.blocked });
    if (killed) killSplat(e, gunId);
    // Show stats: a damage number (orange for hazards) and a health bar from now on.
    // (Only what it really took: a Fortune Cookie stops at half health until it cracks.)
    const dealt = Math.max(0, Math.min(amount, before - Math.max(0, e.health)));
    if (getShowStats()) statsOverlay.hit(e, dealt, { ...info, killed, hazard: gunId === 'hazard' || info.hazard });
    return killed;
  }

  /** Damage the boss (returns what it took: 0 before the fight starts). */
  function hurtBoss(amount, info = {}) {
    const b = boss.boss;
    const before = b?.health ?? 0;
    const dealt = boss.damage(amount);
    if (dealt > 0 && getShowStats()) statsOverlay.hit(b, Math.min(dealt, Math.max(0, before)), { ...info, killed: !boss.alive() });
    return dealt;
  }

  // --- Show stats: health bars and damage numbers -----------------------------
  const statsOverlay = createStatsOverlay({
    scene,
    camera: player.camera,
    canvas: scene.getEngine().getRenderingCanvas(),
    layer: document.getElementById('statsLayer'),
    sees: (from, to) => {
      const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const len = Math.hypot(...d);
      return !lvl.built || raycast(from, d.map((v) => v / len), lvl.built.colliders) > len - 0.5;
    },
  });
  let statsWereOn = false;
  /** Each frame: bars over the enemies you've hit and the numbers rising off them. */
  function updateStats(frameSeconds) {
    const on = getShowStats();
    if (!on) {
      if (statsWereOn) statsOverlay.clear();
      statsWereOn = false;
      return;
    }
    statsWereOn = true;
    const targets = enemies.list.map((e) => {
      const info = (e.statsInfo ??= enemyInfo(e.type));
      return { ref: e, pos: e.pos, half: e.half, health: e.health, maxHealth: e.cfg.health, name: info.name, attack: info.attack, alive: !e.dead };
    });
    const b = boss.boss;
    if (b && boss.alive()) {
      const info = (b.statsInfo ??= enemyInfo(b.cfg === CONFIG.fruitcake ? 'fruitcake' : 'boss'));
      targets.push({ ref: b, pos: b.pos, half: b.half, health: b.health, maxHealth: b.cfg.health, name: info.name, attack: info.attack, alive: true, boss: true });
    }
    statsOverlay.update(playing() ? frameSeconds : 0, targets, player.aim().origin);
  }

  /** The mark a kill leaves, matching the gun that made it. */
  function killSplat(e, gunId) {
    const feet = [e.pos[0], e.pos[1] - e.half[1], e.pos[2]];
    if (gunId === 'pistol') {
      splats.onFloor('splat_bigDough', feet);
    } else if (gunId === 'whisk') {
      splats.onFloor('splat_bigCream', feet);
    } else if (gunId === 'shotgun') {
      // The enemy bursts into sprinkles that land all around it.
      particles.burst(() => `bit_${randomSprinkle()}`, e.pos, FX.shotgunBurstBits, { speed: 6, up: 4 });
      for (let i = 0; i < FX.shotgunFloorSprinkles; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.2 + Math.random() * 1.3;
        splats.onFloor(`splat_${randomSprinkle()}`, [feet[0] + Math.sin(a) * r, feet[1], feet[2] + Math.cos(a) * r]);
      }
    } else if (gunId === 'sniper') {
      splats.onFloor('splat_bigIcing', feet);
      particles.burst('bit_icing', e.pos, 10, { speed: 5, up: 4 });
    } else if (gunId === 'frosting') {
      splats.onFloor('splat_bigFrosting', feet);
      particles.burst('bit_frosting', e.pos, 8, { speed: 3, up: 3 });
    } else if (gunId === 'cutter') {
      particles.burst('bit_cookie', e.pos, 10, { speed: 5, up: 4 });
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.2 + Math.random() * 1;
        splats.onFloor('splat_cookie', [feet[0] + Math.sin(a) * r, feet[1], feet[2] + Math.cos(a) * r]);
      }
    } else if (gunId === 'zapper') {
      splats.onFloor('splat_bigScorch', feet);
      particles.burst('bit_spark', e.pos, 10, { speed: 6, up: 4, gravity: 4 });
      particles.burst('bit_crumb', e.pos, 6, { speed: 4, up: 3 });
    } else if (gunId === 'chili') {
      splats.onFloor('splat_bigChar', feet);
      particles.burst('bit_flame', e.pos, 8, { speed: 2, up: 4, gravity: 1 });
    } else if (gunId === 'croissant') {
      splats.onFloor('splat_bigButter', feet);
      particles.burst('bit_butter', e.pos, 10, { speed: 5, up: 4 });
    } else if (gunId === 'gumdrop') {
      splats.onFloor('splat_bigGum', feet);
      particles.burst('bit_sugar', e.pos, 10, { speed: 5, up: 4 });
      particles.burst(() => `bit_${GUM_COLORS[Math.floor(Math.random() * 3)]}`, e.pos, 6, { speed: 4, up: 4 });
    } else if (gunId === 'mortar') {
      splats.onFloor('splat_bigMarsh', feet);
      particles.burst('bit_marsh', e.pos, 8, { speed: 4, up: 4, gravity: 3 });
    } else if (gunId === 'smack') {
      splats.onFloor('splat_flour', feet);
      particles.burst('bit_flour', e.pos, 10, { speed: 4, up: 3, gravity: 2 });
    } else if (gunId === 'bomb') {
      splats.onFloor('splat_jam', feet, 1.6);
      particles.burst('bit_jam', e.pos, 8, { speed: 5, up: 4 });
    } else if (gunId === 'baguette') {
      splats.onFloor('splat_flour', feet);
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.3 + Math.random() * 0.8;
        splats.onFloor('splat_crumb', [feet[0] + Math.sin(a) * r, feet[1], feet[2] + Math.cos(a) * r]);
      }
    }
  }

  /** Step 30: hazard sounds; warnings only from hazards near you (burners and vents go off in waves). */
  function hazardSound(name, pos) {
    const p = player.state.position;
    if (name.startsWith('warn_') && Math.hypot(pos[0] - p[0], pos[2] - p[2]) > SND.hazardRange) return;
    sound.playAt(name, pos, name === 'sizzle' ? { volume: 0.35 } : {});
  }

  /** The getting-hurt thump, at most once per hurtGap (oven heat and the like hurt every few steps). */
  function hurtSound() {
    if (lvl.time - lastHurtSound.t < SND.hurtGap && lvl.time >= lastHurtSound.t) return;
    lastHurtSound.t = lvl.time;
    sound.play('hurt', { rate: 0.95 + Math.random() * 0.1 });
  }

  /** Hurt the player. Armor takes its share first, until it runs out. */
  function damagePlayer(amount, from = null) {
    if (run.screen) return;
    if (lvl.sandbox?.cantDie) {
      hud.hurt(from); // Can't die (Sandbox): you see the hit, your health stays full
      hurtSound();
      run.health = run.maxHealth;
      return;
    }
    const absorbed = Math.min(run.armor, amount * CONFIG.armor.absorb);
    run.armor -= absorbed;
    run.health = Math.max(0, run.health - (amount - absorbed));
    hud.hurt(from);
    hurtSound();
    if (run.health === 0) {
      run.screen = 'dead';
      guns.setVisible(false);
      menu.showDeath({ levelName: level().name, levelCoins: lvl.coins, totalCoins: getCoins(), custom: Boolean(lvl.custom), coins: paysCoins(), sandbox: !!lvl.sandbox });
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  function heal(amount) {
    run.health = Math.min(run.maxHealth, run.health + amount);
  }

  /** A Sprinkle Swarm around (x, z): its group size of sprinkles (a custom swarm's own size). */
  function spawnSwarm([x, y, z], { id = null, awake = false, custom = null, skip = () => false } = {}) {
    const n = custom?.values.groupSize ?? CONFIG.sprinkle.groupSize;
    let made = 0;
    for (let k = 0; k < n; k++) {
      const sid = id ? `${id}:${k + 1}` : null;
      if (sid && skip(sid)) continue;
      const a = (k / n) * Math.PI * 2;
      enemies.spawn('sprinkle', [x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6], { id: sid, awake, custom });
      made++;
    }
    return made;
  }

  /** Put enemies and map donuts in their starting spots (skipping killed/taken ones). */
  function placeThings() {
    enemies.clear();
    pickups.clear();
    for (const t of level().things) {
      const [x, , z] = cellCenter(t.col, t.row);
      const y = lvl.built.cellHeight(t.col, t.row, t.layer);
      // A custom enemy (custom levels only): its base, with the level's recipe for its symbol.
      const custom = t.custom ? level().customEnemies?.[t.custom] ?? null : null;
      if (t.type === 'sprinkleSwarm') {
        // One 'z' is a whole swarm, spread around the cell. Each sprinkle has
        // its own id, so the death rule brings back only the ones you killed.
        spawnSwarm([x, y, z], { id: t.id, awake: lvl.hasRecipe, custom, skip: (id) => lvl.deadIds.has(id) });
      } else if (ENEMY_TYPES.includes(t.type) && !lvl.deadIds.has(t.id)) {
        enemies.spawn(t.type, [x, y, z], { id: t.id, awake: lvl.hasRecipe, custom });
      } else if (t.type === 'donut' && !lvl.takenIds.has(t.id)) {
        pickups.spawn('donut', [x, y + 0.3, z], { pop: false, id: t.id });
      } else if (t.type === 'ammo') {
        pickups.spawn('ammo', [x, y + 0.3, z], { pop: false, id: t.id });
      } else if (t.type === 'bomb' && !lvl.bombRegrow.has(t.id)) {
        pickups.spawn('bomb', [x, y + 0.3, z], { pop: false, id: t.id });
      } else if (t.type === 'stash' && lvl.secretsOpen.has(t.secret)) {
        placeStash(t, [x, y + 0.4, z]); // (out of sight until its secret opens)
      } else if (t.type === 'key' && !lvl.keys.has(t.color)) {
        pickups.spawn(`key_${t.color}`, [x, y + 0.3, z], { pop: false, id: t.id });
      }
    }
  }

  /**
   * A Secret Stash: supplies that come back every life, plus (main levels only)
   * a coin pile and a gift you can take once ever. Their ids are the claim keys.
   */
  function placeStash(t, pos) {
    const S = SE.stash;
    const spread = SE.spread;
    for (let i = 0; i < S.bombs; i++) pickups.spawn('bomb', pos, { spread });
    for (let i = 0; i < S.ammo; i++) pickups.spawn('stashAmmo', pos, { spread }); // fills both guns
    for (let i = 0; i < S.donuts; i++) pickups.spawn('donut', pos, { spread }); // (no id: doesn't count as the level's donut)
    if (lvl.custom) return;
    for (const kind of ['coinPile', 'gift']) {
      const id = `${level().file}|${t.id}|${kind}`;
      if (!secretClaimed(id)) pickups.spawn(kind, pos, { id, spread: 0.2 });
    }
  }

  /** The free upgrade from a Secret Stash's gift: pick one now (the game pauses), or coins if you're maxed out. */
  function openGift() {
    const items = freeUpgradeItems();
    if (!items.length) {
      lvl.coins += SE.maxedCoins;
      addCoins(SE.maxedCoins);
      hud.showBanner(`Everything's maxed: +${SE.maxedCoins} coins`);
      return;
    }
    run.screen = 'gift';
    menu.showGift(items);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** You picked `item` from the gift: raise it and play on with the new numbers. */
  function claimGift(item) {
    if (run.screen !== 'gift' || !freeUpgrade(item)) return false;
    const stats = playerStats();
    player.setWalkSpeed(stats.walkSpeed);
    player.setDashCooldown(stats.dashCooldown);
    run.health += Math.max(0, stats.maxHealth - run.maxHealth);
    run.maxHealth = stats.maxHealth;
    run.maxArmor = stats.armor; // more armor from your next life on
    guns.refreshStats();
    run.screen = null;
    hud.showBanner('Free upgrade!');
    return true;
  }

  /** Remember the current checkpoint: enemies killed so far stay dead from now on. */
  function saveCheckpoint(pos, yaw) {
    lvl.checkpoint = { pos: [...pos], yaw };
    lvl.savedDeadIds = new Set(lvl.deadIds);
    lvl.savedKeys = new Set(lvl.keys);
  }

  /**
   * Start (or restart) at the last checkpoint with full health, full ammo and
   * your armor. Enemies killed since that checkpoint come back, and keys
   * picked up since then go back to their spots (their doors lock again).
   */
  function respawn() {
    lvl.deadIds = new Set(lvl.savedDeadIds);
    lvl.keys = new Set(lvl.savedKeys);
    crumbs.clear();
    puddles.clear();
    icingTime = 0;
    rockets.clear();
    bombs.clear();
    throwState.hold = null;
    throwState.wait = 0;
    shots.clear();
    croissants.clear(); // re-equipping gives you all your croissants back
    gumdrops.clear();
    mortars.clear();
    zapLines.clear();
    burns.clear();
    splats.clear();
    particles.clear();
    guns.equip(lvl.loadout, { upgrades: !lvl.sandbox }); // Sandbox guns have no upgrades
    lvl.ammoRegrow.clear(); // every map ammo is back (placeThings), so no timer may add a second one
    smack.wait = smack.hitIn = 0;
    unscope();
    guns.setVisible(true);
    placeThings();
    hazards.reset();
    doors.reset();
    boss.reset(); // a boss you haven't beaten is back to full health
    const stats = playerStats();
    player.setWalkSpeed(stats.walkSpeed);
    player.setDashCooldown(stats.dashCooldown);
    player.reset(lvl.checkpoint.pos, lvl.checkpoint.yaw);
    lvl.flow.reset();
    lvl.nearExit = false;
    run.maxHealth = run.health = stats.maxHealth;
    run.maxArmor = run.armor = stats.armor;
    run.screen = null;
  }

  /**
   * Carry the guns you just picked (Play on the Main Menu): only before the
   * level's clock has started, so a pick can never refill ammo mid-level.
   */
  function equipLoadout() {
    if (!lvl.built || lvl.time > 0 || run.screen) return false;
    lvl.loadout = getLoadout();
    guns.equip(lvl.loadout);
    unscope();
    return true;
  }

  /** Load level `index` fresh: no recipe, no checkpoints, everyone alive. */
  function startLevel(index) {
    lvl.custom = null;
    lvl.workshop = false;
    edits.applyFor('main'); // the main game always uses normal numbers
    lvl.sandbox = null; // leaving the Sandbox resets Can't die and its gun pick
    lvl.index = index;
    const { world, place } = worldOf(index);
    progress.last = world;
    progress.at[world] = place;
    saveProgress(progress);
    enterWorld(world, place === 0); // a new world starts you with at least one Cherry Bomb
    setupLevel();
    hud.showBanner(`${where()}: ${level().name}`);
    menu.setLevelInfo({ world: world + 1, number: place + 1, name: level().name });
  }

  /** Play world w (from 0) from the level you're on there. Locked worlds can't be played. */
  function startWorld(w) {
    if (w < 0 || w >= progress.unlocked) return false;
    startLevel(placeIn(w));
    return true;
  }

  /** For the world select screen: one entry per world. */
  function worldsInfo() {
    return WORLDS.map((w, i) => ({
      number: w.number,
      name: w.name,
      levels: w.levels.length,
      at: progress.at[i],
      unlocked: i < progress.unlocked,
      cleared: progress.cleared[i],
    }));
  }

  /**
   * Play a custom level (parsed and checked). It never changes your level
   * progress; only Zane's Levels give coins (see paysCoins). `info` is { source: 'mine' | 'zane', id }.
   */
  function startCustom(customLevel, info = {}) {
    lvl.custom = { level: customLevel, ...info };
    // The Sandbox and custom levels use the active edit set (if any).
    const set = edits.applyFor('custom');
    lvl.workshop = edits.editsOn();
    lvl.customBombs = BOMB.startCount;
    setupLevel();
    hud.showBanner(lvl.workshop && CONFIG.customCoins[info.source] ? `Workshop on (${set.name}): no coins` : `Custom level: ${customLevel.name}`);
    menu.setLevelInfo({ custom: true, name: customLevel.name, edits: lvl.workshop ? set.name : null });
  }

  // --- Sandbox: the test kitchen ------------------------------------------------
  // It runs as a custom level with source 'sandbox' (customCoins.sandbox is false),
  // so it never gives coins, progress, gifts or Secret Stash coins.
  function startSandbox() {
    lvl.sandbox = { cantDie: false, guns: null };
    startCustom(SANDBOX_LEVEL, { source: 'sandbox', id: 'sandbox' });
    menu.setLevelInfo({ custom: true, sandbox: true, name: 'Sandbox (test kitchen)', edits: lvl.workshop ? edits.activeSet().name : null });
    hud.showBanner(`Sandbox: press ${bindingLabel(getBinding('sandboxMenu'))} for the Sandbox menu`);
  }

  /** The nearest open floor cell to world point [x, z] (spiraling out), as its center and floor height. */
  function openFloorNear(x, z) {
    const L = level();
    const CS = CONFIG.level.cellSize;
    const c0 = Math.floor(x / CS);
    const r0 = Math.floor(-z / CS);
    const ok = (c, r) => r >= 0 && r < L.height && c >= 0 && c < L.width && L.cells[r][c] === 'floor' && !L.things.some((t) => t.col === c && t.row === r && !t.layer);
    for (let d = 0; d < Math.max(L.width, L.height); d++) {
      for (let dr = -d; dr <= d; dr++) {
        for (let dc = -d; dc <= d; dc++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== d || !ok(c0 + dc, r0 + dr)) continue;
          const [cx, , cz] = cellCenter(c0 + dc, r0 + dr);
          return [cx, lvl.built.cellHeight(c0 + dc, r0 + dr), cz];
        }
      }
    }
    return null;
  }

  /** Sandbox: `count` (1-10) enemies of `type`, 6 m in front of you on open floor, awake or asleep. */
  function sandboxSpawn(type, count = 1, awake = true) {
    // 'ce:<id>' is one of your Enemy Workshop's custom enemies.
    const custom = type.startsWith('ce:') ? getCustomEnemy(type.slice(3)) : null;
    if (custom) type = custom.base;
    if (!lvl.sandbox || !ENEMY_TYPES.includes(type)) return 0;
    const n = Math.max(1, Math.min(CONFIG.sandbox.maxSpawn, Math.round(count)));
    const p = player.state.position;
    const yaw = player.state.yaw;
    const d = CONFIG.sandbox.spawnDistance;
    let made = 0;
    for (let k = 0; k < n; k++) {
      // Side by side across your view, 1.5 m apart.
      const side = (k - (n - 1) / 2) * 1.5;
      const at = openFloorNear(p[0] + Math.sin(yaw) * d + Math.cos(yaw) * side, p[2] + Math.cos(yaw) * d - Math.sin(yaw) * side);
      if (!at) break;
      lvl.sandboxIds = (lvl.sandboxIds ?? 0) + 1;
      const id = `sandbox:${lvl.sandboxIds}`;
      if (type === 'sprinkleSwarm') spawnSwarm(at, { id, awake, custom });
      else enemies.spawn(type, at, { id, awake, custom });
      made++;
    }
    return made;
  }

  /** Sandbox: put a boss ('burntLoaf' or 'fruitcake') on the boss platform (one at a time; its fight starts when you step on). */
  function sandboxBoss(kind) {
    const spot = level().bossSpot;
    if (!lvl.sandbox || !spot || !['burntLoaf', 'fruitcake'].includes(kind)) return false;
    const withBoss = { ...level(), things: [...level().things, { type: 'boss', boss: kind, col: spot.col, row: spot.row, id: 'sandboxBoss' }] };
    boss.setLevel(withBoss, lvl.built); // replaces any boss that's there
    return true;
  }

  /** Sandbox: every enemy and the boss gone (and their shots). */
  function sandboxClear() {
    if (!lvl.sandbox) return;
    enemies.clear();
    boss.clear();
    crumbs.clear();
    puddles.clear();
  }

  /** Sandbox: full health, full ammo in both guns and 3 Cherry Bombs. */
  function sandboxRefill() {
    if (!lvl.sandbox) return;
    run.health = run.maxHealth;
    run.armor = run.maxArmor;
    guns.equip(lvl.loadout, { upgrades: false });
    setBombCount(CONFIG.sandbox.refillBombs); // the Sandbox's own count, never your saved one
  }

  /** Sandbox: carry any 2 guns, owned or not, with no upgrades (your owned guns and main-game pick don't change). */
  function sandboxGuns(list) {
    if (!lvl.sandbox) return false;
    const ids = list.filter((id) => CONFIG.guns[id]?.name || (id.startsWith('ws:') && getCustomGun(id.slice(3)))).slice(0, 2);
    if (!ids.length) return false;
    lvl.sandbox.guns = lvl.loadout = ids;
    guns.equip(ids, { upgrades: false });
    unscope();
    return true;
  }

  /** Back from a custom level to your place in the main game. */
  function leaveCustom() {
    if (!lvl.custom) return;
    startLevel(placeIn(progress.last)); // (also ends the Sandbox)
  }

  // Shadows (Models with Shadows on): enemies, the boss and pickups cast; the level's floors, shelves and counters get them.
  const shadows = createShadows(scene, {
    casters: () => {
      const out = [];
      for (const e of enemies.list) if (e.root?.isEnabled()) out.push(...e.root.getChildMeshes(false));
      const b = boss.boss;
      if (b?.look?.root?.isEnabled()) out.push(...b.look.root.getChildMeshes(false));
      for (const p of pickups.live) if (p.mesh) out.push(p.mesh, ...p.mesh.getChildMeshes(false));
      return out;
    },
    receivers: () => lvl.built?.shadowReceivers() ?? [],
    center: () => player.state.position,
  });

  function setupLevel() {
    statsOverlay.clear();
    lvl.built?.dispose();
    const built = buildLevel(scene, level());
    lvl.built = built;
    shadows.levelBuilt();
    lvl.flowCosts = {
      cellSize: CONFIG.level.cellSize,
      climbSpeed: CONFIG.enemies.climbSpeed,
      gravity: CONFIG.move.gravity,
      toasterHeight: CONFIG.level.toasterHeight,
      toasterWait: CONFIG.enemies.toasterWait,
      waitDistance: CONFIG.enemies.waitDistance,
      waitSpacing: CONFIG.enemies.waitSpacing,
      edgeReach: CONFIG.enemies.edgeReach,
      edgeStep: CONFIG.enemies.edgeStep,
      // Can a waiting spot see you? A clear line through the level.
      sees: (from, to) => {
        const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
        const len = Math.hypot(...d);
        return raycast(from, d.map((v) => v / len), built.colliders) > len;
      },
    };
    lvl.flow = createFlowFields(built.nav, lvl.flowCosts);
    player.setColliders(built.colliders);
    player.setLadders(built.ladders);
    hazards.setLevel(built);
    doors.setLevel(built);
    boss.setLevel(level(), built);
    built.recipe.setLocked(boss.alive());
    lvl.toasterCooldown = 0;
    enemies.setLevel(built.colliders, lvl.flow, built.wallHeight, built);
    enemies.prepareLooks(level().things.map((t) => (t.type === 'sprinkleSwarm' ? 'sprinkle' : t.type)));
    crumbs.setColliders(built.colliders);
    rockets.setColliders(built.colliders);
    bombs.setColliders(built.colliders);
    shots.setColliders(built.colliders);
    pickups.setColliders(built.colliders);
    lvl.hasRecipe = false;
    lvl.usedCheckpoints.clear();
    lvl.deadIds.clear();
    lvl.takenIds.clear();
    lvl.bombRegrow.clear();
    lvl.loadout = lvl.sandbox?.guns ?? (lvl.custom && levelPick?.level === lvl.custom.level ? levelPick.ids : getLoadout());
    lvl.keys.clear();
    lvl.secretsOpen.clear();
    secrets.setLevel(built, lvl.secretsOpen);
    lvl.coins = 0;
    lvl.time = 0;
    saveCheckpoint(built.start.pos, built.start.yaw);
    built.exit.setOpen(false);
    built.recipe.setTaken(false);
    for (const c of built.checkpoints) c.setActive(false);
    respawn();
  }

  /** A random direction inside a cone of half-angle `spread` around `dir`. */
  function spreadDir(dir, spread) {
    if (!spread) return dir;
    // Two axes perpendicular to dir.
    const up = Math.abs(dir[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0];
    const a = [dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]];
    const al = Math.hypot(...a);
    for (let i = 0; i < 3; i++) a[i] /= al;
    const b = [dir[1] * a[2] - dir[2] * a[1], dir[2] * a[0] - dir[0] * a[2], dir[0] * a[1] - dir[1] * a[0]];
    const r = Math.tan(spread) * Math.sqrt(Math.random());
    const th = Math.random() * Math.PI * 2;
    const d = dir.map((v, i) => v + (a[i] * Math.cos(th) + b[i] * Math.sin(th)) * r);
    const len = Math.hypot(...d);
    return d.map((v) => v / len);
  }

  /** Damage multiplier at distance t (the shotgun loses damage with range). */
  function falloff(stats, t) {
    if (!stats.falloffEnd) return 1;
    const k = Math.min(1, Math.max(0, (t - stats.falloffStart) / (stats.falloffEnd - stats.falloffStart)));
    return 1 + (stats.falloffMin - 1) * k;
  }

  /**
   * Center hits: how close `point` landed to the middle of a hit box (center
   * `pos`, half size `half`), as seen along the shot's direction `dir`. The
   * "edge amount" is 0 in the middle and 1 at the edge; inside centerSize it's a
   * center hit. Returns the damage multiplier `k` and whether it was a center hit.
   */
  function centerFactor(point, dir, pos, half) {
    const CH = CONFIG.centerHits;
    if (!pos || !half) return { k: 1, center: false };
    const v = [0, 1, 2].map((i) => point[i] - pos[i]);
    const along = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2];
    const side = v.map((x, i) => x - along * dir[i]); // what you see from the gun
    const flat = Math.hypot(dir[0], dir[2]) || 1;
    // Left/right across the shot (in the floor plane), against the box's half width that way.
    const across = [-dir[2] / flat, dir[0] / flat];
    const lr = Math.abs(side[0] * across[0] + side[2] * across[1]);
    const halfWide = Math.abs(across[0]) * half[0] + Math.abs(across[1]) * half[2];
    const edge = Math.min(1, Math.max(lr / halfWide, Math.abs(side[1]) / half[1]));
    if (edge <= CH.centerSize) return { k: CH.centerDamage, center: true, edge };
    const t = (edge - CH.centerSize) / (1 - CH.centerSize);
    return { k: CH.centerDamage + (CH.edgeDamage - CH.centerDamage) * t, center: false, edge };
  }

  /**
   * Is your aim on the center of an enemy or boss right now? Only for guns with
   * direct hits, within the gun's range, and not through a wall or closed door.
   * Uses the same test as the damage, so gold always means a center hit.
   */
  function aimOnCenter() {
    if (!playing() || !lvl.built) return false;
    const stats = guns.carried[guns.active.slot]?.stats;
    if (!stats || stats.splashRadius || stats.noCenter || !stats.range) return false;
    const { origin, dir } = player.aim();
    const e = enemies.raycastEnemies(origin, dir);
    const bb = boss.alive() ? boss.raycastBoss(origin, dir) : null;
    const hit = (bb?.t ?? Infinity) < (e?.t ?? Infinity) ? bb : e;
    if (!hit || hit.t > stats.range) return false;
    if (raycast(origin, dir, lvl.built.colliders) < hit.t) return false;
    const point = origin.map((o, i) => o + dir[i] * hit.t);
    return centerFactor(point, dir, hit.enemy.pos, hit.enemy.half).center;
  }

  // --- Moving accuracy -------------------------------------------------------
  // `move` is the spread from how you're moving and `bloom` the spread from firing
  // fast, both in degrees. Each shot goes in a random direction inside move + bloom.
  const ACC = CONFIG.accuracy;
  const acc = { move: 0, bloom: 0, sinceShot: Infinity, gun: null };
  const toRad = (deg) => (deg * Math.PI) / 180;

  /** The spread you'd have right now, in degrees, for the gun in hand. */
  function accuracyNow() {
    return acc.move + acc.bloom;
  }

  /** Each step: grow the spread toward what you're doing, and shrink it back when you settle. */
  function updateAccuracy(dt) {
    const gun = guns.active;
    const stats = guns.carried[gun.slot]?.stats;
    const a = stats?.accuracy;
    if (!a) {
      acc.move = acc.bloom = 0;
      return;
    }
    const s = player.state;
    const speed = Math.hypot(s.velocity[0], s.velocity[2]);
    const flying = !s.grounded || !!s.climbing || player.dashInfo().dashing;
    let target;
    if (flying) target = a.air;
    else if (speed < ACC.stillSpeed) target = a.scopedStill !== undefined && scope.k > 0.6 ? a.scopedStill : a.standing;
    else target = a.standing + (a.moving - a.standing) * Math.min(1, speed / CONFIG.move.walkSpeed);
    if (gun.id !== acc.gun) {
      // A different gun: start from its own spread.
      acc.gun = gun.id;
      acc.move = target;
      acc.bloom = 0;
      acc.sinceShot = Infinity;
    }
    // Close most of the way to the target in growTime (growing) or settleTime (shrinking).
    const time = target > acc.move ? ACC.growTime : ACC.settleTime;
    acc.move += (target - acc.move) * (1 - Math.exp((-3 * dt) / time));
    acc.sinceShot += dt;
    if (acc.sinceShot > Math.min(ACC.bloomHoldMax, ACC.bloomHold * stats.fireInterval)) acc.bloom *= Math.exp((-3 * dt) / ACC.settleTime);
  }

  /** Fire the gun in hand: flying shots (pellets, sprinkles, cream), or a baguette. */
  function shoot(stats) {
    // One sound per shot (not per pellet); a custom gun sounds like its base gun.
    sound.play(`gun_${stats.id}`, { rate: 0.96 + Math.random() * 0.08 });
    const { origin, dir: aimDir } = player.aim();
    // Where this shot actually goes: somewhere inside your current spread.
    const dir = spreadDir(aimDir, toRad(accuracyNow()));
    const a = stats.accuracy;
    if (a) {
      acc.bloom = Math.min(a.max, acc.bloom + a.perShot);
      acc.sinceShot = 0;
    }
    if (stats.lobbed === 'gumdrop') {
      gumdrops.throwOne(origin.map((o, i) => o + dir[i] * 0.5), dir, stats);
      return;
    }
    if (stats.lobbed === 'mortar') {
      mortars.fire(origin.map((o, i) => o + dir[i] * 0.5), mortarLanding(origin, dir, stats), stats);
      return;
    }
    if (stats.splashRadius) {
      rockets.spawn(origin.map((o, i) => o + dir[i] * 0.5), dir, stats);
      return;
    }
    if (stats.returns) {
      croissants.throwOne(origin.map((o, i) => o + dir[i] * 0.6), dir, stats);
      return;
    }
    const muzzle = guns.muzzleWorld();
    for (let i = 0; i < (stats.pellets ?? 1); i++) shots.spawn(origin, spreadDir(dir, stats.spread), stats, muzzle);
  }

  /** Distance from a point to the nearest point of a box (center, half size). */
  function distToBox(point, center, half) {
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      const d = Math.max(0, Math.abs(point[i] - center[i]) - half[i]);
      sum += d * d;
    }
    return Math.sqrt(sum);
  }

  /** Nothing solid between a and b? */
  function clearLine(a, b) {
    const d = b.map((v, i) => v - a[i]);
    const len = Math.hypot(...d);
    if (len < 1e-6) return true;
    return raycast(a, d.map((v) => v / len), lvl.built.colliders) >= len - 0.05;
  }

  /** A baguette blast: splash damage falling off with distance, blocked by walls. */
  function explode(point, stats) {
    sound.playAt('blast', point, { rate: 0.9 + Math.random() * 0.2 }); // every blast: bombs, mortars, baguettes, yeast, pressure cookers
    // Flour and crumbs burst out.
    particles.burst('bit_flour', point, FX.blastFlour, { speed: 5, up: 3, gravity: 2, size: 1.2 });
    particles.burst('bit_crumb', point, FX.blastCrumbs, { speed: 7, up: 5 });
    const R = stats.splashRadius;
    const amountAt = (dist) => stats.damage * (1 + (stats.splashMin - 1) * Math.min(1, dist / R));
    let hit = false;
    let killed = false;
    for (const e of [...enemies.list]) {
      const dist = distToBox(point, e.pos, e.half);
      if (dist > R || !clearLine(point, e.pos)) continue;
      hit = true;
      // A Cherry Bomb always pops a Yeast Bomb it reaches.
      const amount = stats.popsYeast && e.type === 'yeastBomb' ? Math.max(amountAt(dist), e.health) : amountAt(dist);
      if (damageEnemy(e, amount, stats.splatId ?? 'baguette', { point: e.pos, hazard: stats.hazard })) killed = true;
      else enemies.knockOff(e); // off a ladder, if it was on one
    }
    if (boss.alive()) {
      const b = boss.boss;
      const dist = distToBox(point, b.pos, b.half);
      // Lobbed guns can hit what you can't see: they only hurt a boss that sees you
      // (out of sight it just puffs, and an idle boss's fight doesn't start).
      const unseen = stats.bossNeedsSight && dist <= R && clearLine(point, b.pos) && !boss.canSee(player.aim().origin);
      if (unseen) particles.burst('bit_flour', [point[0], point[1] + 0.5, point[2]], 4, { speed: 1.5, up: 1, gravity: 1, size: 0.5 });
      else if (dist <= R && clearLine(point, b.pos) && hurtBoss(amountAt(dist), { hazard: stats.hazard }) > 0) {
        hit = true;
        killed ||= !boss.alive();
      }
    }
    if (hit && !stats.quiet) {
      hud.hitMarker(killed);
      sound.play('hit');
    }
    const p = player.state.position;
    const dist = distToBox(point, p, player.half);
    if (stats.selfDamageScale > 0 && dist <= R && clearLine(point, p)) damagePlayer(amountAt(dist) * stats.selfDamageScale, point);
    hazards.blastCookers(point, R); // pressure cookers in range go off too
  }

  /** Nearest enemy along a ray (for baguettes), or Infinity. */
  const enemyHitT = (origin, dir) => Math.min(enemies.raycastEnemies(origin, dir)?.t ?? Infinity, boss.raycastBoss(origin, dir)?.t ?? Infinity);

  /** Is the player standing at (x, y, z), where y is that spot's floor height? */
  function playerAt([x, y, z]) {
    const p = player.state.position;
    const feet = player.feetY;
    return Math.hypot(p[0] - x, p[2] - z) < CONFIG.level.pickupRadius && feet > y - 0.5 && feet < y + 1.5;
  }

  /** Toaster pads: stand on one and it launches you. */
  function checkToasters(dt) {
    lvl.toasterCooldown = Math.max(0, lvl.toasterCooldown - dt);
    if (lvl.toasterCooldown > 0 || !player.state.grounded) return;
    const p = player.state.position;
    for (const t of lvl.built.toasters) {
      if (Math.hypot(p[0] - t.pos[0], p[2] - t.pos[2]) < 0.8 && Math.abs(player.feetY - t.pos[1]) < 0.2) {
        player.launch(Math.sqrt(2 * CONFIG.move.gravity * CONFIG.level.toasterHeight));
        sound.play('toaster');
        t.pop();
        lvl.toasterCooldown = CONFIG.level.toasterCooldown;
        return;
      }
    }
  }

  function checkTriggers() {
    const built = lvl.built;
    const atRecipe = !lvl.hasRecipe && playerAt(built.recipe.pos);
    if (atRecipe && boss.alive()) {
      if (!lvl.nearRecipe) hud.showBanner(`Beat ${boss.cfg.name} first`);
    } else if (atRecipe) {
      lvl.hasRecipe = true;
      built.recipe.setTaken(true);
      built.exit.setOpen(true);
      sound.play('exitOpen');
      enemies.wakeAll();
      saveCheckpoint(built.recipe.pos, player.state.yaw);
      hud.showBanner('Recipe grabbed! Escape!');
    }
    lvl.nearRecipe = atRecipe;
    for (const c of built.checkpoints) {
      if (!lvl.usedCheckpoints.has(c.id) && playerAt(c.pos)) {
        lvl.usedCheckpoints.add(c.id);
        c.setActive(true);
        sound.play('checkpoint');
        saveCheckpoint(c.pos, player.state.yaw);
        hud.showBanner('Checkpoint');
      }
    }
    const atExit = playerAt(built.exit.pos);
    if (atExit && !lvl.nearExit) {
      if (lvl.hasRecipe) completeLevel();
      else hud.showBanner('Find the recipe first');
    }
    lvl.nearExit = atExit;
  }

  function completeLevel() {
    if (lvl.custom) {
      // No progress for custom levels. Coins and the par bonus only from ones that pay (Zane's Levels).
      run.screen = 'customDone';
      let coins = null;
      if (paysCoins()) {
        const { par } = level();
        const bonus = lvl.time <= par.seconds ? par.bonus : 0;
        if (bonus) {
          lvl.coins += bonus;
          addCoins(bonus);
        }
        coins = { bonus, levelCoins: lvl.coins, totalCoins: getCoins() };
      }
      menu.showCustomDone({ levelName: level().name, time: lvl.time, par: level().par.seconds, source: lvl.custom.source, coins, secrets: { found: lvl.secretsOpen.size, total: level().secrets?.length ?? 0 } });
      if (document.pointerLockElement) document.exitPointerLock();
      return;
    }
    const { world, place } = worldOf(lvl.index);
    const worldDone = place === WORLDS[world].levels.length - 1;
    const last = worldDone && world === WORLDS.length - 1;
    run.screen = last ? 'win' : worldDone ? 'worldDone' : 'complete';
    // Beat the par time for bonus coins.
    const { par } = level();
    const bonus = lvl.time <= par.seconds ? par.bonus : 0;
    if (bonus) {
      lvl.coins += bonus;
      addCoins(bonus);
    }
    const timing = { time: lvl.time, par: par.seconds, bonus, secrets: { found: lvl.secretsOpen.size, total: level().secrets?.length ?? 0 } };
    if (worldDone) {
      // Beaten worlds start over from their first level if you play them again.
      progress.cleared[world] = true;
      progress.at[world] = 0;
    } else {
      progress.at[world] = place + 1;
    }
    if (last) {
      saveProgress(progress);
      menu.showWin({ totalCoins: getCoins(), ...timing });
    } else if (worldDone) {
      progress.unlocked = Math.max(progress.unlocked, world + 2);
      progress.last = world + 1;
      saveProgress(progress);
      const next = WORLDS[world + 1];
      menu.showWorldDone({ worldName: WORLDS[world].name, nextWorld: `World ${next.number}: ${next.name}`, levelCoins: lvl.coins, totalCoins: getCoins(), ...timing });
    } else {
      saveProgress(progress);
      menu.showLevelComplete({ levelName: level().name, levelCoins: lvl.coins, totalCoins: getCoins(), ...timing });
    }
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Cherry Bombs you carry: saved in the main game, separate in a custom level. */
  const bombCount = () => (lvl.custom ? lvl.customBombs : getBombs());
  function setBombCount(n) {
    if (lvl.custom) lvl.customBombs = Math.max(0, Math.min(BOMB.carry, n));
    else setBombs(n);
  }

  /** Hold the Throw bomb key to wind up; let go to throw where you're looking. */
  function throwBombs(dt) {
    const t = throwState;
    const down = input.isDown('bomb');
    t.wait = Math.max(0, t.wait - dt);
    t.emptyFlash = Math.max(0, t.emptyFlash - dt);
    if (down) {
      if (t.hold !== null) t.hold += dt;
      else if (bombCount() > 0 && t.wait <= 0) t.hold = 0;
      else if (!t.wasDown && bombCount() <= 0) t.emptyFlash = 0.6; // none left: the HUD count flashes
    } else if (t.hold !== null) {
      throwBomb(Math.min(1, t.hold / BOMB.holdTime));
      t.hold = null;
    }
    t.wasDown = down;
  }

  /** Throw one bomb at power k (0 = a quick tap, 1 = a full wind-up). */
  function throwBomb(k) {
    if (bombCount() <= 0) return;
    sound.play('bombThrow');
    const { origin, dir } = player.aim();
    // Start it just in front of you, but never inside a wall.
    const ahead = Math.max(0, Math.min(0.4, raycast(origin, dir, lvl.built.colliders) - 0.3));
    const start = origin.map((o, i) => o + dir[i] * ahead);
    const up = [dir[0], dir[1] + BOMB.lift, dir[2]];
    const len = Math.hypot(...up);
    const speed = BOMB.throwSpeed[0] + (BOMB.throwSpeed[1] - BOMB.throwSpeed[0]) * k;
    bombs.spawn(start, up.map((v) => (v / len) * speed));
    setBombCount(bombCount() - 1);
    throwState.wait = BOMB.throwWait;
  }

  /** A Cherry Bomb pops: a big blast, crumbs and jam splats. */
  function bombPop(point) {
    secrets.blastAt(point, BOMB.splashRadius);
    particles.burst('bit_jam', point, 20, { speed: 7, up: 5 });
    const below = raycast(point, [0, -1, 0], lvl.built.colliders);
    if (below < 2) {
      // Jam splats on the floor around it.
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * BOMB.splashRadius * 0.5;
        splats.onFloor('splat_jam', [point[0] + Math.sin(a) * r, point[1] - below, point[2] + Math.cos(a) * r]);
      }
    }
    explode(point, { damage: BOMB.damage, splashRadius: BOMB.splashRadius, splashMin: BOMB.splashMin, selfDamageScale: BOMB.selfDamageScale, popsYeast: true, splatId: 'bomb' });
  }

  /** Map pickups you took (Cherry Bombs, ammo) grow back in the same spot: `timers` is id -> seconds left. */
  function regrow(timers, kind, dt) {
    for (const [id, left] of timers) {
      if (left - dt > 0) {
        timers.set(id, left - dt);
        continue;
      }
      timers.delete(id);
      const t = level().things.find((x) => x.id === id);
      if (!t) continue;
      const [x, , z] = cellCenter(t.col, t.row);
      pickups.spawn(kind, [x, lvl.built.cellHeight(t.col, t.row, t.layer) + 0.3, z], { pop: false, id });
    }
  }

  /** Smack: start a swing when ready (not while switching guns); the hit lands halfway through it. */
  function stepSmack(dt) {
    smack.wait = Math.max(0, smack.wait - dt);
    // No key for it (your saved keys already used F): say so once, after the level's own banner.
    if (!smack.warned && lvl.time > 3 && !getBinding('smack')) {
      smack.warned = true;
      hud.showBanner('Smack has no key: set one in Settings');
    }
    if (input.pressed('smack') && smack.wait === 0 && guns.swing()) {
      sound.play('smack');
      smack.wait = smackStats().cooldown;
      smack.hitIn = SMK.swingTime / 2;
      unscope();
    }
    if (smack.hitIn > 0) {
      smack.hitIn -= dt;
      if (smack.hitIn <= 0) {
        smack.hitIn = 0;
        smackHit();
      }
    }
  }

  /**
   * The rolling pin lands: three short rays (your aim and `width` to each
   * side) find the nearest enemy or boss within reach that no wall, closed
   * door or secret wall is in front of. Always the same damage (no center
   * bonus); a Waffle Guard's shield lets its share through from the front.
   * It never sets off pressure cookers. A miss that reaches a wall counts as a
   * shot on a secret wall.
   */
  function smackHit() {
    if (!lvl.built) return;
    const S = smackStats();
    const { origin, dir } = player.aim();
    const flat = Math.hypot(dir[0], dir[2]) || 1;
    const side = [dir[2] / flat, 0, -dir[0] / flat];
    const walls = lvl.built.colliders;
    let best = null;
    for (const k of [0, 1, -1]) {
      const o = origin.map((v, i) => v + side[i] * SMK.width * k);
      const e = enemies.raycastEnemies(o, dir);
      const b = boss.alive() ? boss.raycastBoss(o, dir) : null;
      const hit = (b?.t ?? Infinity) < (e?.t ?? Infinity) ? b : e;
      if (!hit || hit.t > S.range || raycast(o, dir, walls) < hit.t) continue;
      if (!best || hit.t < best.t) best = { ...hit, o };
    }
    if (!best) {
      const t = raycast(origin, dir, walls);
      if (t <= S.range) {
        const point = origin.map((v, i) => v + dir[i] * t);
        secrets.shotAt(point);
        guns.showImpact(point);
      }
      return;
    }
    const target = best.enemy;
    const point = best.o.map((v, i) => v + dir[i] * best.t);
    guns.showImpact(point);
    if (target.isBoss) {
      if (hurtBoss(S.damage, { point }) > 0) {
        hud.hitMarker(!boss.alive(), false);
        sound.play('smackHit');
      }
      return;
    }
    const blocked = enemies.shieldBlocks(target, dir);
    if (blocked) particles.burst('bit_crumb', point, 4, { speed: 3, up: 2 });
    const killed = damageEnemy(target, S.damage * (blocked ? target.cfg.shieldShare : 1), 'smack', { point, blocked });
    hud.hitMarker(killed, false);
    sound.play('smackHit');
  }

  /** For the HUD: is the smack ready, how full its ring is, and does it have a key? */
  function smackInfo() {
    const cd = smackStats().cooldown;
    return { ready: smack.wait === 0, left: smack.wait, charge: 1 - smack.wait / cd, bound: !!getBinding('smack') };
  }

  /**
   * Walking onto ammo: it goes to the gun in hand, else the other one. Taken
   * here, one pickup at a time, so a second tin you can't use stays put.
   */
  function takeAmmo() {
    const { name, added } = guns.addAmmo(CONFIG.ammoPickup.share);
    if (added > 0) {
      hud.showBanner(`${name} ammo +${added}`);
      sound.play('pickup');
    }
    return added > 0;
  }

  /** A Secret Stash's tin: both guns full (magazine and spare ammo). */
  function takeStashAmmo() {
    if (!guns.canFillAll()) return false;
    guns.fillAll();
    sound.play('pickup');
    hud.showBanner('Secret Stash: both guns full');
    return true;
  }

  let dashesSeen = 0;
  let reloadsHeard = 0;
  let heartbeat = 0;
  let jumpsHeard = 0;
  let wasOnGround = true;
  let fallSpeed = 0;
  let stepTimer = 0;
  const lastSpot = [0, 0, 0];
  const MOVE_KEYS = ['forward', 'back', 'left', 'right'];
  /** Sounds that follow the game's state each step: reload done, low health. */
  function stepSounds() {
    sound.setListener(player.state.position, player.state.yaw);
    if (guns.reloads !== reloadsHeard) {
      reloadsHeard = guns.reloads;
      sound.play('reloadDone');
    }
    // Low health: a heartbeat every lowHealthBeat seconds (game time, so it stops when paused).
    const low = run.health > 0 && run.health <= run.maxHealth * SND.lowHealth && !lvl.sandbox?.cantDie;
    heartbeat = low ? heartbeat - dt : 0;
    if (low && heartbeat <= 0) {
      heartbeat = SND.lowHealthBeat;
      sound.play('lowHealth');
    }
    // Moving: jump, landing, dash, footsteps.
    const st = player.state;
    const pos = st.position;
    if (Math.hypot(pos[0] - lastSpot[0], pos[1] - lastSpot[1], pos[2] - lastSpot[2]) > 3) {
      // A jump in place (respawn, level start, a test): no landing thump from before.
      wasOnGround = true;
      fallSpeed = 0;
    }
    lastSpot[0] = pos[0];
    lastSpot[1] = pos[1];
    lastSpot[2] = pos[2];
    if (st.jumps !== jumpsHeard) {
      jumpsHeard = st.jumps;
      sound.play('jump');
    }
    if (st.dashes !== dashesSeen) sound.play('dash');
    if (st.grounded && !wasOnGround && fallSpeed > SND.landSpeed) sound.play('land', { volume: Math.min(1, fallSpeed / 15) });
    fallSpeed = st.grounded || st.climbing ? 0 : Math.max(fallSpeed, -st.velocity[1]);
    wasOnGround = st.grounded;
    // Footsteps: on a timer (game time), only on the ground and moving.
    const speed = Math.hypot(st.velocity[0], st.velocity[2]);
    const walking = MOVE_KEYS.some((a) => input.isDown(a)); // (not sliding on ice, or being knocked)
    if (st.grounded && !st.climbing && walking && speed > SND.stepMinSpeed) {
      stepTimer -= dt;
      if (stepTimer <= 0) {
        stepTimer = speed > SND.stepFastSpeed ? SND.stepFast : SND.step;
        sound.play('step', { volume: 0.5, rate: 0.9 + Math.random() * 0.2 });
      }
    } else stepTimer = Math.min(stepTimer, 0.1); // (the first step comes soon after you start moving)
  }
  function step() {
    player.step(dt);
    stepSounds();
    if (player.state.dashes !== dashesSeen) {
      // A puff of flour where the dash started.
      dashesSeen = player.state.dashes;
      const p = player.state.position;
      particles.burst('bit_flour', [p[0], player.feetY + 0.3, p[2]], CONFIG.move.dash.puffs, { speed: 2, up: 1.5, gravity: 2, size: 0.8 });
    }
    checkToasters(dt);
    if (doors.tick(dt, player, enemies.list, (color) => lvl.keys.has(color))) lvl.flow.reset(); // enemies only path through open doors
    secrets.tick(dt, player);
    for (const at of doors.opened) sound.playAt('doorOpen', at);
    if (doors.lockedNear) {
      hud.showBanner(`Locked: find the ${KEY_COLORS[doors.lockedNear].name} cutter`);
      sound.play('doorLocked');
    }
    lvl.flow.update(player.state.position[0], player.state.position[2], player.state.position[1]);
    if (input.pressed('gun1')) guns.select(0);
    if (input.pressed('gun2')) guns.select(1);
    // The wheel: one switch per swipe (see wheelSwipeGap). Keys bound to these switch every press.
    wheelQuiet += dt;
    for (const [action, step] of [['nextGun', 1], ['prevGun', -1]]) {
      if (!input.pressed(action)) continue;
      if (!getBinding(action).startsWith('Wheel')) guns.cycle(step);
      else {
        if (wheelQuiet >= CONFIG.guns.wheelSwipeGap) guns.cycle(step);
        wheelQuiet = 0;
      }
    }
    stepSmack(dt);
    updateAccuracy(dt);
    const fired = guns.tick(dt, input.pressed('shoot'), input.isDown('shoot'), input.pressed('reload'));
    if (fired) shoot(fired);
    rockets.tick(dt, enemyHitT);
    throwBombs(dt);
    bombs.tick(dt);
    lvl.time += dt;
    if (run.screen) return; // your own blast can kill you
    stepHits.hit = stepHits.killed = stepHits.center = false;
    shots.tick(dt, hitTarget);
    croissants.tick(dt);
    gumdrops.tick(dt);
    mortars.tick(dt);
    updateMortarAim(dt);
    if (run.screen) return; // your own shell can kill you
    if (stepHits.hit) {
      hud.hitMarker(stepHits.killed, stepHits.center);
      // Your own hits only (not burns or hazards), once a step.
      sound.play(stepHits.center ? 'hitCenter' : 'hit');
      if (!stepHits.killed) sound.play('enemyHurt', { volume: 0.7 });
    }
    zapLines.tick(dt);
    if (run.screen) return;
    burns.tick(dt); // burn damage shows no hit marker
    enemies.tick(dt, player);
    if (run.screen) return;
    boss.tick(dt, player);
    if (run.screen) return;
    for (const hit of crumbs.tick(dt, player.state.position, player.half)) damagePlayer(hit.damage, hit.from);
    if (run.screen) return;
    hazards.tick(dt, player, enemies);
    if (run.screen) return;
    shadows.tick(dt);
    // Scoop puddles add to grease spills (they never wipe one out; ice is still slicker).
    if (puddles.tick(dt, player)) player.state.onGrease = true;
    // A Cinnamon Swirl's sticky slow (slows never stack: the strongest wins).
    icingTime = Math.max(0, icingTime - dt);
    player.state.slows.icing = icingTime > 0 ? CONFIG.cinnamonSwirl.slow : 1;
    const got = pickups.tick(dt, player.state.position, player.half, (kind) =>
      kind === 'donut' ? run.health < run.maxHealth : kind === 'ammo' ? takeAmmo() : kind === 'stashAmmo' ? takeStashAmmo() : kind === 'bomb' ? bombCount() < BOMB.carry : true,
    );
    // Pickup sounds (Step 30).
    if (got.coin) sound.play('coin', { rate: 0.97 + Math.random() * 0.06 });
    if (got.donut) sound.play('donut');
    if (got.coinPile || got.gift) sound.play('coin', { rate: 0.8 });
    if (got.bomb) sound.play('pickup');
    if (got.coin && paysCoins()) {
      lvl.coins += got.coin;
      addCoins(got.coin);
    }
    for (let i = 0; i < got.donut; i++) heal(CONFIG.donut.heal);
    for (const id of got.ids) {
      if (id.startsWith('bomb@')) lvl.bombRegrow.set(id, BOMB.regrow);
      else if (id.startsWith('ammo@')) lvl.ammoRegrow.set(id, CONFIG.ammoPickup.regrow);
      else if (id.includes('|')) claimSecret(id); // a Secret Stash's coins or gift: once ever
      else if (id.startsWith('key@')) {
        const t = level().things.find((x) => x.id === id);
        lvl.keys.add(t.color);
        sound.play('key');
        const name = KEY_COLORS[t.color].name;
        hud.showBanner(`${name[0].toUpperCase()}${name.slice(1)} cutter: opens the ${t.color} doors`);
      } else lvl.takenIds.add(id);
    }
    if (got.coinPile) {
      lvl.coins += SE.coins;
      addCoins(SE.coins);
      hud.showBanner(`Secret Stash: +${SE.coins} coins`);
    }
    if (got.gift) openGift();
    if (got.bomb) {
      setBombCount(bombCount() + got.bomb);
      hud.showBanner(`Cherry Bomb +${got.bomb}`);
    }
    regrow(lvl.bombRegrow, 'bomb', dt);
    regrow(lvl.ammoRegrow, 'ammo', dt);
    checkTriggers();
  }

  let accumulator = 0;
  const playing = () => input.enabled && !run.screen;

  // --- Scope: every gun zooms by its scopeZoom ------------------------------
  const SC = CONFIG.scope;
  const scope = { on: false, k: 0, zoom: 1, slot: 0, waitRelease: false };
  /** Drop out of the scope at once (death, menus, respawn). */
  function unscope() {
    scope.on = false;
    scope.k = 0;
    scope.waitRelease = true;
  }
  function updateScope(frameSeconds) {
    const gun = guns.active;
    const stats = guns.carried[gun.slot].stats;
    if (!playing()) {
      unscope();
    } else {
      if (gun.slot !== scope.slot) {
        scope.on = false; // switching guns un-scopes you
        scope.waitRelease = true;
      }
      if (getScopeMode() === 'toggle') {
        if (input.pressed('scope')) scope.on = !scope.on;
        scope.waitRelease = false;
      } else {
        // Hold: zoom while held; after a forced un-scope, let go first.
        if (!input.isDown('scope')) scope.waitRelease = false;
        scope.on = input.isDown('scope') && !scope.waitRelease;
      }
      const ease = frameSeconds / SC.easeTime;
      scope.k = scope.on ? Math.min(1, scope.k + ease) : Math.max(0, scope.k - ease);
    }
    scope.slot = gun.slot;
    scope.zoom = 1 + ((stats.scopeZoom ?? 1) - 1) * scope.k;
    // Dash: the view widens a little during the burst.
    const dashK = player.state.dashTime > 0 ? player.state.dashTime / CONFIG.move.dash.time : 0;
    player.camera.fov = SC.baseFov / scope.zoom + CONFIG.move.dash.fovKick * Math.sin(Math.PI * (1 - dashK)) * (dashK > 0 ? 1 : 0);
    player.state.lookScale = 1 / scope.zoom;
    guns.setScope(scope.k);
  }

  let wheelQuiet = Infinity; // seconds since the last wheel scroll (see wheelSwipeGap)
  function update(frameSeconds) {
    if (!playing()) throwState.hold = null; // pausing cancels a wind-up instead of throwing on return
    if (playing()) {
      player.look();
      accumulator += Math.min(frameSeconds, 0.25); // avoid a spiral after a long pause
      while (accumulator >= dt && playing()) {
        step();
        accumulator -= dt;
      }
      lvl.built.animate(frameSeconds);
      rockets.animate(frameSeconds);
      splats.tick(frameSeconds);
      particles.tick(frameSeconds);
    } else {
      accumulator = 0;
    }
    updateScope(frameSeconds);
    input.endFrame();
    player.render(playing() ? accumulator / dt : 1);
    updateStats(frameSeconds);
    hud.update({
      health: run.health,
      maxHealth: run.maxHealth,
      armor: run.armor,
      maxArmor: run.maxArmor,
      gun: guns.active,
      out: guns.carried[guns.active.slot]?.stats.lobbed === 'gumdrop' ? { count: gumdrops.live.length, max: guns.carried[guns.active.slot].stats.maxOut } : null,
      coins: paysCoins() ? getCoins() : lvl.sandbox ? 'Sandbox' : 'Custom level',
      goal: `${lvl.sandbox ? 'Sandbox' : lvl.custom ? 'Custom' : where()} · ${lvl.hasRecipe ? 'Escape!' : 'Find the recipe'}`,
      time: lvl.time,
      par: level().par.seconds,
      escaping: lvl.hasRecipe,
      playerPos: player.state.position,
      playerYaw: player.state.yaw,
      playing: playing(),
      boss: boss.bar(),
      scopeOverlay: playing() && !!guns.carried[guns.active.slot].stats.scopeOverlay && scope.k > 0.6,
      dash: player.dashInfo(),
      smack: smackInfo(),
      keys: [...lvl.keys],
      aimCenter: aimOnCenter(),
      // The spread, as how far from the middle a shot could land on screen (pixels).
      spreadPx: (Math.tan(toRad(accuracyNow())) / Math.tan(player.camera.fov / 2)) * (window.innerHeight / 2),
      bombs: {
        count: bombCount(),
        carry: BOMB.carry,
        charge: throwState.hold === null ? null : Math.min(1, throwState.hold / BOMB.holdTime),
        empty: throwState.emptyFlash > 0,
      },
    });
  }

  /** Reset Progress: wipe coins, shop purchases and level progress (worlds lock again), back to level 1. */
  function resetProgress() {
    resetCoins();
    resetShop();
    edits.clearActive(); // no active edit set (your saved sets stay, like your custom levels)
    progress = newProgress(WORLDS);
    startLevel(0);
  }

  startLevel(placeIn(progress.last));

  return {
    update,
    respawn,
    sound,
    hazardSound, // (for tests)
    equipLoadout,
    startLevel,
    startCustom,
    startSandbox,
    sandbox: {
      spawn: sandboxSpawn,
      boss: sandboxBoss,
      clear: sandboxClear,
      refill: sandboxRefill,
      guns: sandboxGuns,
      /** After the number editor closes in the Sandbox: use the active set's numbers now. */
      reapply: () => {
        if (!lvl.sandbox) return;
        edits.applyFor('custom');
        lvl.workshop = edits.editsOn();
        guns.equip(lvl.loadout, { upgrades: false });
      },
      setCantDie: (on) => {
        if (lvl.sandbox) lvl.sandbox.cantDie = !!on;
      },
      get on() {
        return !!lvl.sandbox;
      },
      get cantDie() {
        return !!lvl.sandbox?.cantDie;
      },
      get editsName() {
        return edits.editsOn() ? edits.activeSet().name : null;
      },
    },
    leaveCustom,
    /** After Level Complete or World Cleared: where your progress says you are now. */
    nextLevel: () => startLevel(placeIn(progress.last)),
    /** Restart the world you're in from its first level. */
    restartWorld: () => startLevel(WORLDS[worldOf(lvl.index).world].levels[0]),
    startWorld,
    worldsInfo,
    get progress() {
      return progress;
    },
    damagePlayer,
    hazards,
    doors,
    boss,
    heal,
    player,
    enemies,
    crumbs,
    pickups,
    puddles,
    burns,
    croissants,
    gumdrops,
    mortars,
    mortarLanding: (origin, dir) => mortarLanding(origin, dir, guns.carried.find((c) => c?.stats.lobbed === 'mortar')?.stats ?? CONFIG.guns.mortar),
    zapLines,
    /** For tests: seconds left of the Cinnamon Swirl slow. */
    icing: () => icingTime,
    guns,
    /** For tests and bots: is the smack ready, and seconds until it is. */
    smackInfo,
    rockets,
    bombs,
    throwState,
    bombCount,
    /** For tests: the key colors you hold. */
    heldKeys: () => [...lvl.keys],
    secrets,
    claimGift,
    /** For tests: the current spread in degrees (from moving, from firing, and both). */
    accuracy: () => ({ move: acc.move, bloom: acc.bloom, total: accuracyNow() }),
    /** Secrets opened this level, of how many. */
    secretsFound: () => ({ found: lvl.secretsOpen.size, total: level().secrets?.length ?? 0 }),
    setBombCount,
    shots,
    splats,
    particles,
    explode,
    scope,
    resetProgress,
    kitchenTest, // (tests: make the Models kitchen fail to build)
    edits, // (tests: the edit sets)
    setLevelPick,
    paysCoins,
    shadows, // (tests: on, generator)
    run,
    lvl,
    levels: LEVELS,
    worlds: WORLDS,
    /** For the fight bot (scripts/fightBot): its own way around the level, and line of sight. */
    bot: {
      field: (speed) => createFlowField(lvl.built.nav, { climbs: { ladders: true, toasters: true }, speed }, lvl.flowCosts),
      sees: (from, to) => lvl.flowCosts.sees(from, to),
    },
  };
}
