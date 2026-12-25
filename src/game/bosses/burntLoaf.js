import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
import { CONFIG } from '../../config.js';
import { raycast } from '../../physics/collision.js';
import { bossMat } from './bossMat.js';
import { buildBossModel, bossFace } from './bossModel.js';
import { lookMaterial } from '../looks/build.js';
import { getGraphics } from '../../input/settings.js';

const B = CONFIG.boss;
const SMOKE_PUFFS = 6;
const PI = Math.PI;
const [BW, BH] = B.size;

// The Models look: a huge charred loaf with glowing orange cracks, big angry
// eyes and mouth, and its arm. The cracks, eyes and mouth stay on the boss's
// own glowing materials, so phase 2 still lights them up.
const CRACKS = [
  [0, -0.9, 0.4, 1.4],
  [0.3, 0, -0.5, 1.6],
  [-0.25, 0.8, 0.3, 1.3],
  [0.5, 1.1, 1.2, 0.8],
];
const MODEL = {
  colors: { crust: [0.24, 0.13, 0.07], char: [0.09, 0.06, 0.04], burnt: [0.13, 0.08, 0.05], brow: [0.05, 0.03, 0.02], ash: [0.35, 0.32, 0.3] },
  nodes: { arm: { pos: [BW * 0.5, BH * 0.55, 0.6] } },
  parts: [
    // A huge loaf lying along its facing direction (the same size as the simple look).
    { shape: 'capsule', size: [BW * 0.42, BW * 1.25], scale: [1, 1, (BH * 0.95) / (BW * 0.84)], rot: [PI / 2, 0, 0], pos: [0, BH * 0.47, 0], slot: 'crust', tess: 18 },
    // A burnt top, and charred patches down its sides.
    { shape: 'sphere', size: [BW * 0.8, BW * 0.28, BW * 1.12], pos: [0, BH * 0.86, 0], slot: 'burnt', tess: 16 },
    ...[
      // (only along its straight middle: z within ±0.8)
      [1, 0.45, -0.5, 1.1],
      [1, 0.7, 0.5, 0.8],
      [-1, 0.5, -0.3, 1.1],
      [-1, 0.75, 0.5, 0.7],
      [1, 0.28, 0.4, 0.6],
      [-1, 0.25, 0.4, 0.6],
    ].map(([side, y, z, d]) => {
      // On the loaf's curved side at that height (its half-height is BH * 0.475).
      const k = (BH * y - BH * 0.47) / (BH * 0.475);
      const x = BW * 0.41 * Math.sqrt(Math.max(0, 1 - k * k));
      return { shape: 'sphere', size: [0.16, d * 0.8, d], pos: [side * x, BH * y, z], slot: 'char', tess: 8 };
    }),
    // Ash flecks on top.
    ...[
      [0.6, -0.4],
      [-0.5, 0.3],
      [0.1, 1.2],
      [-0.2, -1.4],
    ].map(([x, z]) => ({ shape: 'sphere', size: [0.22, 0.08, 0.22], pos: [x, BH * 0.97, z], slot: 'ash', tess: 6 })),
    // The glowing cracks (each its own mesh: phase 2 makes them bigger).
    ...CRACKS.map(([x, z, rot, len]) => ({ shape: 'box', size: [0.14, 0.08, len], pos: [x, BH * 0.99, z], rot: [0, rot, 0], mat: 'crack', alone: 'cracks' })),
    // A glowing crack down each side, too.
    ...[1, -1].map((side) => ({ shape: 'box', size: [0.06, 0.9, 0.12], pos: [side * BW * 0.41, BH * 0.5, 0.3 * side], rot: [0.5 * side, 0, 0], mat: 'crack', alone: 'cracks' })),
    // Big angry ember eyes and a glowing mouth on its front end.
    ...[-0.62, 0.62].map((x) => ({ shape: 'sphere', size: [0.62, 0.52, 0.3], pos: [x, BH * 0.64, 2.36], mat: 'eye', tess: 10 })),
    ...bossFace({ at: [0, BH * 0.64, 2.42], s: 1.1, brow: 'ash', mouthMat: 'crack' }),
    // The arm it throws with: a stubby crust lump that pulls back.
    { shape: 'sphere', size: [0.85, 0.85, 1.25], slot: 'crust', node: 'arm', tess: 10 },
    { shape: 'sphere', size: [0.5, 0.35, 0.6], pos: [0.2, 0.25, 0.2], slot: 'char', node: 'arm', tess: 6 },
  ],
};

/**
 * The Burnt Loaf ('G'): rolling pins, ground slams with shockwaves you jump
 * over, and calling in Moldy Dough. Its attacks, look and shots; the shared
 * fight rules (platform, health, phase 2, walking, contact) are in boss.js.
 *
 * `core`: { hooks, colliders(), canSee(p) }.
 */
