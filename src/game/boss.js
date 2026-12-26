import { Color3 } from '@babylonjs/core/Maths/math.color';
import { bossPlatform } from '../levels/parseLevel.js';
import { CONFIG } from '../config.js';
import { raycast, raycastBox } from '../physics/collision.js';
import { createBurntLoaf } from './bosses/burntLoaf.js';
import { createFruitcake } from './bosses/fruitcake.js';
import { getGraphics, onChange as onSettingsChange } from '../input/settings.js';

/**
 * The boss fight, shared by every boss. A boss sits on its platform (the
 * floor cells joined to its map letter at the same height) until you step on
 * it or shoot it, then fights. It walks toward you but never leaves its
 * platform, attacks one at a time (each with a warning wind-up), gets faster
 * and meaner at half health, and is back to full health if you die. If you're
 * off the platform but in sight, it keeps using its ranged attack.
 *
 * Each boss's look and attacks are in src/game/bosses/:
 *   'G'  The Burnt Loaf       (burntLoaf.js)
 *   'K'  The Frozen Fruitcake (fruitcake.js)
 *
 * Hooks:
 *   hurtPlayer(amount, fromPos)
 *   knockPlayer(vx, vy, vz)
 *   summon(pos, type)      -> an enemy or null
 *   shatter(pos)           icy bits (Fruitcake chunks)
 *   onStart(name)          the fight starts
 *   onDefeated(pos, cfg)   it died
 */
