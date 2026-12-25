import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
import { CONFIG } from '../../config.js';
import { raycast } from '../../physics/collision.js';
import { bossMat } from './bossMat.js';
import { buildBossModel, bossFace } from './bossModel.js';
import { lookMaterial } from '../looks/build.js';
import { getGraphics } from '../../input/settings.js';

const F = CONFIG.fruitcake;
const MIST_PUFFS = 6;
const GRAVITY = 20; // m/s² for the thrown chunks (just how the arc looks)
const [FW, FH] = F.size;

// The Models look: a fruitcake block with candied fruit, an icing top with
// icicle drips, a frosty blue tint and angry eyes. The icing, drips and eyes
// stay on the boss's own glowing materials, so phase 2 still lights them up.
const FRUIT = [
  [0.5, 0.25, 0.58], [-0.4, 0.45, 0.58], [0.3, 0.12, 0.58], // (in front: clear of its face)
  [-0.2, 0.2, -0.58], [0.35, 0.5, -0.58], // (on its back)
  [0.48, 0.3, 0.1], [0.48, 0.55, -0.3], [-0.48, 0.35, 0.25], [-0.48, 0.6, -0.15], [0.48, 0.15, -0.45],
];
const FRUIT_SLOTS = ['cherry', 'green', 'orange'];
const DRIPS = Array.from({ length: 10 }, (_, k) => {
  const side = k % 4;
  const t = (Math.floor(k / 4) + 0.5) / 3 - 0.5;
  const x = side < 2 ? (side ? 1 : -1) * FW * 0.5 : t * FW * 0.9;
  const z = side < 2 ? t * FW * 1.1 : (side === 2 ? 1 : -1) * FW * 0.6;
  return [x, z, 0.4 + (k % 3) * 0.2];
});
const MODEL = {
  colors: {
    cake: [0.3, 0.17, 0.12],
    crumb: [0.42, 0.26, 0.17],
    frost: [0.72, 0.86, 0.98],
    cherry: [0.85, 0.12, 0.15],
    green: [0.25, 0.75, 0.25],
    orange: [1, 0.65, 0.1],
    brow: [0.12, 0.2, 0.36],
    mouth: [0.1, 0.12, 0.25],
  },
  nodes: { arm: { pos: [FW * 0.55, FH * 0.5, 0.4] } },
  parts: [
    // A big dark block of fruitcake (the same size as the simple look)...
    { shape: 'box', size: [FW * 0.95, FH * 0.72, FW * 1.15], pos: [0, FH * 0.36, 0], slot: 'cake' },
    // ...with crumbly edges and a frosty blue tint creeping up its sides...
    ...[1, -1].map((side) => ({ shape: 'box', size: [0.06, FH * 0.3, FW * 1.1], pos: [side * FW * 0.48, FH * 0.15, 0], slot: 'frost' })),
    ...[1, -1].map((side) => ({ shape: 'box', size: [FW * 0.9, FH * 0.3, 0.06], pos: [0, FH * 0.15, side * FW * 0.58], slot: 'frost' })),
    ...[
      [0.48, 0.42, 0.3],
      [-0.48, 0.2, -0.35],
      [0.48, 0.12, -0.15],
    ].map(([x, y, z]) => ({ shape: 'sphere', size: [0.12, 0.3, 0.3], pos: [x * FW, y * FH, z * FW], slot: 'crumb', tess: 6 })),
    // ...studded with candied fruit on every side...
    ...FRUIT.map(([x, y, z], i) => ({ shape: 'box', size: [0.42, 0.42, 0.42], pos: [x * FW * 0.98, y * FH, z * FW * 1.17], rot: [(i + 1) * 0.7, (i + 1) * 1.1, 0], slot: FRUIT_SLOTS[i % 3] })),
    // ...a thick frozen icing top that runs over the edges...
    { shape: 'box', size: [FW * 1.02, FH * 0.16, FW * 1.22], pos: [0, FH * 0.78, 0], mat: 'icing' },
    ...DRIPS.map(([x, z]) => ({ shape: 'sphere', size: [0.42, 0.36, 0.42], pos: [x, FH * 0.7, z], mat: 'icing', tess: 8 })),
    // ...dripping icicles (each its own mesh: phase 2 makes them longer).
    ...DRIPS.map(([x, z, len]) => ({ shape: 'cylinder', size: [0, len, 0.26], pos: [x, FH * 0.68 - len / 2, z], mat: 'ice', alone: 'drips', tess: 6 })),
    // Angry icy eyes and a frown.
    ...[-0.62, 0.62].map((x) => ({ shape: 'sphere', size: [0.52, 0.46, 0.2], pos: [x, FH * 0.55, FW * 0.58], mat: 'eye', tess: 10 })),
    ...bossFace({ at: [0, FH * 0.55, FW * 0.585], s: 1.0 }),
    // The arm it throws with: a chunk of cake that pulls back and up.
    { shape: 'box', size: [0.9, 0.9, 1.3], slot: 'cake', node: 'arm' },
    { shape: 'box', size: [0.3, 0.3, 0.3], pos: [0.3, 0.3, 0.55], rot: [0.5, 0.6, 0], slot: 'cherry', node: 'arm' },
    { shape: 'box', size: [0.94, 0.14, 1.34], pos: [0, 0.45, 0], slot: 'frost', node: 'arm' },
  ],
};

