import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';
import { bossPlatform } from '../levels/parseLevel.js';
import { raycast, raycastBox } from '../physics/collision.js';

const B = CONFIG.boss;
const SMOKE_PUFFS = 6;

function mat(scene, name, color, emissive = [0, 0, 0]) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = new Color3(...color);
  m.emissiveColor = new Color3(...emissive);
  m.specularColor = new Color3(0.05, 0.05, 0.05);
  return m;
}

/**
 * The boss: The Burnt Loaf. It sits on its platform (the floor cells joined to
 * its 'G' at the same height) until you step on it or shoot it, then fights:
 * rolling pins, ground slams with shockwaves you jump over, and calling in
 * Moldy Dough. At half health it gets faster and meaner. It never leaves its
 * platform. If you're off the platform but in sight, it keeps throwing pins.
 *
 * Hooks:
 *   hurtPlayer(amount, fromPos)
 *   knockPlayer(vx, vy, vz)
 *   summon(pos)            -> an enemy (a Moldy Dough) or null
 *   onStart()              the fight starts
 *   onDefeated(pos)        it died
 */
export function createBoss(scene, hooks) {
  const M = {
    crust: mat(scene, 'bossCrust', [0.2, 0.11, 0.06]),
    burnt: mat(scene, 'bossBurnt', [0.08, 0.05, 0.04]),
    crack: mat(scene, 'bossCrack', [1, 0.45, 0.1], [0.9, 0.35, 0.05]),
    eye: mat(scene, 'bossEye', [1, 0.8, 0.3], [1, 0.6, 0.15]),
    pin: mat(scene, 'bossPin', [0.85, 0.65, 0.4]),
    pinHandle: mat(scene, 'bossPinHandle', [0.6, 0.4, 0.22]),
    wave: mat(scene, 'bossWave', [1, 0.55, 0.2], [0.8, 0.35, 0.1]),
    smoke: mat(scene, 'bossSmoke', [0.25, 0.23, 0.22]),
  };
  M.wave.alpha = 0.6;
  M.wave.backFaceCulling = false;
  M.smoke.alpha = 0.5;

  // Shared meshes: pins and rings are instances, so many cost one draw call each.
  const pinSrc = MeshBuilder.CreateCylinder('bossPinSrc', { diameter: 0.35, height: 1.6, tessellation: 10 }, scene);
  pinSrc.rotation.z = Math.PI / 2;
  pinSrc.bakeCurrentTransformIntoVertices();
  pinSrc.material = M.pin;
  pinSrc.isVisible = false;
  pinSrc.isPickable = false;
  // A ring wall with radius 1, scaled out as the shockwave grows.
  const waveSrc = MeshBuilder.CreateCylinder('bossWaveSrc', { diameter: 2, height: 1, tessellation: 40, cap: 0 }, scene);
  waveSrc.material = M.wave;
  waveSrc.isVisible = false;
  waveSrc.isPickable = false;
  const smokeSrc = MeshBuilder.CreateSphere('bossSmokeSrc', { diameter: 1, segments: 6 }, scene);
  smokeSrc.material = M.smoke;
  smokeSrc.isVisible = false;
  smokeSrc.isPickable = false;

  let boss = null; // this level's boss, or null
  let colliders = [];
  const pins = [];
  const waves = [];
  const pendingWaves = []; // phase 2: a second ring after a delay

  function buildLook() {
    const root = new TransformNode('burntLoaf', scene);
    const [w, h] = B.size;
    const body = new TransformNode('burntLoafBody', scene);
    body.parent = root;
    // A huge loaf lying along its facing direction.
    const loaf = MeshBuilder.CreateCapsule('burntLoafMain', { radius: w * 0.42, height: w * 1.25, tessellation: 14 }, scene);
    loaf.rotation.x = Math.PI / 2;
    loaf.scaling.z = (h * 0.95) / (w * 0.84);
    loaf.position.y = h * 0.47;
    loaf.material = M.crust;
    loaf.parent = body;
    // Burnt top with glowing cracks.
    const top = MeshBuilder.CreateSphere('burntLoafTop', { diameter: w * 0.8, segments: 10 }, scene);
    top.scaling.set(1, 0.35, 1.4);
    top.position.y = h * 0.86;
    top.material = M.burnt;
    top.parent = body;
    const cracks = [];
    for (const [x, z, rot, len] of [
      [0, -0.9, 0.4, 1.4],
      [0.3, 0, -0.5, 1.6],
      [-0.25, 0.8, 0.3, 1.3],
      [0.5, 1.1, 1.2, 0.8],
    ]) {
      const c = MeshBuilder.CreateBox('burntLoafCrack', { width: 0.14, height: 0.08, depth: len }, scene);
      c.position.set(x, h * 0.99, z);
      c.rotation.y = rot;
      c.material = M.crack;
      c.parent = body;
      cracks.push(c);
    }
    // Glowing ember eyes in front.
    for (const x of [-0.55, 0.55]) {
      const e = MeshBuilder.CreateSphere('burntLoafEye', { diameter: 0.38, segments: 8 }, scene);
      e.position.set(x, h * 0.62, w * 0.98);
      e.material = M.eye;
      e.parent = body;
    }
    // The arm it throws with: a stubby crust lump that pulls back.
    const arm = MeshBuilder.CreateSphere('burntLoafArm', { diameter: 1, segments: 8 }, scene);
    arm.scaling.set(0.8, 0.8, 1.2);
    arm.position.set(w * 0.5, h * 0.55, 0.6);
    arm.material = M.crust;
    arm.parent = body;
    const smoke = [];
    for (let i = 0; i < SMOKE_PUFFS; i++) {
      const s = smokeSrc.createInstance('bossSmoke');
      s.isPickable = false;
      smoke.push({ mesh: s, t: i / SMOKE_PUFFS });
    }
    return { root, body, arm, cracks, smoke, meshes: [loaf, top, ...cracks] };
  }

  /** Build this level's boss (if it has a 'G'). */
  function setLevel(level, built) {
    clear();
    colliders = built.colliders;
    const t = level.things.find((x) => x.type === 'boss');
    if (!t) return;
    const pf = bossPlatform(level, t.col, t.row);
    const CS = level.cellSize ?? CONFIG.level.cellSize;
    const floorY = pf.height;
    const half = [B.size[0] / 2, B.size[1] / 2, B.size[2] / 2];
    const home = [(t.col + 0.5) * CS, floorY + half[1], -(t.row + 0.5) * CS];
    // Edge cells of the platform, where called Moldy Dough climb in.
    const edges = [];
    for (const k of pf.cells) {
      const c = k % level.width;
      const r = (k - c) / level.width;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => !pf.cells.has((r + dr) * level.width + (c + dc)));
      if (n) edges.push([(c + 0.5) * CS, floorY, -(r + 0.5) * CS]);
    }
    boss = {
      isBoss: true,
      look: buildLook(),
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
      attack: null, // { kind, time, windup }
      attackTimer: 1,
      contactTimer: 0,
      lastSummon: false,
      summoned: [],
      flash: 0,
      deadTime: 0,
    };
    sync();
  }

  function clear() {
    if (boss) {
      boss.look.root.dispose();
      for (const s of boss.look.smoke) s.mesh.dispose();
    }
    boss = null;
    clearShots();
  }

  function clearShots() {
    for (const p of pins) p.mesh.dispose();
    for (const w of waves) w.mesh.dispose();
    pins.length = 0;
    waves.length = 0;
    pendingWaves.length = 0;
  }

  /** Back to the start of the fight (you died): full health, phase 1, home. Stays dead once beaten. */
  function reset() {
    clearShots();
    if (!boss || boss.state === 'dead') return;
    boss.pos = [...boss.home];
    boss.health = B.health;
    boss.state = 'idle';
    boss.phase = 1;
    boss.frostTime = 0;
    boss.attack = null;
    boss.attackTimer = 1;
    boss.summoned = [];
    boss.lastSummon = false;
    boss.look.body.position.y = 0;
    boss.look.body.rotation.set(0, 0, 0);
    for (const c of boss.look.cracks) c.scaling.setAll(1);
    M.crack.emissiveColor.set(0.9, 0.35, 0.05);
    sync();
  }

  const cellKey = (x, z) => Math.floor(-z / boss.cs) * boss.width + Math.floor(x / boss.cs);
  const onPlatformXZ = (x, z) => boss.platform.cells.has(cellKey(x, z));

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
    hooks.onStart?.();
  }

  /** Damage from your guns. Before the fight it does nothing but start it. Returns damage dealt. */
  function damage(amount) {
    if (!boss || boss.state === 'dead') return 0;
    if (boss.state === 'idle') {
      start();
      return 0;
    }
    boss.health -= amount;
    boss.flash = 0.1;
    if (boss.phase === 1 && boss.health <= B.health * B.phase2.at) {
      boss.phase = 2;
      boss.flash = 0.6;
      M.crack.emissiveColor.set(1, 0.6, 0.1);
      for (const c of boss.look.cracks) c.scaling.set(1.8, 1.5, 1);
    }
    if (boss.health <= 0) {
      boss.health = 0;
      boss.state = 'dead';
      boss.attack = null;
      clearShots();
      hooks.onDefeated?.([boss.pos[0], boss.floorY + 0.5, boss.pos[2]]);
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
    const eye = [boss.pos[0], boss.pos[1] + boss.half[1] * 0.4, boss.pos[2]];
    const d = p.map((v, i) => v - eye[i]);
    const len = Math.hypot(...d);
    return raycast(eye, d.map((v) => v / len), colliders) > len - 0.3;
  }

  function throwPins(p) {
    const n = boss.phase === 2 ? B.phase2.pins : 1;
    const from = [boss.pos[0], boss.pos[1] + boss.half[1] * 0.3, boss.pos[2]];
    const d = p.map((v, i) => v - from[i]);
    const len = Math.hypot(...d) || 1;
    const yaw = Math.atan2(d[0], d[2]);
    const flat = Math.hypot(d[0], d[2]);
    const pitch = Math.atan2(d[1], flat);
    for (let i = 0; i < n; i++) {
      const a = yaw + ((i - (n - 1) / 2) * B.pin.fanAngle * Math.PI) / 180;
      const dir = [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch)];
      if (pins.length >= B.pin.pool) pins.shift().mesh.dispose();
      const mesh = pinSrc.createInstance('bossPin');
      mesh.isPickable = false;
      const start = from.map((v, k) => v + dir[k] * (boss.half[0] + 0.3));
      pins.push({ pos: start, dir, life: B.pin.lifetime, mesh, spin: 0 });
      void len;
    }
  }

  function addWave() {
    const mesh = waveSrc.createInstance('bossWave');
    mesh.isPickable = false;
    waves.push({ center: [boss.pos[0], boss.pos[2]], y: boss.floorY, r: boss.half[0], hit: false, mesh });
  }

  function summonDough(p) {
    const count = boss.phase === 2 ? B.phase2.summonCount : B.summon.count;
    const max = boss.phase === 2 ? B.phase2.summonMaxAlive : B.summon.maxAlive;
    boss.summoned = boss.summoned.filter((e) => !e.dead);
    // Edges far from you, so they climb in where you can see them coming.
    const spots = [...boss.edges].sort((a, b) => Math.hypot(b[0] - p[0], b[2] - p[2]) - Math.hypot(a[0] - p[0], a[2] - p[2]));
    for (let i = 0; i < count && boss.summoned.length < max; i++) {
      const s = spots[(i * 3) % Math.max(1, spots.length)];
      if (!s) break;
      const e = hooks.summon(s);
      if (e) boss.summoned.push(e);
    }
  }

  function pickAttack(player, onPlatform) {
    const p = player.state.position;
    const seen = canSee(p);
    if (!onPlatform) return seen ? 'pin' : null; // no safe sniping spot
    boss.summoned = boss.summoned.filter((e) => !e.dead);
    const max = boss.phase === 2 ? B.phase2.summonMaxAlive : B.summon.maxAlive;
    const r = Math.random();
    if (!boss.lastSummon && boss.summoned.length < max && r < 0.22) return 'summon';
    return r < 0.6 || !seen ? 'slam' : 'pin';
  }

  function tick(dt, player) {
    if (!boss) return;
    const p = player.state.position;
    const L = boss.look;
    // Smoke drifts up from its top all the time (even idle).
    for (const s of L.smoke) {
      s.t = (s.t + dt * 0.35) % 1;
      const k = s.t;
      s.mesh.setEnabled(boss.state !== 'dead');
      s.mesh.position.set(boss.pos[0] + Math.sin(k * 9 + s.t) * 0.6, boss.floorY + B.size[1] + k * 4, boss.pos[2] + Math.cos(k * 7) * 0.6);
      s.mesh.scaling.setAll(0.6 + k * 1.6);
    }
    tickPins(dt, player);
    tickWaves(dt, player);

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
        const kind = pickAttack(player, onPlatform);
        if (kind) {
          const windup = { pin: B.pin.windup, slam: B.slam.windup, summon: B.summon.windup }[kind];
          boss.attack = { kind, time: 0, windup };
          boss.lastSummon = kind === 'summon';
        } else boss.attackTimer = 0.3; // nothing to do from here: look again soon
      }
    }
    L.body.position.y = 0;
    L.body.rotation.x = 0;
    L.body.rotation.z = 0;
    L.arm.position.z = 0.6;
    if (boss.attack) {
      const a = boss.attack;
      a.time += dt;
      const k = Math.min(1, a.time / a.windup);
      if (a.kind === 'pin') L.arm.position.z = 0.6 - k * 1.6; // pulls back
      if (a.kind === 'slam') {
        L.body.position.y = k * 1.4; // rears up
        L.body.rotation.x = -k * 0.25;
      }
      if (a.kind === 'summon') L.body.rotation.z = Math.sin(a.time * 40) * 0.08; // shakes and roars
      if (a.time >= a.windup) {
        if (a.kind === 'pin') {
          // Off the platform: only if it still sees you.
          if (onPlatform || canSee(p)) throwPins([p[0], p[1], p[2]]);
        } else if (a.kind === 'slam') {
          addWave();
          if (boss.phase === 2) for (let i = 1; i < B.phase2.waves; i++) pendingWaves.push(B.slam.secondWaveDelay * i);
        } else summonDough(p);
        boss.attack = null;
        boss.attackTimer = interval;
      }
    }
    for (let i = pendingWaves.length - 1; i >= 0; i--) {
      pendingWaves[i] -= dt;
      if (pendingWaves[i] <= 0) {
        pendingWaves.splice(i, 1);
        addWave();
      }
    }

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
      m.overlayColor = new Color3(1, 1, 1);
      m.overlayAlpha = 0.7;
    }
    sync();
  }

  function tickPins(dt, player) {
    const p = player.state.position;
    for (let i = pins.length - 1; i >= 0; i--) {
      const pin = pins[i];
      const step = B.pin.speed * dt;
      const wall = raycast(pin.pos, pin.dir, colliders);
      for (let k = 0; k < 3; k++) pin.pos[k] += pin.dir[k] * step;
      pin.life -= dt;
      pin.spin += dt * 14;
      pin.mesh.position.set(...pin.pos);
      pin.mesh.rotation.set(pin.spin, Math.atan2(pin.dir[0], pin.dir[2]), 0);
      // Hit you? (distance from the pin to your box)
      let d2 = 0;
      for (let k = 0; k < 3; k++) {
        const d = Math.max(0, Math.abs(pin.pos[k] - p[k]) - player.half[k]);
        d2 += d * d;
      }
      let gone = pin.life <= 0 || wall < step;
      if (!gone && Math.sqrt(d2) < B.pin.radius) {
        hooks.hurtPlayer(B.pin.damage, [...pin.pos]);
        gone = true;
      }
      if (gone) {
        pin.mesh.dispose();
        pins.splice(i, 1);
      }
    }
  }

  function tickWaves(dt, player) {
    const p = player.state.position;
    const S = B.slam;
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.r += S.waveSpeed * dt;
      w.mesh.position.set(w.center[0], w.y + S.waveHeight / 2, w.center[1]);
      w.mesh.scaling.set(w.r, S.waveHeight, w.r);
      // Catches you if you're on the ground (not above the ring) as it passes.
      const d = Math.hypot(p[0] - w.center[0], p[2] - w.center[1]);
      const feet = player.feetY;
      if (!w.hit && Math.abs(d - w.r) < S.waveWidth / 2 + player.half[0] && feet < w.y + S.waveHeight && feet > w.y - 0.5) {
        w.hit = true;
        hooks.hurtPlayer(S.damage, [w.center[0], w.y, w.center[1]]);
        hooks.knockPlayer(0, S.bumpUp, 0);
      }
      if (w.r >= S.waveRange) {
        w.mesh.dispose();
        waves.splice(i, 1);
      }
    }
  }

  function sync() {
    const L = boss.look;
    L.root.position.set(boss.pos[0], boss.pos[1] - boss.half[1], boss.pos[2]);
    L.root.rotation.y = boss.yaw;
  }

  return {
    setLevel,
    reset,
    tick,
    damage,
    raycastBoss,
    clear,
    get boss() {
      return boss;
    },
    /** For the HUD: null when there's no fight on. */
    bar() {
      if (!boss || boss.state !== 'fight') return null;
      return { name: B.name, health: boss.health, max: B.health };
    },
    alive: () => Boolean(boss && boss.state !== 'dead'),
    /** Frosting Thrower hit: slows its walk for a moment (only during the fight). */
    frost(time) {
      if (boss && boss.state === 'fight') boss.frostTime = time;
    },
    pins,
    waves,
  };
}