export function createBoss(scene, hooks) {
  let boss = null; // this level's boss, or null
  let colliders = [];
  const core = {
    hooks,
    colliders: () => colliders,
    canSee,
    onPlatformXZ: (x, z) => onPlatformXZ(x, z),
  };
  // Each boss's parts are made the first time a level needs it.
  const makers = { burntLoaf: createBurntLoaf, fruitcake: createFruitcake };
  const kinds = {};
  const kindOf = (name) => (kinds[name] ??= makers[name](scene, core));
  let kind = null;

  /** Build this level's boss (if it has one). */
  function setLevel(level, built) {
    clear();
    colliders = built.colliders;
    const t = level.things.find((x) => x.type === 'boss');
    if (!t) return;
    kind = kindOf(t.boss ?? 'burntLoaf');
    const B = kind.cfg;
    const pf = bossPlatform(level, t.col, t.row);
    const CS = level.cellSize ?? CONFIG.level.cellSize;
    const floorY = pf.height;
    const half = [B.size[0] / 2, B.size[1] / 2, B.size[2] / 2];
    const home = [(t.col + 0.5) * CS, floorY + half[1], -(t.row + 0.5) * CS];
    // Edge cells of the platform, where called enemies climb in.
    const edges = [];
    for (const k of pf.cells) {
      const c = k % level.width;
      const r = (k - c) / level.width;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => !pf.cells.has((r + dr) * level.width + (c + dc)));
      if (n) edges.push([(c + 0.5) * CS, floorY, -(r + 0.5) * CS]);
    }
    boss = {
      isBoss: true,
      kind: t.boss ?? 'burntLoaf',
      cfg: B,
      look: kind.buildLook(),
      platform: pf,
      width: level.width,
      cs: CS,
      floorY,
      half,
      home,
      edges,
      pos: [...home],
      yaw: 0,
      health: B.health,
      state: 'idle', // 'idle' | 'fight' | 'dead'
      phase: 1,
      attack: null, // { kind, time, windup, ... }
      attackTimer: 1,
      contactTimer: 0,
      lastSummon: false,
      summoned: [],
      flash: 0,
      deadTime: 0,
      frostTime: 0,
    };
    sync();
  }

  /** Graphics changed in Settings: rebuild the boss's look in the same pose, even mid-attack. */
  function restyle() {
    if (!boss) return;
    const old = boss.look;
    const body = { p: old.body.position.clone(), r: old.body.rotation.clone() };
    const enabled = old.root.isEnabled();
    old.dispose?.();
    old.root.dispose();
    boss.look = kind.buildLook();
    boss.look.body.position.copyFrom(body.p);
    boss.look.body.rotation.copyFrom(body.r);
    boss.look.root.setEnabled(enabled);
    if (boss.phase === 2) kind.onPhase2(boss);
    if (boss.attack) kind.pose(boss, boss.attack, Math.min(1, boss.attack.time / boss.attack.windup));
    else if (boss.state === 'fight') kind.pose(boss, null, 0);
    if (boss.state === 'dead') {
      // (its sinking pose, as the tick sets it)
      boss.look.body.position.copyFrom(body.p);
      boss.look.body.rotation.copyFrom(body.r);
    }
    sync();
  }
  let lastGraphics = getGraphics();
  onSettingsChange(() => {
    if (getGraphics() === lastGraphics) return;
    lastGraphics = getGraphics();
    restyle();
  });

  function clear() {
    if (boss) {
      kind.clearShots();
      boss.look.dispose?.();
      boss.look.root.dispose();
    }
    boss = null;
  }

  /** Back to the start of the fight (you died): full health, phase 1, home. Stays dead once beaten. */
  function reset() {
    if (!boss) return;
    kind.clearShots();
    if (boss.state === 'dead') return;
    boss.pos = [...boss.home];
    boss.health = boss.cfg.health;
    boss.state = 'idle';
    boss.phase = 1;
    boss.frostTime = 0;
    boss.attack = null;
    boss.attackTimer = 1;
    boss.summoned = [];
    boss.lastSummon = false;
    boss.look.body.position.y = 0;
    boss.look.body.rotation.set(0, 0, 0);
    kind.onReset(boss);
    sync();
  }

  const cellKey = (x, z) => Math.floor(-z / boss.cs) * boss.width + Math.floor(x / boss.cs);
  function onPlatformXZ(x, z) {
    return boss.platform.cells.has(cellKey(x, z));
  }

  /** Is the player standing on the boss's platform? */
  function playerOnPlatform(player) {
    const p = player.state.position;
    return boss && onPlatformXZ(p[0], p[2]) && Math.abs(player.feetY - boss.floorY) < 0.6;
  }

  /** Would the boss's whole box stay over its platform at (x, z)? */
  function fits(x, z) {
    const [hx, , hz] = boss.half;
    return onPlatformXZ(x - hx, z - hz) && onPlatformXZ(x + hx, z - hz) && onPlatformXZ(x - hx, z + hz) && onPlatformXZ(x + hx, z + hz);
  }

  function start() {
    if (boss.state !== 'idle') return;
    boss.state = 'fight';
    boss.attackTimer = 1;
    hooks.onStart?.(boss.cfg.name);
  }

  /** Damage from your guns. Before the fight it does nothing but start it. Returns damage dealt. */
  function damage(amount) {
    if (!boss || boss.state === 'dead') return 0;
    if (boss.state === 'idle') {
      start();
      return 0;
    }
    const B = boss.cfg;
    boss.health -= amount;
    boss.flash = 0.1;
    if (boss.phase === 1 && boss.health <= B.health * B.phase2.at) {
      boss.phase = 2;
      boss.flash = 0.6;
      kind.onPhase2(boss);
    }
    if (boss.health <= 0) {
      boss.health = 0;
      boss.state = 'dead';
      boss.attack = null;
      kind.clearShots();
      hooks.onDefeated?.([boss.pos[0], boss.floorY + 0.5, boss.pos[2]], B);
    }
    return amount;
  }

  function box() {
    const { pos, half } = boss;
    return { min: [pos[0] - half[0], pos[1] - half[1], pos[2] - half[2]], max: [pos[0] + half[0], pos[1] + half[1], pos[2] + half[2]] };
  }

  /** Shots: { enemy: boss, t } if the ray hits it. */
  function raycastBoss(origin, dir) {
    if (!boss || boss.state === 'dead') return null;
    const t = raycastBox(origin, dir, box());
    return Number.isFinite(t) ? { enemy: boss, t } : null;
  }

  /** Can the boss see the player? */
  function canSee(p) {
    return seen(p) || (ladderEyes !== null && seen(ladderEyes));
  }
  function seen(p) {
    const eye = [boss.pos[0], boss.pos[1] + boss.half[1] * 0.4, boss.pos[2]];
    const d = p.map((v, i) => v - eye[i]);
    const len = Math.hypot(...d);
    return raycast(eye, d.map((v) => v / len), colliders) > len - 0.3;
  }
  // On a ladder the boss also checks sight to your eyes, so peeking over its
  // platform's edge gets you seen (set each tick).
  let ladderEyes = null;

  function tick(dt, player) {
    if (!boss) return;
    const B = boss.cfg;
    const p = player.state.position;
    ladderEyes = player.state.climbing ? [p[0], p[1] - player.half[1] + CONFIG.move.eyeHeight, p[2]] : null;
    const L = boss.look;
    kind.tick(dt, boss, player);

    if (boss.state === 'dead') {
      // Sink and crumble away.
      boss.deadTime += dt;
      L.body.position.y = -boss.deadTime * 1.5;
      L.body.rotation.z = boss.deadTime * 0.4;
      if (boss.deadTime > 2.5) L.root.setEnabled(false);
      return;
    }
    const onPlatform = playerOnPlatform(player);
    if (boss.state === 'idle') {
      if (onPlatform) start();
      // Breathing while it waits.
      L.body.scaling.y = 1 + Math.sin(performance.now() / 600) * 0.02;
      sync();
      return;
    }

    if (boss.frostTime > 0) boss.frostTime = Math.max(0, boss.frostTime - dt);
    const frost = boss.frostTime > 0 ? CONFIG.frost.bossSlow : 1; // Frosting Thrower hits
    const speed = B.speed * (boss.phase === 2 ? B.phase2.speedScale : 1) * frost;
    const dx = p[0] - boss.pos[0];
    const dz = p[2] - boss.pos[2];
    const dist = Math.hypot(dx, dz) || 1e-6;
    boss.yaw = Math.atan2(dx, dz);

    // Walk toward you (not while winding up), never off the platform.
    if (!boss.attack && dist > B.keepDistance) {
      const step = Math.min(speed * dt, dist - B.keepDistance);
      const nx = boss.pos[0] + (dx / dist) * step;
      const nz = boss.pos[2] + (dz / dist) * step;
      if (fits(nx, boss.pos[2])) boss.pos[0] = nx;
      if (fits(boss.pos[0], nz)) boss.pos[2] = nz;
    }

    // Attacks: one at a time, each with a warning.
    const interval = boss.phase === 2 ? B.phase2.attackInterval : B.attackInterval;
    if (!boss.attack) {
      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        const k = kind.pickAttack(boss, player, onPlatform, canSee(p));
        if (k) {
          boss.attack = { kind: k, time: 0, windup: kind.windups[k] };
          boss.lastSummon = k === 'summon';
          kind.startAttack?.(boss, boss.attack, player);
          hooks.onWarn?.(k, boss.pos); // Step 30: the attack's warning sound, panned toward the boss
        } else boss.attackTimer = 0.3; // nothing to do from here: look again soon
      }
    }
    if (boss.attack) {
      const a = boss.attack;
      a.time += dt;
      kind.pose(boss, a, Math.min(1, a.time / a.windup));
      if (a.time >= a.windup) {
        kind.fire(boss, a, p, onPlatform, player);
        boss.attack = null;
        boss.attackTimer = interval;
        kind.pose(boss, null, 0);
      }
    } else kind.pose(boss, null, 0);

    // Touching it hurts and shoves you away.
    boss.contactTimer -= dt;
    const touching =
      Math.abs(dx) < boss.half[0] + player.half[0] + 0.2 &&
      Math.abs(dz) < boss.half[2] + player.half[2] + 0.2 &&
      Math.abs(p[1] - boss.pos[1]) < boss.half[1] + player.half[1];
    if (touching && boss.contactTimer <= 0) {
      boss.contactTimer = 0.25;
      hooks.hurtPlayer(B.contactDamage * 0.25, [...boss.pos]);
      hooks.knockPlayer((dx / dist) * B.contactKnock, 2, (dz / dist) * B.contactKnock);
    }

    if (boss.flash > 0) boss.flash -= dt;
    for (const m of L.meshes) {
      m.renderOverlay = boss.flash > 0;
      m.overlayColor = WHITE;
      m.overlayAlpha = 0.7;
    }
    sync();
  }

  function sync() {
    const L = boss.look;
    L.root.position.set(boss.pos[0], boss.pos[1] - boss.half[1], boss.pos[2]);
    L.root.rotation.y = boss.yaw;
  }

  const none = [];
  return {
    setLevel,
    reset,
    tick,
    damage,
    raycastBoss,
    clear,
    /** Can the boss see the point `p` (your eyes)? */
    canSee: (p) => Boolean(boss) && canSee(p),
    get boss() {
      return boss;
    },
    /** This level's boss config (its name, health, coins...), or null. */
    get cfg() {
      return boss?.cfg ?? null;
    },
    /** For the HUD: null when there's no fight on. */
    bar() {
      if (!boss || boss.state !== 'fight') return null;
      return { name: boss.cfg.name, health: boss.health, max: boss.cfg.health, angryAt: boss.cfg.phase2.at };
    },
    alive: () => Boolean(boss && boss.state !== 'dead'),
    restyle,
    /** Frosting Thrower hit: slows its walk for a moment (only during the fight). */
    frost(time) {
      if (boss && boss.state === 'fight') boss.frostTime = time;
    },
    // The current boss's shots, for tests and the fight bot.
    get pins() {
      return boss ? kind.pins ?? none : none;
    },
    get waves() {
      return boss ? kind.waves ?? none : none;
    },
    get chunks() {
      return boss ? kind.chunks ?? none : none;
    },
    get patches() {
      return boss ? kind.patches ?? none : none;
    },
  };
}

const WHITE = new Color3(1, 1, 1);