export function createBurntLoaf(scene, core) {
  const M = {
    crust: bossMat(scene, 'bossCrust', [0.2, 0.11, 0.06]),
    burnt: bossMat(scene, 'bossBurnt', [0.08, 0.05, 0.04]),
    crack: bossMat(scene, 'bossCrack', [1, 0.45, 0.1], [0.9, 0.35, 0.05]),
    eye: bossMat(scene, 'bossEye', [1, 0.8, 0.3], [1, 0.6, 0.15]),
    pin: bossMat(scene, 'bossPin', [0.85, 0.65, 0.4]),
    wave: bossMat(scene, 'bossWave', [1, 0.55, 0.2], [0.8, 0.35, 0.1]),
    smoke: bossMat(scene, 'bossSmoke', [0.25, 0.23, 0.22]),
  };
  M.look = lookMaterial(scene); // the Models look's colors are baked in under this
  M.wave.alpha = 0.6;
  M.wave.backFaceCulling = false;
  M.smoke.alpha = 0.5;

  // Shared meshes: pins and rings are instances, so many cost one draw call each.
  const hidden = (m, mat) => {
    m.material = mat;
    m.isVisible = false;
    m.isPickable = false;
    return m;
  };
  const pinSrc = MeshBuilder.CreateCylinder('bossPinSrc', { diameter: 0.35, height: 1.6, tessellation: 10 }, scene);
  pinSrc.rotation.z = Math.PI / 2;
  pinSrc.bakeCurrentTransformIntoVertices();
  hidden(pinSrc, M.pin);
  // A ring wall with radius 1, scaled out as the shockwave grows.
  const waveSrc = hidden(MeshBuilder.CreateCylinder('bossWaveSrc', { diameter: 2, height: 1, tessellation: 40, cap: 0 }, scene), M.wave);
  const smokeSrc = hidden(MeshBuilder.CreateSphere('bossSmokeSrc', { diameter: 1, segments: 6 }, scene), M.smoke);

  const pins = [];
  const waves = [];
  const pendingWaves = []; // phase 2: more rings after a delay

  /** The look for the Graphics setting: Models, or the simple shapes if Simple (or a model fails). */
  function buildLook() {
    if (getGraphics() === 'models') {
      try {
        return buildModel();
      } catch (err) {
        console.warn("Doughm: the Burnt Loaf's model didn't build, so it uses the simple look.", err);
      }
    }
    return buildSimple();
  }

  function addSmoke() {
    const smoke = [];
    for (let i = 0; i < SMOKE_PUFFS; i++) {
      const s = smokeSrc.createInstance('bossSmoke');
      s.isPickable = false;
      smoke.push({ mesh: s, t: i / SMOKE_PUFFS });
    }
    return smoke;
  }

  function buildModel() {
    const root = new TransformNode('burntLoaf', scene);
    const body = new TransformNode('burntLoafBody', scene);
    body.parent = root;
    let made;
    try {
      made = buildBossModel(scene, 'burntLoaf', MODEL, body, M);
    } catch (err) {
      root.dispose();
      throw err;
    }
    const smoke = addSmoke();
    return { look: 'models', root, body, arm: made.nodes.arm, cracks: made.alone.cracks, smoke, meshes: made.meshes, dispose: () => smoke.forEach((s) => s.mesh.dispose()) };
  }

  function buildSimple() {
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
    for (const [x, z, rot, len] of CRACKS) {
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
    const smoke = addSmoke();
    return { look: 'simple', root, body, arm, cracks, smoke, meshes: [loaf, top, ...cracks], dispose: () => smoke.forEach((s) => s.mesh.dispose()) };
  }

  function clearShots() {
    for (const p of pins) p.mesh.dispose();
    for (const w of waves) w.mesh.dispose();
    pins.length = 0;
    waves.length = 0;
    pendingWaves.length = 0;
  }

  function throwPins(boss, p) {
    const n = boss.phase === 2 ? B.phase2.pins : 1;
    const from = [boss.pos[0], boss.pos[1] + boss.half[1] * 0.3, boss.pos[2]];
    const d = p.map((v, i) => v - from[i]);
    const yaw = Math.atan2(d[0], d[2]);
    const pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]));
    for (let i = 0; i < n; i++) {
      const a = yaw + ((i - (n - 1) / 2) * B.pin.fanAngle * Math.PI) / 180;
      const dir = [Math.sin(a) * Math.cos(pitch), Math.sin(pitch), Math.cos(a) * Math.cos(pitch)];
      if (pins.length >= B.pin.pool) pins.shift().mesh.dispose();
      const mesh = pinSrc.createInstance('bossPin');
      mesh.isPickable = false;
      const start = from.map((v, k) => v + dir[k] * (boss.half[0] + 0.3));
      pins.push({ pos: start, dir, life: B.pin.lifetime, mesh, spin: 0 });
    }
  }

  function addWave(boss) {
    const mesh = waveSrc.createInstance('bossWave');
    mesh.isPickable = false;
    waves.push({ center: [boss.pos[0], boss.pos[2]], y: boss.floorY, r: boss.half[0], hit: false, mesh });
  }

  function summonDough(boss, p) {
    const count = boss.phase === 2 ? B.phase2.summonCount : B.summon.count;
    const max = boss.phase === 2 ? B.phase2.summonMaxAlive : B.summon.maxAlive;
    boss.summoned = boss.summoned.filter((e) => !e.dead);
    // Edges far from you, so they climb in where you can see them coming.
    const spots = [...boss.edges].sort((a, b) => Math.hypot(b[0] - p[0], b[2] - p[2]) - Math.hypot(a[0] - p[0], a[2] - p[2]));
    for (let i = 0; i < count && boss.summoned.length < max; i++) {
      const s = spots[(i * 3) % Math.max(1, spots.length)];
      if (!s) break;
      const e = core.hooks.summon(s, 'moldyDough');
      if (e) boss.summoned.push(e);
    }
  }

  function tickPins(dt, player) {
    const p = player.state.position;
    for (let i = pins.length - 1; i >= 0; i--) {
      const pin = pins[i];
      const step = B.pin.speed * dt;
      const wall = raycast(pin.pos, pin.dir, core.colliders());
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
        core.hooks.hurtPlayer(B.pin.damage, [...pin.pos]);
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
        core.hooks.hurtPlayer(S.damage, [w.center[0], w.y, w.center[1]]);
        core.hooks.knockPlayer(0, S.bumpUp, 0);
      }
      if (w.r >= S.waveRange) {
        w.mesh.dispose();
        waves.splice(i, 1);
      }
    }
  }

  return {
    cfg: B,
    buildLook,
    windups: { pin: B.pin.windup, slam: B.slam.windup, summon: B.summon.windup },
    pickAttack(boss, player, onPlatform, seen) {
      if (!onPlatform) return seen ? 'pin' : null; // no safe sniping spot
      boss.summoned = boss.summoned.filter((e) => !e.dead);
      const max = boss.phase === 2 ? B.phase2.summonMaxAlive : B.summon.maxAlive;
      const r = Math.random();
      if (!boss.lastSummon && boss.summoned.length < max && r < 0.22) return 'summon';
      return r < 0.6 || !seen ? 'slam' : 'pin';
    },
    /** The warning pose while an attack winds up (k: 0 to 1). */
    pose(boss, a, k) {
      const L = boss.look;
      L.body.position.y = 0;
      L.body.rotation.set(0, 0, 0);
      L.arm.position.z = 0.6;
      if (!a) return;
      if (a.kind === 'pin') L.arm.position.z = 0.6 - k * 1.6; // pulls back
      if (a.kind === 'slam') {
        L.body.position.y = k * 1.4; // rears up
        L.body.rotation.x = -k * 0.25;
      }
      if (a.kind === 'summon') L.body.rotation.z = Math.sin(a.time * 40) * 0.08; // shakes and roars
    },
    fire(boss, a, p, onPlatform) {
      if (a.kind === 'pin') {
        // Off the platform: only if it still sees you.
        if (onPlatform || core.canSee(p)) throwPins(boss, [p[0], p[1], p[2]]);
      } else if (a.kind === 'slam') {
        addWave(boss);
        if (boss.phase === 2) for (let i = 1; i < B.phase2.waves; i++) pendingWaves.push(B.slam.secondWaveDelay * i);
      } else summonDough(boss, p);
    },
    /** Every frame, fight or not: smoke, shots and waves. */
    tick(dt, boss, player) {
      for (const s of boss.look.smoke) {
        s.t = (s.t + dt * 0.35) % 1;
        const k = s.t;
        s.mesh.setEnabled(boss.state !== 'dead');
        s.mesh.position.set(boss.pos[0] + Math.sin(k * 9 + s.t) * 0.6, boss.floorY + B.size[1] + k * 4, boss.pos[2] + Math.cos(k * 7) * 0.6);
        s.mesh.scaling.setAll(0.6 + k * 1.6);
      }
      tickPins(dt, player);
      tickWaves(dt, player);
      for (let i = pendingWaves.length - 1; i >= 0; i--) {
        pendingWaves[i] -= dt;
        if (pendingWaves[i] <= 0) {
          pendingWaves.splice(i, 1);
          addWave(boss);
        }
      }
    },
    onPhase2(boss) {
      M.crack.emissiveColor.set(1, 0.6, 0.1);
      for (const c of boss.look.cracks) c.scaling.set(1.8, 1.5, 1);
    },
    onReset(boss) {
      for (const c of boss.look.cracks) c.scaling.setAll(1);
      M.crack.emissiveColor.set(0.9, 0.35, 0.05);
    },
    clearShots,
    pins,
    waves,
  };
}