/**
 * The Frozen Fruitcake ('K'), World 2's boss. Heavy and slow. Every attack
 * has a warning:
 *   lob     it pulls its arm back, then throws icy fruit chunks in an arc at
 *           where you'll be. A glowing marker on the floor shows where each
 *           one lands, from the throw until it shatters.
 *   slam    it rears up while a frosty ring spreads across its platform, then
 *           slams and leaves frost patches that slow you while you're in them.
 *   summon  it shakes and calls a Sprinkle Swarm (one swarm at a time).
 * At half health: faster, three chunks per throw and more slams.
 *
 * `core`: { hooks, colliders(), canSee(p), onPlatformXZ(x, z) }.
 */
export function createFruitcake(scene, core) {
  const M = {
    cake: bossMat(scene, 'cakeBody', [0.32, 0.17, 0.1]),
    icing: bossMat(scene, 'cakeIcing', [0.93, 0.97, 1], [0.35, 0.42, 0.5]),
    ice: bossMat(scene, 'cakeIce', [0.7, 0.9, 1], [0.3, 0.45, 0.6]),
    eye: bossMat(scene, 'cakeEye', [0.6, 0.9, 1], [0.4, 0.8, 1]),
    fruit: [
      bossMat(scene, 'cakeCherry', [0.85, 0.12, 0.15], [0.25, 0.02, 0.03]),
      bossMat(scene, 'cakeGreen', [0.25, 0.75, 0.25], [0.05, 0.2, 0.05]),
      bossMat(scene, 'cakeOrange', [1, 0.65, 0.1], [0.3, 0.15, 0.02]),
    ],
    chunk: bossMat(scene, 'cakeChunk', [0.45, 0.25, 0.18], [0.12, 0.08, 0.1]),
    marker: bossMat(scene, 'cakeMarker', [0.4, 0.85, 1], [0.35, 0.75, 1]),
    ring: bossMat(scene, 'cakeRing', [0.3, 0.75, 1], [0.25, 0.65, 1]),
    patch: bossMat(scene, 'cakePatch', [0.2, 0.55, 0.95], [0.05, 0.3, 0.7]),
    mist: bossMat(scene, 'cakeMist', [0.9, 0.96, 1], [0.5, 0.6, 0.7]),
  };
  M.look = lookMaterial(scene); // the Models look's colors are baked in under this
  M.marker.alpha = 0.7;
  M.ring.alpha = 0.85;
  M.patch.alpha = 0.8;
  M.mist.alpha = 0.4;
  M.marker.backFaceCulling = false;

  const hidden = (m, mat) => {
    m.material = mat;
    m.isVisible = false;
    m.isPickable = false;
    return m;
  };
  // Shared meshes: chunks, markers and patches are instances (one draw call each kind).
  const chunkSrc = hidden(MeshBuilder.CreateBox('cakeChunkSrc', { size: 0.8 }, scene), M.chunk);
  const markerSrc = hidden(MeshBuilder.CreateTorus('cakeMarkerSrc', { diameter: 2, thickness: 0.18, tessellation: 28 }, scene), M.marker);
  const markerDotSrc = hidden(MeshBuilder.CreateCylinder('cakeMarkerDotSrc', { diameter: 0.5, height: 0.04, tessellation: 12 }, scene), M.marker);
  const ringSrc = hidden(MeshBuilder.CreateTorus('cakeRingSrc', { diameter: 2, thickness: 0.14, tessellation: 48 }, scene), M.ring);
  const patchSrc = hidden(MeshBuilder.CreateCylinder('cakePatchSrc', { diameter: 2, height: 0.05, tessellation: 18 }, scene), M.patch);
  const mistSrc = hidden(MeshBuilder.CreateSphere('cakeMistSrc', { diameter: 1, segments: 6 }, scene), M.mist);

  const chunks = []; // { pos, vel, land: [x, y, z], mesh, marker, dot }
  const patches = []; // { x, y, z, life, mesh }
  let ring = null; // the slam's warning ring

  /** The look for the Graphics setting: Models, or the simple shapes if Simple (or a model fails). */
  function buildLook() {
    if (getGraphics() === 'models') {
      try {
        return buildModel();
      } catch (err) {
        console.warn("Doughm: the Frozen Fruitcake's model didn't build, so it uses the simple look.", err);
      }
    }
    return buildSimple();
  }

  function addMist() {
    const mist = [];
    for (let k = 0; k < MIST_PUFFS; k++) {
      const s = mistSrc.createInstance('cakeMist');
      s.isPickable = false;
      mist.push({ mesh: s, t: k / MIST_PUFFS });
    }
    return mist;
  }

  function buildModel() {
    const root = new TransformNode('frozenFruitcake', scene);
    const body = new TransformNode('fruitcakeBody', scene);
    body.parent = root;
    let made;
    try {
      made = buildBossModel(scene, 'fruitcake', MODEL, body, M);
    } catch (err) {
      root.dispose();
      throw err;
    }
    const mist = addMist();
    return { look: 'models', root, body, arm: made.nodes.arm, drips: made.alone.drips, mist, meshes: made.meshes, dispose: () => mist.forEach((s) => s.mesh.dispose()) };
  }

  function buildSimple() {
    const root = new TransformNode('frozenFruitcake', scene);
    const [w, h] = F.size;
    const body = new TransformNode('fruitcakeBody', scene);
    body.parent = root;
    const meshes = [];
    const add = (mesh, mat, parent = body) => {
      mesh.material = mat;
      mesh.parent = parent;
      meshes.push(mesh);
      return mesh;
    };
    // A big dark loaf of fruitcake...
    const cake = add(MeshBuilder.CreateBox('fruitcakeMain', { width: w * 0.95, height: h * 0.72, depth: w * 1.15 }, scene), M.cake);
    cake.position.y = h * 0.36;
    // ...studded with candied fruit on every side...
    let i = 0;
    for (const [x, y, z] of [
      [0.5, 0.25, 0.58], [-0.4, 0.45, 0.58], [0.1, 0.6, 0.58], [-0.2, 0.2, -0.58], [0.35, 0.5, -0.58],
      [0.48, 0.3, 0.1], [0.48, 0.55, -0.3], [-0.48, 0.35, 0.25], [-0.48, 0.6, -0.15], [0.48, 0.15, -0.45],
    ]) {
      const f = add(MeshBuilder.CreateBox('fruitcakeFruit', { size: 0.42 }, scene), M.fruit[i++ % 3]);
      f.position.set(x * w * 0.98, y * h, z * w * 1.17);
      f.rotation.set(i * 0.7, i * 1.1, 0);
    }
    // ...with a thick frozen icing top, dripping icicles.
    const icing = add(MeshBuilder.CreateBox('fruitcakeIcing', { width: w * 1.02, height: h * 0.16, depth: w * 1.22 }, scene), M.icing);
    icing.position.y = h * 0.78;
    const drips = [];
    for (let k = 0; k < 10; k++) {
      const side = k % 4;
      const t = (Math.floor(k / 4) + 0.5) / 3 - 0.5;
      const x = side < 2 ? (side ? 1 : -1) * w * 0.5 : t * w * 0.9;
      const z = side < 2 ? t * w * 1.1 : (side === 2 ? 1 : -1) * w * 0.6;
      const len = 0.5 + (k % 3) * 0.2;
      const d = add(MeshBuilder.CreateCylinder('fruitcakeDrip', { diameterTop: 0.28, diameterBottom: 0, height: len, tessellation: 6 }, scene), M.ice);
      d.position.set(x, h * 0.7 - len / 2, z);
      drips.push(d);
    }
    // Icy glowing eyes in front.
    for (const x of [-0.6, 0.6]) {
      const e = add(MeshBuilder.CreateSphere('fruitcakeEye', { diameter: 0.42, segments: 8 }, scene), M.eye);
      e.position.set(x, h * 0.55, w * 0.58);
    }
    // The arm it throws with: a chunk of cake that pulls back and up.
    const arm = add(MeshBuilder.CreateBox('fruitcakeArm', { width: 0.9, height: 0.9, depth: 1.3 }, scene), M.cake);
    arm.position.set(w * 0.55, h * 0.5, 0.4);
    const mist = addMist();
    return { look: 'simple', root, body, arm, drips, mist, meshes, dispose: () => mist.forEach((s) => s.mesh.dispose()) };
  }

  function clearShots() {
    for (const c of chunks) disposeChunk(c);
    for (const p of patches) p.mesh.dispose();
    chunks.length = 0;
    patches.length = 0;
    ring?.dispose();
    ring = null;
  }

  function disposeChunk(c) {
    c.mesh.dispose();
    c.marker.dispose();
    c.dot.dispose();
  }

  /** Floor height under (x, z), looking down from `fromY`. */
  function floorUnder(x, z, fromY) {
    const t = raycast([x, fromY, z], [0, -1, 0], core.colliders());
    return Number.isFinite(t) && t < 60 ? fromY - t : 0;
  }

  /** Throw chunks at where you'll be (your running, a bit ahead), with landing markers. */
  function lob(boss, player) {
    const L = F.lob;
    const p = player.state.position;
    const v = player.state.velocity;
    const T = L.flightTime;
    const aim = [p[0] + v[0] * T * L.lead, p[2] + v[2] * T * L.lead];
    const n = boss.phase === 2 ? F.phase2.chunks : L.chunks;
    const from = [boss.pos[0], boss.pos[1] + boss.half[1] * 0.6, boss.pos[2]];
    for (let i = 0; i < n; i++) {
      // The first lands on the aim spot, the others around it.
      const a = (i / Math.max(1, n - 1)) * Math.PI * 2 + boss.yaw;
      const r = i === 0 ? 0 : L.spread;
      const x = aim[0] + Math.sin(a) * r;
      const z = aim[1] + Math.cos(a) * r;
      const y = floorUnder(x, z, Math.max(p[1], boss.floorY) + 4);
      if (chunks.length >= L.pool) disposeChunk(chunks.shift());
      const vel = [(x - from[0]) / T, (y - from[1] + 0.5 * GRAVITY * T * T) / T, (z - from[2]) / T];
      const mesh = chunkSrc.createInstance('cakeChunk');
      mesh.isPickable = false;
      const marker = markerSrc.createInstance('cakeMarker');
      marker.isPickable = false;
      marker.position.set(x, y + 0.08, z);
      marker.scaling.set(L.radius, 1, L.radius);
      const dot = markerDotSrc.createInstance('cakeMarkerDot');
      dot.isPickable = false;
      dot.position.set(x, y + 0.04, z);
      chunks.push({ pos: [...from], vel, land: [x, y, z], life: T, mesh, marker, dot, spin: Math.random() * 6 });
    }
  }

  function tickChunks(dt, player) {
    const p = player.state.position;
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      c.life -= dt;
      c.vel[1] -= GRAVITY * dt;
      for (let k = 0; k < 3; k++) c.pos[k] += c.vel[k] * dt;
      c.spin += dt * 8;
      c.mesh.position.set(...c.pos);
      c.mesh.rotation.set(c.spin, c.spin * 0.7, 0);
      // The marker pulses faster as the chunk gets close.
      const k = 1 + 0.12 * Math.sin((F.lob.flightTime - c.life) * (10 + 20 * (1 - c.life / F.lob.flightTime)));
      c.marker.scaling.set(F.lob.radius * k, 1, F.lob.radius * k);
      if (c.life > 0) continue;
      // Shatter: hurts you if you're close to where it lands.
      const [x, y, z] = c.land;
      const flat = Math.hypot(p[0] - x, p[2] - z);
      if (flat < F.lob.radius + player.half[0] * 0.5 && player.feetY < y + 2 && player.feetY > y - 1) core.hooks.hurtPlayer(F.lob.damage, [x, y + 0.5, z]);
      core.hooks.shatter?.([x, y + 0.4, z]);
      disposeChunk(c);
      chunks.splice(i, 1);
    }
  }

  /** Frost patches on the platform, spread around the boss. */
  function slam(boss) {
    const S = F.slam;
    const n = boss.phase === 2 ? F.phase2.patches : S.patches;
    let placed = 0;
    for (let tries = 0; placed < n && tries < n * 8; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = boss.half[0] + 1 + Math.random() * (S.range - boss.half[0] - 1);
      const x = boss.pos[0] + Math.sin(a) * r;
      const z = boss.pos[2] + Math.cos(a) * r;
      if (!core.onPlatformXZ(x, z)) continue;
      if (patches.length >= S.maxPatches) patches.shift().mesh.dispose();
      const mesh = patchSrc.createInstance('cakePatch');
      mesh.isPickable = false;
      mesh.position.set(x, boss.floorY + 0.03, z);
      mesh.scaling.set(S.patchRadius, 1, S.patchRadius);
      patches.push({ x, y: boss.floorY, z, life: S.patchTime, mesh });
      placed++;
    }
  }

  function tickPatches(dt, player) {
    const p = player.state.position;
    let inside = false;
    for (let i = patches.length - 1; i >= 0; i--) {
      const pt = patches[i];
      pt.life -= dt;
      // Fades out over its last second.
      pt.mesh.scaling.set(F.slam.patchRadius * Math.min(1, pt.life + 0.3), 1, F.slam.patchRadius * Math.min(1, pt.life + 0.3));
      if (pt.life <= 0) {
        pt.mesh.dispose();
        patches.splice(i, 1);
        continue;
      }
      if (Math.hypot(p[0] - pt.x, p[2] - pt.z) < F.slam.patchRadius && Math.abs(player.feetY - pt.y) < 0.6) inside = true;
    }
    // Slows never stack: this is one of your slows, and the strongest wins.
    (player.state.slows ??= {}).frostPatch = inside ? F.slam.slow : 1;
  }

  function summonSwarm(boss, p) {
    boss.summoned = boss.summoned.filter((e) => !e.dead);
    if (boss.summoned.length) return;
    // The edge farthest from you, so you see them coming.
    const spot = [...boss.edges].sort((a, b) => Math.hypot(b[0] - p[0], b[2] - p[2]) - Math.hypot(a[0] - p[0], a[2] - p[2]))[0];
    if (!spot) return;
    const n = CONFIG.sprinkle.groupSize;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const e = core.hooks.summon([spot[0] + Math.cos(a) * 0.6, spot[1], spot[2] + Math.sin(a) * 0.6], 'sprinkle');
      if (e) boss.summoned.push(e);
    }
  }

  return {
    cfg: F,
    buildLook,
    windups: { lob: F.lob.windup, slam: F.slam.windup, summon: F.summon.windup },
    pickAttack(boss, player, onPlatform, seen) {
      if (!onPlatform) return seen ? 'lob' : null; // keeps lobbing at you if it can see you
      boss.summoned = boss.summoned.filter((e) => !e.dead);
      const r = Math.random();
      if (!boss.lastSummon && boss.summoned.length === 0 && r < F.summonChance) return 'summon';
      const slamChance = boss.phase === 2 ? F.phase2.slamChance : F.slamChance;
      return Math.random() < slamChance || !seen ? 'slam' : 'lob';
    },
    startAttack(boss, a) {
      if (a.kind !== 'slam') return;
      // The warning: a frosty ring spreading out over the platform.
      ring?.dispose();
      ring = ringSrc.createInstance('cakeRing');
      ring.isPickable = false;
      ring.position.set(boss.pos[0], boss.floorY + 0.1, boss.pos[2]);
    },
    /** The warning pose while an attack winds up (k: 0 to 1). */
    pose(boss, a, k) {
      const L = boss.look;
      L.body.position.y = 0;
      L.body.rotation.set(0, 0, 0);
      L.arm.position.set(F.size[0] * 0.55, F.size[1] * 0.5, 0.4);
      if (!a) {
        ring?.dispose();
        ring = null;
        return;
      }
      if (a.kind === 'lob') {
        L.arm.position.z = 0.4 - k * 1.4; // pulls back...
        L.arm.position.y = F.size[1] * (0.5 + 0.45 * k); // ...and up
      }
      if (a.kind === 'slam') {
        L.body.position.y = k * 1.6; // rears up
        L.body.rotation.x = -k * 0.2;
        if (ring) {
          const r = Math.max(0.5, k * F.slam.range);
          ring.scaling.set(r, 1, r);
          ring.position.set(boss.pos[0], boss.floorY + 0.1, boss.pos[2]);
        }
      }
      if (a.kind === 'summon') L.body.rotation.z = Math.sin(a.time * 40) * 0.08; // shakes
    },
    fire(boss, a, p, onPlatform, player) {
      if (a.kind === 'lob') {
        if (onPlatform || core.canSee(p)) lob(boss, player);
      } else if (a.kind === 'slam') slam(boss);
      else summonSwarm(boss, p);
    },
    /** Every frame, fight or not: mist, chunks and patches. */
    tick(dt, boss, player) {
      for (const s of boss.look.mist) {
        s.t = (s.t + dt * 0.3) % 1;
        const k = s.t;
        s.mesh.setEnabled(boss.state !== 'dead');
        s.mesh.position.set(boss.pos[0] + Math.sin(k * 9 + s.t) * 1.2, boss.floorY + F.size[1] * 0.8 - k * 1.5, boss.pos[2] + Math.cos(k * 7) * 1.2);
        s.mesh.scaling.setAll(0.8 + k * 1.4);
      }
      tickChunks(dt, player);
      tickPatches(dt, player);
    },
    onPhase2(boss) {
      M.eye.emissiveColor.set(0.7, 1, 1);
      M.icing.emissiveColor.set(0.5, 0.65, 0.8);
      for (const d of boss.look.drips) d.scaling.y = 1.6;
    },
    onReset(boss) {
      M.eye.emissiveColor.set(0.4, 0.8, 1);
      M.icing.emissiveColor.set(0.35, 0.42, 0.5);
      for (const d of boss.look.drips) d.scaling.y = 1;
    },
    clearShots,
    chunks,
    patches,
  };
}
