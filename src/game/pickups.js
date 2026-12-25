import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';
import { moveAxis } from '../physics/collision.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
import { makeCutter } from './cutters.js';
import { getGraphics, onChange as onSettingsChange } from '../input/settings.js';
import { partMesh, paint } from './looks/build.js';
import { PICKUP_RECIPES, PICKUP_MATS, XMAS_PICKUP_RECIPES, XMAS_PICKUP_MATS } from './looks/pickupRecipes.js';

const HALF = [0.2, 0.2, 0.2]; // pickup collision box, for bouncing off the level
const GRAVITY = 20;

/**
 * Things you walk over to collect: coins, healing donuts, ammo (and Secret Stash ammo), Cherry Bombs and
 * cookie-cutter keys (key_red, key_blue, key_yellow). They pop out of a
 * dead enemy, fall, settle, and spin. Meshes are pooled per kind.
 */
export function createPickups(scene) {
  let colliders = [];
  const gold = new StandardMaterial('coinMat', scene);
  gold.diffuseColor = new Color3(1, 0.78, 0.15);
  gold.emissiveColor = new Color3(0.45, 0.3, 0.02);
  gold.specularColor = new Color3(1, 0.9, 0.5);
  const frosting = new StandardMaterial('donutMat', scene);
  frosting.diffuseColor = new Color3(1, 0.5, 0.72);
  frosting.emissiveColor = new Color3(0.35, 0.12, 0.22);
  const tin = new StandardMaterial('ammoMat', scene);
  tin.diffuseColor = new Color3(0.35, 0.75, 0.95);
  tin.emissiveColor = new Color3(0.08, 0.25, 0.35);
  const lid = new StandardMaterial('ammoLidMat', scene);
  lid.diffuseColor = new Color3(1, 0.85, 0.3);
  lid.emissiveColor = new Color3(0.35, 0.25, 0.05);
  const cherry = new StandardMaterial('cherryPickupMat', scene);
  cherry.diffuseColor = new Color3(0.82, 0.06, 0.12);
  cherry.emissiveColor = new Color3(0.32, 0.02, 0.05);
  cherry.specularColor = new Color3(1, 0.85, 0.85);
  const stem = new StandardMaterial('cherryPickupStemMat', scene);
  stem.diffuseColor = new Color3(0.35, 0.45, 0.15);
  stem.emissiveColor = new Color3(0.1, 0.15, 0.03);

  /** A sprinkle tin (an ammo pickup): `lidMat` on top, `size` times the normal size. */
  function sprinkleTin(lidMat, size) {
    const can = MeshBuilder.CreateCylinder('ammo', { diameter: 0.34 * size, height: 0.32 * size, tessellation: 14 }, scene);
    can.material = tin;
    const top = MeshBuilder.CreateCylinder('ammoLid', { diameter: 0.38 * size, height: 0.07 * size, tessellation: 14 }, scene);
    top.position.y = 0.18 * size;
    top.material = lidMat;
    top.parent = can;
    top.isPickable = false;
    return can;
  }

  const kinds = {
    coin: {
      radius: CONFIG.coins.pickupRadius,
      make() {
        const m = MeshBuilder.CreateCylinder('coin', { diameter: 0.45, height: 0.07, tessellation: 16 }, scene);
        m.rotation.x = Math.PI / 2; // stand it on its edge
        m.bakeCurrentTransformIntoVertices();
        m.material = gold;
        return m;
      },
    },
    donut: {
      radius: CONFIG.donut.pickupRadius,
      make() {
        const m = MeshBuilder.CreateTorus('donut', { diameter: 0.45, thickness: 0.18, tessellation: 16 }, scene);
        m.rotation.x = Math.PI / 2.5;
        m.bakeCurrentTransformIntoVertices();
        m.material = frosting;
        return m;
      },
    },
    ammo: {
      radius: CONFIG.ammoPickup.pickupRadius,
      make: () => sprinkleTin(lid, 1), // a blue can with a yellow lid
    },
    stashAmmo: {
      radius: CONFIG.ammoPickup.pickupRadius,
      make: () => sprinkleTin(gold, 1.3), // a Secret Stash's big tin, gold lid: fills both guns
    },
    bomb: {
      radius: CONFIG.bomb.pickupRadius,
      make() {
        // A Cherry Bomb: a glazed cherry with its stem fuse (a bit bigger than a thrown one, so it stands out).
        const size = CONFIG.bomb.size * 1.25;
        const body = MeshBuilder.CreateSphere('bombPickup', { diameter: size, segments: 10 }, scene);
        body.material = cherry;
        const fuse = MeshBuilder.CreateCylinder('bombPickupStem', { diameter: size * 0.09, height: size * 0.75, tessellation: 6 }, scene);
        fuse.position.set(size * 0.08, size * 0.75, 0);
        fuse.rotation.z = -0.35;
        fuse.material = stem;
        fuse.parent = body;
        fuse.isPickable = false;
        return body;
      },
    },
  };
  // A Secret Stash's coin pile and gift box (the free upgrade).
  const ribbon = new StandardMaterial('giftRibbonMat', scene);
  ribbon.diffuseColor = new Color3(1, 0.85, 0.25);
  ribbon.emissiveColor = new Color3(0.4, 0.3, 0.05);
  const wrap = new StandardMaterial('giftWrapMat', scene);
  wrap.diffuseColor = new Color3(0.45, 0.75, 1);
  wrap.emissiveColor = new Color3(0.12, 0.25, 0.4);
  kinds.coinPile = {
    radius: CONFIG.secrets.pileRadius,
    make() {
      const base = MeshBuilder.CreateCylinder('coinPile', { diameter: 0.6, height: 0.08, tessellation: 16 }, scene);
      base.material = gold;
      [[0.05, 0.09, 0.02, 0.5], [-0.04, 0.17, 0.03, 0.42], [0.02, 0.25, -0.03, 0.34]].forEach(([x, y, z, d]) => {
        const c = MeshBuilder.CreateCylinder('coinPileLayer', { diameter: d, height: 0.08, tessellation: 16 }, scene);
        c.material = gold;
        c.position.set(x, y, z);
        c.parent = base;
        c.isPickable = false;
      });
      return base;
    },
  };
  kinds.gift = {
    radius: CONFIG.secrets.pileRadius,
    lift: 0.1,
    make() {
      const box = MeshBuilder.CreateBox('gift', { size: 0.45 }, scene);
      box.material = wrap;
      for (const [w, d] of [[0.47, 0.1], [0.1, 0.47]]) {
        const band = MeshBuilder.CreateBox('giftRibbon', { width: w, height: 0.47, depth: d }, scene);
        band.material = ribbon;
        band.parent = box;
        band.isPickable = false;
      }
      const bow = MeshBuilder.CreateTorus('giftBow', { diameter: 0.18, thickness: 0.06, tessellation: 10 }, scene);
      bow.material = ribbon;
      bow.position.y = 0.27;
      bow.rotation.x = Math.PI / 2;
      bow.parent = box;
      bow.isPickable = false;
      return box;
    },
  };

  // Keys: a cookie cutter standing up, spinning.
  for (const color of ['red', 'blue', 'yellow']) {
    kinds[`key_${color}`] = {
      radius: CONFIG.keys.pickupRadius,
      lift: CONFIG.keys.size / 2,
      make: () => makeCutter(scene, color, `key_${color}`, { size: CONFIG.keys.size, strip: 0.05, depth: 0.12 }),
    };
  }
  // --- The Models look (Step 22 part 2b) ---
  // Each kind's recipe is merged into one hidden template mesh per glow
  // material; a pickup is an instance of each (its parts hang off the first).
  const mats = { gold, frosting, tin, lid, cherry, stem, ribbon, wrap };
  // The simple look's colors, so a skin can tint them and the kitchen get them back.
  const simpleMats = Object.values(mats);
  const baseColors = new Map(simpleMats.map((m) => [m, [m.diffuseColor.asArray(), m.emissiveColor.asArray()]]));
  for (const [name, [d, e]] of Object.entries({ ...PICKUP_MATS, ...XMAS_PICKUP_MATS })) {
    const m = new StandardMaterial(`pickup_${name}`, scene);
    m.diffuseColor = new Color3(...d);
    m.emissiveColor = new Color3(...e);
    mats[name] = m;
  }
  const sprinkle = new StandardMaterial('pickup_sprinkle', scene); // vertex colors: each sprinkle its own color
  sprinkle.emissiveColor = new Color3(0.3, 0.3, 0.3);
  mats.sprinkle = sprinkle;
  const keyEdge = new StandardMaterial('keyEdgeMat', scene); // the keys' rolled metal edge
  keyEdge.diffuseColor = new Color3(0.85, 0.87, 0.9);
  keyEdge.emissiveColor = new Color3(0.3, 0.3, 0.32);
  keyEdge.specularColor = new Color3(1, 1, 1);
  keyEdge.backFaceCulling = false;

  let skin = 'kitchen'; // the world skin pickups wear (Santa's Toy Shop: 'christmas')
  let recipes = PICKUP_RECIPES;
  const templates = {}; // kind -> its template meshes
  const failed = new Set(); // kinds whose model wouldn't build: they use the simple look
  const forceFail = new Set(); // (tests: make a kind's model fail to build)
  function buildTemplates(kind) {
    const r = recipes[kind];
    const groups = new Map();
    const made = [];
    try {
      if (forceFail.has(kind)) throw new Error('forced to fail (test)');
      for (const p of r.parts) {
        const m = partMesh(scene, p);
        if (p.color) paint(m, p.color);
        if (!mats[p.mat]) throw new Error(`no material ${p.mat}`);
        if (!groups.has(p.mat)) groups.set(p.mat, []);
        groups.get(p.mat).push(m);
      }
      for (const [mat, parts] of groups) {
        const merged = parts.length === 1 ? parts[0] : Mesh.MergeMeshes(parts, true, true);
        merged.name = `${kind}Model_${mat}`;
        if (r.rot) {
          merged.rotation.set(...r.rot);
          merged.bakeCurrentTransformIntoVertices();
        }
        merged.material = mats[mat];
        merged.useVertexColors = mat === 'sprinkle';
        merged.isPickable = false;
        merged.isVisible = false; // only its instances show
        made.push(merged);
      }
      templates[kind] = made;
    } catch (err) {
      for (const m of made) m.dispose();
      for (const ps of groups.values()) for (const m of ps) if (!m.isDisposed()) m.dispose();
      failed.add(kind);
      console.warn(`Doughm: the ${kind} pickup model didn't build, so it uses the simple look.`, err);
    }
  }
  /** A key in Models: its colored cookie cutter with a rolled metal edge on the back. */
  function makeKeyModel(color) {
    const size = CONFIG.keys.size;
    const body = makeCutter(scene, color, `key_${color}`, { size, strip: 0.05, depth: 0.1 });
    // (one rolled edge, on the back, like a real cookie cutter: the front shows the key's color)
    for (const z of [-0.055]) {
      const edge = makeCutter(scene, color, `key_${color}`, { size, strip: 0.075, depth: 0.02 });
      edge.material = keyEdge;
      edge.position.z = z;
      edge.parent = body;
    }
    if (skin === 'christmas') {
      // Santa's Toy Shop: an ornament key, with a gold hanging loop on top.
      const loop = MeshBuilder.CreateTorus(`key_${color}`, { diameter: size * 0.25, thickness: 0.03, tessellation: 10 }, scene);
      loop.rotation.x = Math.PI / 2;
      loop.position.y = size * 0.55;
      loop.material = gold;
      loop.isPickable = false;
      loop.parent = body;
    }
    return body;
  }
  const isKey = (kind) => kind.startsWith('key_');
  /** Make one Models pickup, or null if its kind has no model (it then uses the simple look). */
  function makeModel(kind) {
    if (isKey(kind)) {
      if (forceFail.has(kind) || failed.has(kind)) return failed.add(kind), null;
      return makeKeyModel(kind.slice(4));
    }
    if (!recipes[kind] || failed.has(kind)) return null;
    if (!templates[kind]) buildTemplates(kind);
    const t = templates[kind];
    if (!t) return null;
    const [first, ...rest] = t;
    const root = first.createInstance(kind);
    root.isVisible = true;
    root.isPickable = false;
    for (const m of rest) {
      const part = m.createInstance(kind); // (same name as the pickup, so tests can tell pooled parts)
      part.isVisible = true;
      part.isPickable = false;
      part.parent = root;
    }
    return root;
  }
  const wantModels = () => getGraphics() === 'models';
  /** Build every Models template up front (so pickups appearing later don't add meshes). */
  function warm() {
    if (!wantModels()) return;
    for (const kind of Object.keys(recipes)) if (!templates[kind] && !failed.has(kind)) buildTemplates(kind);
  }
  warm();

  // Pools per look; a pickup remembers which look its mesh is.
  const pools = { simple: Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), models: Object.fromEntries(Object.keys(kinds).map((k) => [k, []])) };
  const live = [];
  /** A mesh for a pickup in the current look: from its pool, or new. */
  function take(kind) {
    if (wantModels()) {
      const m = pools.models[kind].pop() ?? makeModel(kind);
      if (m) return [m, 'models'];
    }
    return [pools.simple[kind].pop() ?? kinds[kind].make(), 'simple'];
  }
  /** Changing Graphics: swap every live pickup's mesh (keeping its spot, spin and timer), and empty the old look's pool. */
  function restyle() {
    warm();
    const want = wantModels() ? 'models' : 'simple';
    for (const p of live) {
      if (p.look === want) continue;
      const [mesh, look] = take(p.kind);
      if (look === p.look) {
        pools[look][p.kind].push(mesh);
        continue;
      }
      p.mesh.dispose();
      p.mesh = mesh;
      p.look = look;
      mesh.isPickable = false;
      mesh.setEnabled(true);
      place(p);
    }
    const old = want === 'models' ? 'simple' : 'models';
    for (const pool of Object.values(pools[old])) while (pool.length) pool.pop().dispose();
  }
  let lastGraphics = getGraphics();
  const stopListening = onSettingsChange(() => {
    if (getGraphics() === lastGraphics) return;
    lastGraphics = getGraphics();
    restyle();
  });

  /**
   * Add a pickup. Drops pop out (`pop: true`); placed ones from the map sit
   * still and carry the map `id` so the game can remember they were taken.
   */
  function spawn(kind, [x, y, z], { pop = true, id = null, spread = 1 } = {}) {
    const [mesh, look] = take(kind);
    mesh.isPickable = false;
    mesh.setEnabled(true);
    const a = Math.random() * Math.PI * 2;
    const s = pop ? CONFIG.coins.popSpeed * spread * (0.4 + Math.random() * 0.6) : 0;
    live.push({
      kind,
      id,
      mesh,
      look,
      pos: [x, y, z],
      vel: [Math.sin(a) * s, pop ? 4 + Math.random() * 2 : 0, Math.cos(a) * s],
      spin: Math.random() * Math.PI * 2,
      time: 0,
    });
  }

  /** Put a pickup's mesh where it is: bobbing and spinning. */
  function place(p) {
    p.mesh.position.set(p.pos[0], p.pos[1] + 0.15 + (kinds[p.kind].lift ?? 0) + Math.sin(p.time * 3) * 0.05, p.pos[2]);
    p.mesh.rotation.y = p.spin;
  }

  function free(i) {
    const [p] = live.splice(i, 1);
    p.mesh.setEnabled(false);
    pools[p.look][p.kind].push(p.mesh);
  }

  /**
   * Move pickups and collect the ones the player touches.
   * `canCollect(kind)` lets the game refuse (e.g. donuts at full health).
   * Returns what was collected this step: { coin, donut, ammo, bomb, ids } where ids are
   * the map ids of placed pickups taken.
   */
  function tick(dt, playerPos, playerHalf, canCollect) {
    const got = { coin: 0, donut: 0, ammo: 0, bomb: 0, ids: [] };
    for (const k in kinds) got[k] ??= 0;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      p.time += dt;
      // Fall and slide, then rest on whatever is below.
      p.vel[1] -= GRAVITY * dt;
      if (moveAxis(p.pos, HALF, 0, p.vel[0] * dt, colliders)) p.vel[0] = 0;
      if (moveAxis(p.pos, HALF, 2, p.vel[2] * dt, colliders)) p.vel[2] = 0;
      if (moveAxis(p.pos, HALF, 1, p.vel[1] * dt, colliders)) {
        p.vel[1] = 0;
        p.vel[0] *= 0.8;
        p.vel[2] *= 0.8;
      }
      p.spin += CONFIG.coins.spinSpeed * dt;
      place(p);

      // Collect when inside the player's box, widened by the pickup radius.
      const r = kinds[p.kind].radius;
      const near =
        Math.hypot(p.pos[0] - playerPos[0], p.pos[2] - playerPos[2]) < r &&
        Math.abs(p.pos[1] - playerPos[1]) < playerHalf[1] + 0.5;
      if (near && p.time > 0.3 && canCollect(p.kind)) {
        got[p.kind]++;
        if (p.id) got.ids.push(p.id);
        free(i);
      }
    }
    return got;
  }

  function clear() {
    while (live.length) free(live.length - 1);
  }

  /**
   * Wear a level's world skin (Santa's Toy Shop: chocolate coins, gingerbread
   * cookies, stockings, bauble bombs, present stacks, ornament keys). Same
   * sizes and collect ranges. The old skin's models are thrown away, and any
   * live pickup swaps its mesh on the spot.
   */
  function setTheme(theme) {
    const next = CONFIG.themes[theme]?.skinned ? theme : 'kitchen';
    if (next === skin) return;
    skin = next;
    recipes = next === 'christmas' ? XMAS_PICKUP_RECIPES : PICKUP_RECIPES;
    const tint = CONFIG.themes[next]?.pickupColors ?? {};
    for (const m of simpleMats) {
      const [d, e] = tint[m.name] ?? baseColors.get(m);
      m.diffuseColor.set(...d);
      m.emissiveColor.set(...e);
    }
    for (const p of live) {
      if (p.look !== 'models') continue;
      p.mesh.dispose();
      p.mesh = null;
    }
    for (const pool of Object.values(pools.models)) while (pool.length) pool.pop().dispose();
    for (const kind of Object.keys(templates)) {
      for (const m of templates[kind]) m.dispose();
      delete templates[kind];
    }
    failed.clear();
    warm();
    for (const p of live) {
      if (p.mesh) continue;
      const [mesh, look] = take(p.kind);
      p.mesh = mesh;
      p.look = look;
      mesh.isPickable = false;
      mesh.setEnabled(true);
      place(p);
    }
  }

  return {
    live,
    spawn,
    tick,
    clear,
    setColliders(c) {
      colliders = c;
    },
    restyle,
    setTheme,
    /** The skin pickups wear now (for tests). */
    get skin() {
      return skin;
    },
    /** The Models look's parts (for tests). */
    looks: { templates, failed, forceFail, pools },
    stopListening,
  };
}
