import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';
import { moveAxis, moveWithStep, raycast, raycastBox, slideOff, snapDown } from '../physics/collision.js';
import { applyKnock } from './hazards.js';
import { getGraphics, onChange as onSettingsChange } from '../input/settings.js';
import { buildTemplates, lookMaterial, placeModel } from './looks/build.js';
import { RECIPES } from './looks/recipes.js';
import { COLORS, customEnemyCfg } from './enemyRecipe.js';
import { enemyInfo } from './enemyInfo.js';
import { NO_SPLAT, motionState, squish, stepMotion, stepSplat } from './looks/motion.js';

const HIT_FLASH_TIME = 0.1;

/** An enemy's walking speed now: fridges, vents, snow and Frosting Thrower hits slow it; the strongest slow wins (they never stack). */
const speedOf = (e) => e.cfg.speed * Math.min(e.speedScale ?? 1, e.frostTime > 0 ? CONFIG.frost.slow : 1);
const YEAST_PALE = [0.97, 0.93, 0.82];
const YEAST_PINK = [1, 0.55, 0.55];
const LOAF_REAR = 0.55; // radians the Stale Loaf tilts back before a slam
const PRETZEL_GLOW = [1, 0.45, 0.05]; // the Pretzel Roller's glow as it coils
const POPCORN_YELLOW = [1, 0.86, 0.35];
const POPCORN_WHITE = [1, 1, 0.96];
const SHIELD_LIFT = 1.2; // radians the Waffle Guard's shield swings up before a swing

function mat(scene, name, color) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = new Color3(...color);
  m.specularColor = new Color3(0.08, 0.08, 0.08);
  return m;
}

/** Enemy types: config plus how to build their simple-shape look. */
function makeTypes(scene) {
  const dough = mat(scene, 'doughMat', [0.92, 0.83, 0.64]);
  const mold = mat(scene, 'moldMat', [0.35, 0.6, 0.25]);
  const crust = mat(scene, 'spitterMat', [0.8, 0.52, 0.22]);
  const dark = mat(scene, 'mouthMat', [0.2, 0.1, 0.06]);
  const loafCrust = mat(scene, 'loafMat', [0.55, 0.33, 0.14]);
  const loafScore = mat(scene, 'loafScoreMat', [0.86, 0.72, 0.5]);
  const puffMat = mat(scene, 'puffMat', [0.93, 0.78, 0.52]);
  const creamMat = mat(scene, 'creamMat', [1, 0.98, 0.94]);
  const sprinkleSrc = [
    [1, 0.35, 0.6],
    [0.3, 0.6, 1],
    [1, 0.85, 0.2],
    [0.4, 0.9, 0.4],
    [1, 1, 1],
  ].map((color, i) => {
    const m = mat(scene, `sprinkleMat${i}`, color);
    m.emissiveColor = new Color3(...color).scale(0.25);
    const src = MeshBuilder.CreateCapsule(`sprinkleSrc${i}`, { radius: 0.11, height: 0.42, tessellation: 6, capSubdivisions: 2 }, scene);
    src.rotation.z = Math.PI / 2;
    src.position.y = 0.12;
    src.bakeCurrentTransformIntoVertices();
    src.material = m;
    src.isVisible = false; // instances of a disabled mesh don't render, so hide it instead
    src.isPickable = false;
    return src;
  });
  const waffleMat = mat(scene, 'waffleMat', [0.88, 0.62, 0.26]);
  const waffleDark = mat(scene, 'waffleDarkMat', [0.62, 0.38, 0.12]);
  const guardMat = mat(scene, 'guardMat', [0.95, 0.85, 0.6]);
  const jarMat = mat(scene, 'jarMat', [0.85, 0.9, 0.92]);
  jarMat.alpha = 0.55;
  const starterMat = mat(scene, 'starterMat', [0.93, 0.89, 0.78]);
  const lidMat = mat(scene, 'lidMat', [0.55, 0.38, 0.2]);
  const saltMat = mat(scene, 'saltMat', [1, 1, 1]);
  // The lane a Pretzel Roller is about to roll down: an orange stripe on the floor.
  const laneMat = mat(scene, 'laneMat', [1, 0.5, 0.1]);
  laneMat.emissiveColor = new Color3(0.9, 0.4, 0.05);
  laneMat.alpha = 0.45;
  laneMat.disableLighting = true;
  const laneSrc = MeshBuilder.CreateGround('laneSrc', { width: 1, height: 1 }, scene);
  laneSrc.position.z = 0.5; // starts at the roller and runs forward
  laneSrc.bakeCurrentTransformIntoVertices();
  laneSrc.material = laneMat;
  laneSrc.isVisible = false;
  laneSrc.isPickable = false;
  const shadowMat = mat(scene, 'puffShadowMat', [0, 0, 0]);
  shadowMat.alpha = 0.35;
  const shadowSrc = MeshBuilder.CreateDisc('puffShadowSrc', { radius: 0.5, tessellation: 16 }, scene);
  shadowSrc.rotation.x = Math.PI / 2;
  shadowSrc.bakeCurrentTransformIntoVertices();
  shadowSrc.material = shadowMat;
  shadowSrc.isVisible = false;
  shadowSrc.isPickable = false;
  /** A flat floor marker shared by every enemy that uses it (each gets an instance). */
  const floorMark = (name, mesh, color, alpha) => {
    const m = mat(scene, `${name}Mat`, color);
    m.emissiveColor = new Color3(...color).scale(0.8);
    m.alpha = alpha;
    m.disableLighting = true;
    m.backFaceCulling = false;
    mesh.bakeCurrentTransformIntoVertices();
    mesh.material = m;
    mesh.isVisible = false;
    mesh.isPickable = false;
    return mesh;
  };
  // The Cinnamon Swirl's warning: a pale icing fan on the floor, 1 m long and
  // `arc` degrees wide, centered on +z (scaled to its reach).
  const SW = CONFIG.cinnamonSwirl;
  const arcRad = (SW.arc * Math.PI) / 180;
  const arcSrc = MeshBuilder.CreateDisc('icingArcSrc', { radius: 1, tessellation: 24, arc: SW.arc / 360 }, scene);
  arcSrc.rotation.z = Math.PI / 2 - arcRad / 2;
  arcSrc.bakeCurrentTransformIntoVertices();
  arcSrc.rotation.z = 0;
  arcSrc.rotation.x = Math.PI / 2;
  floorMark('icingArc', arcSrc, [1, 0.55, 0.15], 0.5); // caramel orange: shows on light and dark tiles
  // Landing rings: pink for a Scoop's lob, red for a Bouncer's landing (1 m across; scaled).
  const ringOf = (name, color) => {
    const r = MeshBuilder.CreateTorus(name, { diameter: 1, thickness: 0.08, tessellation: 28 }, scene);
    return floorMark(name, r, color, 0.85);
  };
  const scoopRingSrc = ringOf('scoopRingSrc', [1, 0.45, 0.7]);
  const snowRingSrc = ringOf('snowRingSrc', [0.45, 0.8, 1]); // the Toy Snowman's: pale blue
  const bounceRingSrc = ringOf('bounceRingSrc', [1, 0.15, 0.15]);
  // Fortune Cookie shards: one shared wedge, so a split costs almost nothing.
  const cookieMat = mat(scene, 'cookieMat', [0.93, 0.72, 0.38]);
  const shardSrc = MeshBuilder.CreateCylinder('shardSrc', { diameterTop: 0, diameterBottom: 0.6, height: 0.45, tessellation: 3 }, scene);
  shardSrc.position.y = 0.22;
  shardSrc.bakeCurrentTransformIntoVertices();
  shardSrc.material = cookieMat;
  shardSrc.isVisible = false;
  shardSrc.isPickable = false;
  const cinnamonMat = mat(scene, 'cinnamonMat', [0.62, 0.36, 0.18]);
  const icingMat = mat(scene, 'icingMat', [1, 0.97, 0.92]);
  const coneMat = mat(scene, 'coneMat', [0.85, 0.62, 0.32]);
  const scoopMat = mat(scene, 'scoopMat', [1, 0.72, 0.82]);
  // Step 25 toys.
  const mouseMat = mat(scene, 'mouseMat', [0.62, 0.62, 0.66]);
  const keyMat = mat(scene, 'windKeyMat', [0.95, 0.76, 0.25]);
  const snowMat = mat(scene, 'snowmanMat', [0.97, 0.98, 1]);
  const hatMat = mat(scene, 'hatMat', [0.1, 0.1, 0.12]);
  const carrotMat = mat(scene, 'carrotMat', [1, 0.5, 0.1]);
  const jellyMat = mat(scene, 'jellyMat', [0.95, 0.68, 0.38]);
  const jamMat = mat(scene, 'jamMat', [0.8, 0.1, 0.2]);
  const sugarMat = mat(scene, 'sugarMat', [1, 1, 1]);

  return {
    moldyDough: {
      cfg: CONFIG.moldyDough,
      build(root) {
        const [w, h] = CONFIG.moldyDough.size;
        const body = MeshBuilder.CreateSphere('dough', { diameter: w, segments: 10 }, scene);
        body.scaling.y = h / w;
        body.position.y = h / 2;
        body.material = dough;
        body.parent = root;
        // Mold spots
        for (const [x, y, z, d] of [
          [0.3, 0.8, 0.35, 0.3],
          [-0.35, 0.55, 0.3, 0.25],
          [0.05, 1.05, -0.2, 0.28],
          [-0.2, 0.35, -0.42, 0.22],
        ]) {
          const spot = MeshBuilder.CreateSphere('mold', { diameter: d, segments: 6 }, scene);
          spot.position.set(x, y, z);
          spot.material = mold;
          spot.parent = root;
        }
        return body;
      },
    },
    crumbSpitter: {
      cfg: CONFIG.crumbSpitter,
      build(root) {
        const [w, h] = CONFIG.crumbSpitter.size;
        const body = MeshBuilder.CreateCapsule('spitter', { radius: w / 2, height: h, tessellation: 10 }, scene);
        body.position.y = h / 2;
        body.material = crust;
        body.parent = root;
        const mouth = MeshBuilder.CreateCylinder('mouth', { diameter: 0.3, height: 0.2, tessellation: 10 }, scene);
        mouth.rotation.x = Math.PI / 2;
        mouth.position.set(0, CONFIG.crumbSpitter.mouthHeight, w / 2);
        mouth.material = dark;
        mouth.parent = root;
        return body;
      },
    },
    yeastBomb: {
      cfg: CONFIG.yeastBomb,
      build(root, e) {
        const [w] = CONFIG.yeastBomb.size;
        // Its own material, so it can turn pink as it swells.
        e.ownMat = mat(scene, 'yeastMat', YEAST_PALE);
        const body = MeshBuilder.CreateSphere('yeast', { diameter: w, segments: 10 }, scene);
        body.position.y = w / 2;
        body.scaling.y = 0.92;
        body.material = e.ownMat;
        body.parent = root;
        // Bubbly top
        for (const [x, y, z, d] of [
          [0.15, 0.9, 0.1, 0.28],
          [-0.2, 0.85, -0.05, 0.24],
          [0.02, 0.95, -0.22, 0.2],
          [-0.05, 0.75, 0.3, 0.18],
        ]) {
          const b = MeshBuilder.CreateSphere('bubble', { diameter: d, segments: 6 }, scene);
          b.position.set(x * w, y * w, z * w);
          b.material = e.ownMat;
          b.parent = root;
        }
        return body;
      },
    },
    staleLoaf: {
      cfg: CONFIG.staleLoaf,
      build(root, e) {
        const [w, h] = CONFIG.staleLoaf.size;
        // Tilts back around its back edge when it rears up for a slam.
        const tilt = new TransformNode('loafTilt', scene);
        tilt.parent = root;
        tilt.position.z = -w * 0.6;
        e.tilt = tilt;
        const body = MeshBuilder.CreateCapsule('loaf', { radius: w * 0.36, height: w * 1.3, tessellation: 12 }, scene);
        body.rotation.x = Math.PI / 2;
        body.scaling.x = 1.15;
        body.scaling.z = (h * 0.85) / (w * 0.72); // flatter than it is wide
        body.position.set(0, h * 0.43, w * 0.6);
        body.material = loafCrust;
        body.parent = tilt;
        // Score marks across the top
        for (const z of [-0.45, 0, 0.45]) {
          const mark = MeshBuilder.CreateBox('score', { width: w * 0.55, height: 0.06, depth: 0.12 }, scene);
          mark.position.set(0, h * 0.85, w * 0.6 + z * w * 0.6);
          mark.rotation.y = 0.5;
          mark.material = loafScore;
          mark.parent = tilt;
        }
        return body;
      },
    },
    sprinkle: {
      cfg: CONFIG.sprinkle,
      build(root, e) {
        // Shared meshes: every sprinkle is an instance, so a swarm costs almost nothing.
        // (A custom one is a copy, so it can wear its own color.)
        const src = sprinkleSrc[Math.floor(Math.random() * sprinkleSrc.length)];
        const body = e?.custom ? src.clone('sprinkle') : src.createInstance('sprinkle');
        body.setEnabled(true);
        body.isPickable = false;
        body.parent = root;
        return body;
      },
    },
    creamPuff: {
      cfg: CONFIG.creamPuff,
      build(root, e) {
        const [w, h] = CONFIG.creamPuff.size;
        const body = MeshBuilder.CreateSphere('puff', { diameter: w, segments: 10 }, scene);
        body.scaling.y = (h * 0.8) / w;
        body.position.y = h * 0.45;
        body.material = puffMat;
        body.parent = root;
        const swirl = MeshBuilder.CreateCylinder('swirl', { diameterTop: 0, diameterBottom: w * 0.55, height: h * 0.5, tessellation: 8 }, scene);
        swirl.position.y = h * 0.95;
        swirl.material = creamMat;
        swirl.parent = root;
        const ring = MeshBuilder.CreateTorus('cream', { diameter: w * 0.62, thickness: 0.14, tessellation: 12 }, scene);
        ring.position.y = h * 0.78;
        ring.material = creamMat;
        ring.parent = root;
        return body;
      },
      // Not part of its look (both looks share it): a shadow on the floor under it, so you can see where it is.
      extras(e) {
        const shadow = shadowSrc.createInstance('puffShadow');
        shadow.isPickable = false;
        e.shadow = shadow;
      },
    },
    pretzelRoller: {
      cfg: CONFIG.pretzelRoller,
      build(root, e) {
        const [w, h] = CONFIG.pretzelRoller.size;
        // Its own material, so it can glow orange as it coils.
        e.ownMat = mat(scene, 'pretzelMat', [0.62, 0.33, 0.1]);
        // A wheel standing on its edge that spins forward as it rolls.
        const wheel = new TransformNode('pretzelWheel', scene);
        wheel.parent = root;
        wheel.position.y = h / 2;
        wheel.scaling.x = 2.4; // a fat twisted ring, so it reads as a pretzel from the front too
        e.wheel = wheel;
        const body = MeshBuilder.CreateTorus('pretzel', { diameter: h * 0.72, thickness: h * 0.26, tessellation: 18 }, scene);
        body.rotation.z = Math.PI / 2;
        body.scaling.set(1, w / h, 1);
        body.material = e.ownMat;
        body.parent = wheel;
        for (const a of [0.6, -0.6]) {
          const twist = MeshBuilder.CreateCylinder('twist', { diameter: h * 0.18, height: h * 0.72, tessellation: 8 }, scene);
          twist.rotation.x = a;
          twist.material = e.ownMat;
          twist.parent = wheel;
        }
        for (const [y, z] of [[0.3, 0.1], [-0.2, 0.28], [0.05, -0.32]]) {
          const salt = MeshBuilder.CreateBox('salt', { size: 0.09 }, scene);
          salt.position.set(0.12, y * h, z * h);
          salt.material = saltMat;
          salt.parent = wheel;
        }
        return body;
      },
      // The lane it's about to roll down (shared by both looks).
      extras(e) {
        const lane = laneSrc.createInstance('pretzelLane');
        lane.isPickable = false;
        lane.setEnabled(false);
        e.lane = lane;
      },
    },
    waffleGuard: {
      cfg: CONFIG.waffleGuard,
      build(root, e) {
        const [w, h] = CONFIG.waffleGuard.size;
        const body = MeshBuilder.CreateCapsule('guard', { radius: w * 0.36, height: h, tessellation: 10 }, scene);
        body.position.y = h / 2;
        body.material = guardMat;
        body.parent = root;
        // The waffle shield, hinged at its top so it swings up to open the front.
        const hinge = new TransformNode('shieldHinge', scene);
        hinge.parent = root;
        hinge.position.set(0, h * 0.95, w * 0.5);
        e.shield = hinge;
        const shield = MeshBuilder.CreateBox('waffle', { width: w * 1.15, height: h * 0.85, depth: 0.14 }, scene);
        shield.position.y = -h * 0.42;
        shield.material = waffleMat;
        shield.parent = hinge;
        for (let i = -1; i <= 1; i++) {
          const across = MeshBuilder.CreateBox('waffleRidge', { width: w * 1.15, height: 0.06, depth: 0.2 }, scene);
          across.position.y = -h * 0.42 + i * h * 0.22;
          across.material = waffleDark;
          across.parent = hinge;
          const down = MeshBuilder.CreateBox('waffleRidge', { width: 0.06, height: h * 0.85, depth: 0.2 }, scene);
          down.position.set(i * w * 0.3, -h * 0.42, 0);
          down.material = waffleDark;
          down.parent = hinge;
        }
        return body;
      },
    },
    sourdoughStarter: {
      cfg: CONFIG.sourdoughStarter,
      build(root, e) {
        const [w, h] = CONFIG.sourdoughStarter.size;
        const body = MeshBuilder.CreateCylinder('jar', { diameter: w, height: h * 0.8, tessellation: 16 }, scene);
        body.position.y = h * 0.4;
        body.material = jarMat;
        body.parent = root;
        const dough = MeshBuilder.CreateCylinder('starter', { diameter: w * 0.9, height: h * 0.55, tessellation: 14 }, scene);
        dough.position.y = h * 0.3;
        dough.material = starterMat;
        dough.parent = root;
        for (const [x, z, d] of [[0.2, 0.1, 0.22], [-0.25, -0.1, 0.18], [0.05, -0.3, 0.16]]) {
          const bubble = MeshBuilder.CreateSphere('starterBubble', { diameter: d, segments: 6 }, scene);
          bubble.position.set(x * w, h * 0.58, z * w);
          bubble.material = starterMat;
          bubble.parent = root;
        }
        // The lid rattles before each dough comes out.
        const lid = MeshBuilder.CreateCylinder('jarLid', { diameter: w * 1.06, height: h * 0.12, tessellation: 16 }, scene);
        lid.position.y = h * 0.86;
        lid.material = lidMat;
        lid.parent = root;
        e.lid = lid;
        return body;
      },
    },
    popcornKernel: {
      cfg: CONFIG.popcornKernel,
      build(root, e) {
        const [w] = CONFIG.popcornKernel.size;
        // Its own material, so it can turn white as it puffs up.
        e.ownMat = mat(scene, 'popcornMat', POPCORN_YELLOW);
        const hop = new TransformNode('popcornHop', scene);
        hop.parent = root;
        e.hop = hop;
        const body = MeshBuilder.CreateSphere('popcorn', { diameter: w * 0.8, segments: 8 }, scene);
        body.position.y = w * 0.45;
        body.material = e.ownMat;
        body.parent = hop;
        for (const [x, y, z] of [[0.3, 0.6, 0], [-0.28, 0.55, 0.1], [0, 0.75, -0.25], [0.1, 0.35, 0.32]]) {
          const lump = MeshBuilder.CreateSphere('popcornLump', { diameter: w * 0.42, segments: 6 }, scene);
          lump.position.set(x * w, y * w, z * w);
          lump.material = e.ownMat;
          lump.parent = hop;
        }
        return body;
      },
    },
    cinnamonSwirl: {
      cfg: SW,
      build(root, e) {
        const [w, h] = SW.size;
        // A rolled-up bun: rings stacked smaller toward the top, icing on top.
        // The coil node unrolls (stretches up) as the warning.
        const coil = new TransformNode('swirlCoil', scene);
        coil.parent = root;
        e.coil = coil;
        let body = null;
        for (let i = 0; i < 3; i++) {
          const ring = MeshBuilder.CreateTorus('swirl', { diameter: w * (0.78 - i * 0.2), thickness: h * 0.28, tessellation: 14 }, scene);
          ring.position.y = h * (0.16 + i * 0.27);
          ring.material = cinnamonMat;
          ring.parent = coil;
          body ??= ring;
        }
        const top = MeshBuilder.CreateSphere('icingTop', { diameter: w * 0.38, segments: 6 }, scene);
        top.position.y = h * 0.86;
        top.material = icingMat;
        top.parent = coil;
        return body;
      },
      // Not part of its look (both looks share them).
      extras(e) {
        // The ribbon it whips: a thin strip from it out to its reach, hidden until the whip.
        const ribbon = MeshBuilder.CreateBox('ribbon', { width: 0.12, height: 0.25, depth: 1 }, scene);
        ribbon.position.set(0, 0, 0.5);
        ribbon.bakeCurrentTransformIntoVertices();
        ribbon.material = icingMat;
        ribbon.setEnabled(false);
        e.ribbon = ribbon;
        const arc = arcSrc.createInstance('icingArc');
        arc.isPickable = false;
        arc.setEnabled(false);
        e.arcMark = arc;
      },
    },
    iceCreamScoop: {
      cfg: CONFIG.iceCreamScoop,
      build(root, e) {
        const [w, h] = CONFIG.iceCreamScoop.size;
        // A cone with a scoop on top, and an arm that pulls back before a throw.
        const cone = MeshBuilder.CreateCylinder('cone', { diameterTop: w * 0.85, diameterBottom: 0.1, height: h * 0.6, tessellation: 10 }, scene);
        cone.position.y = h * 0.3;
        cone.material = coneMat;
        cone.parent = root;
        const head = MeshBuilder.CreateSphere('scoopHead', { diameter: w * 0.95, segments: 10 }, scene);
        head.position.y = h * 0.72;
        head.material = scoopMat;
        head.parent = root;
        const arm = new TransformNode('scoopArm', scene);
        arm.parent = root;
        arm.position.set(w * 0.45, h * 0.7, 0);
        e.arm = arm;
        const stick = MeshBuilder.CreateCylinder('scoopStick', { diameter: 0.1, height: 0.7, tessellation: 6 }, scene);
        stick.position.y = 0.35;
        stick.material = coneMat;
        stick.parent = arm;
        const held = MeshBuilder.CreateSphere('scoopHeld', { diameter: 0.4, segments: 6 }, scene);
        held.position.y = 0.75;
        held.material = scoopMat;
        held.parent = arm;
        return head;
      },
      extras(e) {
        // The scoop in flight (not part of the enemy, so it isn't parented).
        const ball = MeshBuilder.CreateSphere('scoopBall', { diameter: 0.5, segments: 8 }, scene);
        ball.material = scoopMat;
        ball.isPickable = false;
        ball.setEnabled(false);
        e.ball = ball;
        const ring = scoopRingSrc.createInstance('scoopRing');
        ring.isPickable = false;
        ring.setEnabled(false);
        e.ring = ring;
      },
    },
    windupMouse: {
      cfg: CONFIG.windupMouse,
      build(root, e) {
        const [w, h, d] = CONFIG.windupMouse.size;
        // A grey toy mouse with round ears, a tail and a gold wind-up key on its back.
        const body = MeshBuilder.CreateSphere('mouseBody', { diameterX: w * 0.9, diameterY: h * 0.85, diameterZ: d * 1.1, segments: 8 }, scene);
        body.position.y = h * 0.45;
        body.material = mouseMat;
        body.parent = root;
        for (const side of [-1, 1]) {
          const ear = MeshBuilder.CreateCylinder('mouseEar', { diameter: 0.32, height: 0.05, tessellation: 10 }, scene);
          ear.rotation.x = Math.PI / 2;
          ear.position.set(side * w * 0.25, h * 0.85, d * 0.25);
          ear.material = mouseMat;
          ear.parent = root;
        }
        const tail = MeshBuilder.CreateCylinder('mouseTail', { diameter: 0.06, height: 0.6, tessellation: 5 }, scene);
        tail.rotation.x = Math.PI / 2.6;
        tail.position.set(0, h * 0.3, -d * 0.7);
        tail.material = mouseMat;
        tail.parent = root;
        const key = new TransformNode('windKey', scene);
        key.parent = root;
        key.position.set(0, h * 0.95, -d * 0.1);
        e.key = key;
        const stem = MeshBuilder.CreateCylinder('keyStem', { diameter: 0.07, height: 0.22, tessellation: 6 }, scene);
        stem.position.y = 0.05;
        stem.material = keyMat;
        stem.parent = key;
        const grip = MeshBuilder.CreateTorus('keyGrip', { diameter: 0.24, thickness: 0.06, tessellation: 10 }, scene);
        grip.rotation.z = Math.PI / 2; // standing up, so it shows as it turns
        grip.position.y = 0.22;
        grip.material = keyMat;
        grip.parent = key;
        return body;
      },
    },
    toySnowman: {
      cfg: CONFIG.toySnowman,
      build(root, e) {
        const [w, h] = CONFIG.toySnowman.size;
        // Two snowballs, a black top hat, a carrot nose and a stick arm holding a snowball.
        const low = MeshBuilder.CreateSphere('snowLow', { diameter: w, segments: 10 }, scene);
        low.position.y = w * 0.5;
        low.material = snowMat;
        low.parent = root;
        const head = MeshBuilder.CreateSphere('snowHead', { diameter: w * 0.68, segments: 10 }, scene);
        head.position.y = w * 0.95 + w * 0.3;
        head.material = snowMat;
        head.parent = root;
        const hat = MeshBuilder.CreateCylinder('snowHat', { diameter: w * 0.45, height: h - (w * 1.25 + w * 0.3), tessellation: 10 }, scene);
        hat.position.y = (h + w * 1.25 + w * 0.3) / 2;
        hat.material = hatMat;
        hat.parent = root;
        const nose = MeshBuilder.CreateCylinder('snowNose', { diameterTop: 0, diameterBottom: 0.12, height: 0.3, tessellation: 6 }, scene);
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, head.position.y, w * 0.4);
        nose.material = carrotMat;
        nose.parent = root;
        const arm = new TransformNode('snowArm', scene);
        arm.parent = root;
        arm.position.set(w * 0.45, w * 0.95, 0);
        e.arm = arm;
        const stick = MeshBuilder.CreateCylinder('snowStick', { diameter: 0.07, height: 0.7, tessellation: 5 }, scene);
        stick.position.y = 0.35;
        stick.material = hatMat;
        stick.parent = arm;
        const held = MeshBuilder.CreateSphere('snowHeld', { diameter: 0.4, segments: 6 }, scene);
        held.position.y = 0.75;
        held.material = snowMat;
        held.parent = arm;
        return head;
      },
      extras(e) {
        const ball = MeshBuilder.CreateSphere('snowBall', { diameter: 0.5, segments: 8 }, scene);
        ball.material = snowMat;
        ball.isPickable = false;
        ball.setEnabled(false);
        e.ball = ball;
        const ring = snowRingSrc.createInstance('snowRing');
        ring.isPickable = false;
        ring.setEnabled(false);
        e.ring = ring;
      },
    },
    jellyBouncer: {
      cfg: CONFIG.jellyBouncer,
      build(root, e) {
        const [w, h] = CONFIG.jellyBouncer.size;
        // A round donut with a jam dot, squashed and stretched as it bounces.
        const squish = new TransformNode('jellySquish', scene);
        squish.parent = root;
        e.squish = squish;
        const body = MeshBuilder.CreateSphere('jelly', { diameter: w, segments: 12 }, scene);
        body.scaling.y = h / w;
        body.position.y = h / 2;
        body.material = jellyMat;
        body.parent = squish;
        const jam = MeshBuilder.CreateSphere('jam', { diameter: w * 0.3, segments: 6 }, scene);
        jam.position.set(0, h * 0.55, w * 0.42);
        jam.material = jamMat;
        jam.parent = squish;
        for (const [x, y, z] of [[0.25, 0.9, 0.1], [-0.2, 0.85, -0.2], [0.05, 0.95, 0.3], [-0.3, 0.7, 0.25]]) {
          const sugar = MeshBuilder.CreateBox('sugar', { size: 0.07 }, scene);
          sugar.position.set(x * w * 0.5, y * h, z * w * 0.5);
          sugar.material = sugarMat;
          sugar.parent = squish;
        }
        return body;
      },
      extras(e) {
        const ring = bounceRingSrc.createInstance('bounceRing');
        ring.isPickable = false;
        ring.setEnabled(false);
        e.ring = ring;
      },
    },
    fortuneCookie: {
      cfg: CONFIG.fortuneCookie,
      build(root, e) {
        const [w, h] = CONFIG.fortuneCookie.size;
        // Its own material, so the crack can glow gold.
        e.ownMat = mat(scene, 'fortuneMat', [0.93, 0.72, 0.38]);
        const roll = new TransformNode('cookieRoll', scene);
        roll.parent = root;
        roll.position.y = h / 2;
        e.wheel = roll;
        // Two halves folded together: two squashed half-domes.
        let body = null;
        for (const side of [1, -1]) {
          const half = MeshBuilder.CreateSphere('cookieHalf', { diameter: w, segments: 10, slice: 0.5 }, scene);
          half.scaling.set(1, h / w, 0.55);
          half.rotation.z = side > 0 ? 0 : Math.PI;
          half.rotation.y = side * 0.35;
          half.material = e.ownMat;
          half.parent = roll;
          body ??= half;
        }
        // The crack: a thin bright line, dark until it cracks.
        const crack = MeshBuilder.CreateBox('cookieCrack', { width: 0.06, height: h * 0.9, depth: w * 0.7 }, scene);
        e.crackMat?.dispose(); // (switching looks builds a new one)
        e.crackMat = mat(scene, 'crackMat', [0.25, 0.15, 0.05]);
        crack.material = e.crackMat;
        crack.parent = roll;
        e.crack = crack;
        return body;
      },
    },
    cookieShard: {
      cfg: CONFIG.cookieShard,
      build(root) {
        const body = shardSrc.createInstance('cookieShard');
        body.isPickable = false;
        body.parent = root;
        return body;
      },
    },
  };
}

/**
 * All living enemies. Each is a box collider that slides along the level with
 * moveAxis. Enemies start idle and wake up (then chase) when they see the
 * player, the player gets close, or they're shot. Walking enemies head
 * straight at the player when they can see them, and otherwise follow the
 * level's flow field around walls and through doorways. They climb ladders
 * and ride toaster pads when the path needs it and their type's `climbs`
 * allows it. Cream Puffs fly.
 *
 * Callbacks:
 *   onMeleeHit(damage, fromPos)          a Moldy Dough, sprinkle or diving Cream Puff hits the player
 *   onSlam(damage, fromPos, [vx, vy, vz]) a Stale Loaf slams the player away
 *   onSpit(origin, dir)                  a Crumb Spitter fires a crumb
 *   onPop(center)                        a Yeast Bomb pops (the game makes the blast)
 *   onKilled(enemy, { drops })           an enemy dies (drops are handled by the game);
 *                                        drops is false when a Yeast Bomb or Popcorn Kernel pops on its own
 *   onSummon(pos)                        a Sourdough Starter makes a Moldy Dough: returns the new enemy
 *   onKernels(center, cfg)               a Popcorn Kernel pops into a ring of hot kernels
 *   onIcing(damage, fromPos)             a Cinnamon Swirl's ribbon hits the player (the game adds the sticky slow)
 *   onPuddle(point, cfg)                 an Ice Cream Scoop's scoop lands: a slippery puddle there
 *   onChill(damage, fromPos)             a Toy Snowman's snowball hits the player (the game adds the short slow)
 *   onSplit(e)                           a Fortune Cookie splits: the game makes its shards
 */
export function createEnemies(scene, { onMeleeHit, onSlam, onSpit, onPop, onKilled, onSummon = () => null, onKernels = () => {}, onIcing = () => {}, onPuddle = () => {}, onSplit = () => {}, onChill = () => {} }) {
  const types = makeTypes(scene);
  const list = [];
  let colliders = [];
  let flows = null; // flow fields, one per kind of climbing (pathfinding.js)
  let ceilingY = Infinity;
  let ladders = [];
  let toasters = [];
  let lastPlayer = null; // the player's position this step
  const padWait = new Map(); // toaster pad -> seconds until it can launch another enemy
  const pendingPops = []; // { pos, delay }: Yeast Bombs killed by a shot or blast
  const E = CONFIG.enemies;
  const STEP = CONFIG.level.stepHeight;
  // Each type's normal size, before any edits (Models looks are built at it).
  const NORMAL_SIZE = Object.fromEntries(Object.keys(types).map((t) => [t, [...types[t].cfg.size]]));

  // --- Looks (Step 22): Models or Simple ------------------------------------
  // Models: each type's templates (built from its recipe), made at level load
  // for the types in the level. Simple: the plain shapes in makeTypes.
  const lookMat = lookMaterial(scene);
  const lookGlass = lookMaterial(scene); // the Sourdough jar's see-through glass
  lookGlass.name = 'lookGlass';
  lookGlass.diffuseColor.set(0.85, 0.9, 0.92);
  lookGlass.alpha = 0.55;
  const looks = new Map(); // typeId -> [template set per color variant]
  const failed = new Set(); // types whose model wouldn't build: they use Simple
  const forceFail = new Set(); // (tests: make a type's model fail to build)
  let lookTypes = []; // the types this level needs models for
  const splatting = []; // dying models playing their splat: { node, t, mat, tall, wide }
  const L = CONFIG.looks;
  const wantModels = () => getGraphics() === 'models';

  /** Build the model templates for these types (skipping ones already built). */
  function buildLooks(typeIds) {
    for (const id of typeIds) {
      if (looks.has(id) || failed.has(id) || !RECIPES[id]) continue;
      const recipe = RECIPES[id];
      try {
        if (forceFail.has(id)) throw new Error('forced to fail (test)');
        const variants = recipe.variants ?? [{}];
        looks.set(id, variants.map((colors, i) => buildTemplates(scene, `${id}${i}`, recipe, colors, lookMat, { glass: lookGlass })));
      } catch (err) {
        // Fall back to the simple look for this type, and say so once.
        failed.add(id);
        console.warn(`Doughm: the ${id} model didn't build, so it uses the simple look.`, err);
      }
    }
  }

  function disposeLooks() {
    for (const sets of looks.values()) for (const set of sets) set.dispose();
    looks.clear();
    dropTints(lookTints);
  }

  // --- Custom enemies' colors (Step 23 part 3) ---
  // Models: the base's templates built again with a tinted look material
  // ('type|color' in `looks`). Simple: tinted copies of the base's materials
  // (its own material, if it has one, is tinted in place).
  const lookTints = new Map(); // color -> material for Models templates
  const simpleTints = new Map(); // 'material name|color' -> material
  const tintColor = (base, color) => Color3.Lerp(base, Color3.FromHexString(COLORS[color] ?? COLORS.red), 0.6);
  function dropTints(map) {
    for (const m of map.values()) m.dispose();
    map.clear();
  }
  function customLooks(typeId, color) {
    const key = `${typeId}|${color}`;
    if (looks.has(key)) return looks.get(key);
    const recipe = RECIPES[typeId];
    if (!recipe || failed.has(typeId)) return null;
    try {
      if (!lookTints.has(color)) {
        const m = lookMaterial(scene);
        m.name = `enemyTint_look:${color}`;
        m.diffuseColor = tintColor(new Color3(1, 1, 1), color);
        lookTints.set(color, m);
      }
      const variants = recipe.variants ?? [{}];
      looks.set(key, variants.map((colors, i) => buildTemplates(scene, `${typeId}${color}${i}`, recipe, colors, lookTints.get(color), { glass: lookGlass })));
      return looks.get(key);
    } catch (err) {
      console.warn(`Doughm: a custom ${typeId} model didn't build, so it uses the simple look.`, err);
      return null;
    }
  }
  function tintSimple(e, node) {
    const color = e.custom.color;
    for (const mesh of node.getChildMeshes()) {
      const m = mesh.material;
      if (!m?.diffuseColor) continue;
      if (m === e.ownMat) {
        m.diffuseColor = tintColor(m.diffuseColor, color); // its own: tinted in place
        continue;
      }
      const key = `${m.name}|${color}`;
      if (!simpleTints.has(key)) {
        const t = m.clone(`enemyTint_${key}`);
        t.diffuseColor = tintColor(m.diffuseColor, color);
        simpleTints.set(key, t);
      }
      mesh.material = simpleTints.get(key);
    }
  }

  /** At level load: models for the level's enemy types, plus the ones that can appear mid-fight. */
  function prepareLooks(typeIds) {
    const want = new Set([...typeIds, 'moldyDough', 'cookieShard'].filter((t) => types[t]));
    for (const id of [...looks.keys()]) {
      if (!want.has(id)) { // (custom enemies' 'type|color' looks too: they're built again when needed)
        for (const set of looks.get(id)) set.dispose();
        looks.delete(id);
      }
    }
    if (![...looks.keys()].some((k) => k.includes('|'))) dropTints(lookTints);
    lookTypes = [...want];
    if (wantModels()) buildLooks(lookTypes);
  }

  /**
   * A Models look is built at the normal size; an edited size (number editor,
   * Sandbox and custom levels only) scales it on a node under the motion node.
   * (Simple looks read the size when they're built, so they need no scaling.)
   */
  function sizerFor(e, normal = NORMAL_SIZE[e.type]) {
    if (!e.sizer || e.sizer.isDisposed()) { // (a look switch disposes it with the old look)
      e.sizer = new TransformNode(`${e.type}Size`, scene);
      e.sizer.parent = e.motion;
    }
    const n = normal ?? e.cfg.size;
    e.sizer.scaling.set(e.cfg.size[0] / n[0], e.cfg.size[1] / n[1], e.cfg.size[2] / n[2]);
    return e.sizer;
  }

  /** Put an enemy's look (Models or Simple) under its motion node. */
  function dress(e) {
    const type = types[e.type];
    if (wantModels() && RECIPES[e.type] && !failed.has(e.type)) buildLooks([e.type]);
    const sets = !wantModels() ? null : e.custom ? customLooks(e.type, e.custom.color) : looks.get(e.type);
    if (sets) {
      const set = sets[e.variant % sets.length];
      const made = placeModel(scene, set, sizerFor(e), e.type);
      Object.assign(e, made.nodes); // e.tilt, e.wheel, e.shield...
      e.body = made.body;
      e.tints = made.tints;
      e.ownMat = made.ownMat;
      if (made.owns.ownCrack) {
        // The Fortune Cookie's crack: its own material, dark until it cracks.
        e.crack = made.owns.ownCrack.mesh;
        e.crackMat = made.owns.ownCrack.mat;
      }
      e.face = set.face;
      e.hat = set.hat;
      e.look = 'models';
    } else {
      // A custom enemy's Simple look is built at its base's size and scaled to its own.
      const parent = e.custom ? sizerFor(e, type.cfg.size) : e.motion;
      e.body = type.build(parent, e);
      if (e.custom) tintSimple(e, parent);
      e.tints = [];
      e.face = null;
      e.look = 'simple';
    }
    if (!e.body.isAnInstance) {
      e.body.overlayColor = new Color3(1, 1, 1);
      e.body.overlayAlpha = 0.85;
    }
  }

  /** The poses the warnings set on an enemy's moving parts, to carry across a restyle. */
  const POSE_PARTS = ['tilt', 'wheel', 'shield', 'lid', 'arm', 'coil', 'hop', 'squish', 'crack'];

  /** Switch one enemy to the current look, keeping its pose (wheel angle, shield, tilt...). */
  function restyle(e) {
    const pose = {};
    for (const k of POSE_PARTS) {
      const n = e[k];
      if (n?.position && !n.isDisposed?.()) pose[k] = { p: n.position.clone(), r: n.rotation.clone(), s: n.scaling.clone() };
    }
    const glow = e.ownMat?.emissiveColor?.clone();
    const color = e.ownMat?.diffuseColor?.clone();
    const crackGlow = e.crack?.material?.emissiveColor?.clone();
    for (const child of e.motion.getChildren()) child.dispose();
    e.ownMat?.dispose();
    e.ownMat = null;
    e.crackMat?.dispose();
    e.crackMat = null;
    dress(e);
    for (const [k, v] of Object.entries(pose)) {
      if (!e[k]?.position) continue;
      e[k].rotation.copyFrom(v.r);
      if (k === 'hop' || k === 'squish' || k === 'coil') {
        e[k].position.copyFrom(v.p);
        e[k].scaling.copyFrom(v.s);
      }
    }
    if (e.ownMat && glow) e.ownMat.emissiveColor = glow;
    if (e.ownMat && color && e.fuse !== null) e.ownMat.diffuseColor = color;
    if (crackGlow && e.crack?.material) e.crack.material.emissiveColor = crackGlow;
    if (e.hitFlash > 0) setFlash(e, true);
  }

  /** A hit flash (or a warning blink) on or off, on either look. */
  function setFlash(e, on) {
    if (!e.body.isAnInstance) e.body.renderOverlay = on;
    for (const t of e.tints) {
      const f = on ? L.flash : 1;
      t.instancedBuffers.instanceColor.set(f, f, f, 1);
    }
  }

  /** Graphics changed in Settings: swap every enemy's look right away. */
  function applyGraphics() {
    if (wantModels()) buildLooks(lookTypes);
    for (const e of list) restyle(e);
    if (!wantModels()) disposeLooks();
  }
  let lastGraphics = getGraphics();
  onSettingsChange(() => {
    if (getGraphics() === lastGraphics) return;
    lastGraphics = getGraphics();
    applyGraphics();
  });

  /** Dying models flatten for a moment, then go (at most maxSplats at once). */
  function startSplat(e) {
    const node = e.motion;
    node.setParent(null); // keeps where it is; the enemy's root goes away
    const sp = { node, t: 0, mat: e.ownMat, tall: node.scaling.y, wide: node.scaling.x };
    e.ownMat = null;
    splatting.push(sp);
    while (splatting.length > L.maxSplats) endSplat(splatting[0]);
  }

  function endSplat(sp) {
    sp.node.dispose();
    sp.mat?.dispose();
    splatting.splice(splatting.indexOf(sp), 1);
  }

  function clearSplats() {
    while (splatting.length) endSplat(splatting[0]);
  }

  /** Use a new level's colliders, flow fields, ceiling height, ladders and toaster pads. */
  function setLevel(levelColliders, flowFields, ceiling = Infinity, climbables = {}) {
    colliders = levelColliders;
    flows = flowFields;
    ceilingY = ceiling;
    ladders = climbables.ladders ?? [];
    toasters = climbables.toasters ?? [];
    padWait.clear();
  }

  /** The flow field for this enemy's type: its climbing and speed (Cream Puffs: walking only). */
  const flowOf = (e) => flows?.get(e.cfg);

  /**
   * `custom`: a custom enemy's recipe (Step 23 part 3). It acts exactly like
   * its base with its own numbers and color, and never drops anything.
   */
  function spawn(typeId, [x, feetY, z], { id = null, awake = false, custom = null } = {}) {
    const type = types[typeId];
    const cfg = custom ? customEnemyCfg(custom) : type.cfg;
    const root = new TransformNode(typeId, scene);
    // The look hangs off a motion node, so squash and stretch never move the hit box.
    const motion = new TransformNode(`${typeId}Motion`, scene);
    motion.parent = root;
    const half = [cfg.size[0] / 2, cfg.size[1] / 2, cfg.size[2] / 2];
    const enemy = {
      id,
      type: typeId,
      cfg,
      root,
      motion,
      body: null,
      tints: [], // model instances a hit flash tints
      variant: Math.floor(Math.random() * 5), // a sprinkle's color
      half,
      pos: [x, feetY + half[1], z], // center of the collision box
      vy: 0, // falling speed: enemies drop off ledges
      grounded: false,
      slide: [0, 0, 0], // sliding down a slope that's too steep
      health: cfg.health,
      awake,
      yaw: Math.random() * Math.PI * 2,
      canSee: false, // cached line of sight to the player
      sightTimer: Math.random() * E.sightCheckInterval, // stagger checks across enemies
      hitFlash: 0,
      attackTimer: (cfg.attackWindup ?? 0) * (0.5 + Math.random()), // swarms don't all bite at once
      fireTimer: cfg.firstShotDelay ?? 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: cfg.strafeSwitchTime ?? 0,
      // Yeast Bomb
      fuse: null,
      // Stale Loaf
      windup: 0,
      cooldown: 0,
      // Cream Puff
      mode: 'hover',
      modeTime: 0,
      diveCool: 0,
      diveDir: null,
      bob: Math.random() * 6,
      // Pretzel Roller (mode: 'walk', 'coil', 'roll', 'dizzy')
      rollDir: null,
      rolled: 0,
      // Sourdough Starter
      spawnTimer: cfg.spawnInterval ?? 0,
      made: 0,
      doughs: [],
    };
    if (custom) {
      enemy.custom = { name: custom.name, color: custom.color };
      enemy.noDrops = true; // no coins or donuts
      enemy.statsInfo = { ...enemyInfo(typeId), name: custom.name }; // (Show stats labels use its name)
    }
    if (typeId === 'pretzelRoller') enemy.mode = 'walk';
    if (typeId === 'windupMouse') {
      enemy.mode = 'run'; // 'run', 'skid' (the warning) or 'wind' (standing still)
      enemy.runLeft = cfg.runTime;
    }
    if (typeId === 'jellyBouncer') enemy.cooldown = cfg.bounceEvery * (0.5 + Math.random() * 0.5);
    if (cfg.hoverHeight) enemy.pos[1] = feetY + 1.5 + half[1]; // puffs float above their cell
    enemy.homeY = enemy.pos[1];
    enemy.mo = motionState(enemy);
    type.extras?.(enemy);
    dress(enemy);
    list.push(enemy);
    syncMesh(enemy);
    return enemy;
  }

  function syncMesh(e) {
    e.root.position.set(e.pos[0], e.pos[1] - e.half[1], e.pos[2]);
    e.root.rotation.y = e.yaw;
    if (e.shadow) {
      // Shadow on whatever is under the puff.
      const down = raycast(e.pos, [0, -1, 0], colliders);
      const y = Number.isFinite(down) ? e.pos[1] - down : flows?.floorAt(e.pos[0], e.pos[1] - e.half[1], e.pos[2]) ?? 0;
      e.shadow.position.set(e.pos[0], y + 0.03, e.pos[2]);
      const s = Math.max(0.5, 1.2 - (e.pos[1] - y) * 0.06);
      e.shadow.scaling.set(s, 1, s);
    }
  }

  function remove(e) {
    e.dead = true;
    flows?.release(e);
    // A model splats as it goes (a pop or a split doesn't).
    if (e.look === 'models' && e.killed && !NO_SPLAT.has(e.type)) startSplat(e);
    e.root.dispose();
    e.shadow?.dispose();
    e.lane?.dispose();
    e.arcMark?.dispose();
    e.ring?.dispose();
    e.ball?.dispose();
    e.ribbon?.dispose();
    e.ownMat?.dispose();
    e.crackMat?.dispose();
    list.splice(list.indexOf(e), 1);
  }

  function wake(e) {
    if (e.awake) return;
    e.awake = true;
    e.fireTimer = Math.max(e.fireTimer, 0.6); // a moment to react before the first spit
  }

  function wakeAll() {
    for (const e of list) wake(e);
  }

  const center = (e) => [e.pos[0], e.pos[1], e.pos[2]];

  /** Damage an enemy (waking it). Returns true if it died. */
  function damage(e, amount, { blocked = false } = {}) {
    if (e.dead) return false;
    wake(e);
    // A model squishes when it's really hurt (not on a shield block, or a cracking cookie).
    if (!blocked && amount > 0 && e.cracking === undefined) squish(e);
    if (e.type === 'fortuneCookie') {
      // It can't be hurt while it cracks, and damage stops at half until then.
      if (e.cracking !== undefined) return false;
      const half = e.cfg.health / 2;
      e.health = Math.max(half, e.health - amount);
      e.hitFlash = HIT_FLASH_TIME;
      setFlash(e, true);
      if (e.health <= half) {
        e.cracking = 0;
        e.warning = true;
      }
      return false;
    }
    e.health -= amount;
    e.hitFlash = HIT_FLASH_TIME;
    setFlash(e, true);
    if (e.health > 0) return false;
    e.killed = true;
    onKilled(e, { drops: true });
    remove(e);
    // A Yeast Bomb you kill pops where it is (a moment later, so blasts can chain).
    if (e.type === 'yeastBomb') pendingPops.push({ pos: center(e), delay: e.cfg.chainDelay });
    return true;
  }

  /** A Yeast Bomb that reached you pops on its own: no coins. */
  function popNow(e) {
    onKilled(e, { drops: false });
    remove(e);
    onPop(center(e));
  }

  /** Move horizontally toward (dirX, dirZ) * speed, sliding along the level. */
  function walk(e, dirX, dirZ, speed, dt, { noDrop = false } = {}) {
    if (!noDrop || !flows) {
      moveWithStep(e.pos, e.half, dirX * speed * dt, dirZ * speed * dt, colliders, STEP);
      return;
    }
    const trial = [...e.pos];
    moveWithStep(trial, e.half, dirX * speed * dt, dirZ * speed * dt, colliders, STEP);
    if (!wouldDrop(e, trial)) e.pos.splice(0, 3, ...trial);
  }

  /** Would standing at `pos` mean falling off a ledge? */
  function wouldDrop(e, pos) {
    if (!flows) return false;
    return flows.floorAt(pos[0], e.pos[1] - e.half[1], pos[2]) < e.pos[1] - e.half[1] - 0.5;
  }

  /**
   * On ice an enemy can't turn or stop quickly: where its behavior wanted to
   * go this step becomes the velocity it slowly speeds up toward.
   */
  function slideOnIce(e, x0, z0, dt) {
    const wantX = (e.pos[0] - x0) / dt;
    const wantZ = (e.pos[2] - z0) / dt;
    e.iceVel ??= [0, 0];
    if (!e.onIce || !e.grounded) {
      e.iceVel[0] = wantX;
      e.iceVel[1] = wantZ;
      return;
    }
    const dx = wantX - e.iceVel[0];
    const dz = wantZ - e.iceVel[1];
    const d = Math.hypot(dx, dz);
    const max = CONFIG.hazards.ice.enemyGrip * dt;
    if (d > max) {
      e.iceVel[0] += (dx / d) * max;
      e.iceVel[1] += (dz / d) * max;
    } else {
      e.iceVel[0] = wantX;
      e.iceVel[1] = wantZ;
    }
    e.pos[0] = x0;
    e.pos[2] = z0;
    if (moveAxis(e.pos, e.half, 0, e.iceVel[0] * dt, colliders)) e.iceVel[0] = 0;
    if (moveAxis(e.pos, e.half, 2, e.iceVel[1] * dt, colliders)) e.iceVel[1] = 0;
  }

  /** Gravity: fall until something is underfoot. */
  function fall(e, dt) {
    applyKnock(e, colliders, dt); // knocked away by a mixer
    const wasGrounded = e.grounded;
    e.vy = Math.max(e.vy - CONFIG.move.gravity * dt, -30);
    let ground = moveAxis(e.pos, e.half, 1, e.vy * dt, colliders);
    if (ground) e.vy = 0;
    // Walking down slopes and stairs: stay on the ground.
    if (!ground && wasGrounded) ground = snapDown(e.pos, e.half, colliders, STEP + 0.15);
    e.grounded = Boolean(ground);
    // A slope too steep to stand on slides it back down, like you.
    if (slideOff(ground, e.slide, CONFIG.move.gravity, dt)) {
      moveAxis(e.pos, e.half, 0, e.slide[0] * dt, colliders);
      moveAxis(e.pos, e.half, 2, e.slide[2] * dt, colliders);
    } else {
      e.slide[0] = 0;
      e.slide[2] = 0;
    }
  }

  /**
   * Can a melee hit reach you? Only if your feet are below its middle (so a
   * counter keeps you out of reach), or, on a ladder, if your feet are within
   * its height plus its attack range of its feet (so hanging low on a ladder
   * isn't a safe spot).
   */
  function reachable(e, c) {
    if (c.feet < e.pos[1]) return true;
    return c.climbing && c.feet < e.pos[1] + e.half[1] + e.cfg.attackRange;
  }

  /** Is there a clear line from the enemy's eyes to the player's center? */
  function lineOfSight(e, p) {
    const origin = [e.pos[0], e.pos[1] + e.half[1] * 0.6, e.pos[2]];
    const tx = p[0] - origin[0];
    const ty = p[1] - origin[1];
    const tz = p[2] - origin[2];
    const len = Math.hypot(tx, ty, tz);
    if (len > E.sightRange) return false;
    return raycast(origin, [tx / len, ty / len, tz / len], colliders) > len;
  }

  /**
   * Walk toward the player: straight if visible, else along the flow field.
   * If the straight line is blocked (say, by a corner), fall back to the flow field.
   */
  function approach(e, p, nx, nz, speed, dt, playerFeet = -Infinity) {
    // When you're up higher than it can step, a straight line just runs it
    // into the side of your platform: follow the path (ramps, stairs,
    // ladders, toaster pads) instead, even when it can see you.
    const above = playerFeet > e.pos[1] - e.half[1] + 0.5;
    if (above && followPath(e, speed, dt)) return;
    // No way to you at all: wait nearby instead of piling up against a wall.
    if (stranded(e)) {
      waitAround(e, nx, nz, speed, dt);
      return;
    }
    if (e.waiting) {
      flowOf(e).release(e); // there's a way to you again
      e.waiting = false;
    }
    if (e.canSee) {
      // Try the straight move on a copy first, so a blocked attempt doesn't
      // half-move the enemy and fight the flow-field step below.
      const trial = [...e.pos];
      moveWithStep(trial, e.half, nx * speed * dt, nz * speed * dt, colliders, STEP);
      // Only take the straight line if it doesn't walk off a ledge: drops
      // happen along the path, when going down is the way to you.
      if (Math.hypot(trial[0] - e.pos[0], trial[2] - e.pos[2]) > speed * dt * 0.5 && !wouldDrop(e, trial)) {
        e.pos[0] = trial[0];
        e.pos[1] = trial[1];
        e.pos[2] = trial[2];
        return;
      }
    }
    if (!followPath(e, speed, dt)) walk(e, nx, nz, speed, dt);
  }

  /**
   * Take the next move along the flow field: walk, start up a ladder, or
   * ride a toaster pad. Returns false if there's no known path.
   */
  function followPath(e, speed, dt) {
    const f = flowOf(e);
    if (!f) return false;
    // Keep heading for the cell it picked until it gets there, so it can't
    // dither back and forth on the line between two cells.
    const feet = e.pos[1] - e.half[1];
    const here = f.keyAt(e.pos[0], feet, e.pos[2]);
    const c = e.path;
    let m;
    if (c && c.version === f.version && c.from === here && c.time < 3) {
      c.time += dt;
      const [tx, , tz] = f.centerOf(c.m.to[0], c.m.to[1]);
      const len = Math.hypot(tx - e.pos[0], tz - e.pos[2]) || 1;
      m = { ...c.m, dir: [(tx - e.pos[0]) / len, (tz - e.pos[2]) / len] };
    } else {
      m = f.next(e.pos[0], feet, e.pos[2]);
      e.path = m ? { m, from: here, version: f.version, time: 0 } : null;
    }
    if (!m) return false;
    if (e.waiting) {
      f.release(e); // it has a way to you now: not waiting anymore
      e.waiting = false;
    }
    takeMove(e, m, speed, dt);
    return true;
  }

  /** Is there no way at all from this enemy to you (for its kind of climbing)? */
  function stranded(e) {
    const f = flowOf(e);
    return Boolean(f) && f.stepsAt(e.pos[0], e.pos[1] - e.half[1], e.pos[2]) < 0;
  }

  /**
   * No way to you: go to a waiting spot nearby where it can see you (spread
   * out from the others) and wait there. With no spot to go to, it just
   * stays put, backing off a little if it's right under you.
   */
  function waitAround(e, nx, nz, speed, dt) {
    e.path = null;
    e.waiting = true;
    const w = flowOf(e)?.waitMove(e.pos[0], e.pos[1] - e.half[1], e.pos[2], e);
    if (!w) {
      const p = lastPlayer;
      if (p && Math.hypot(p[0] - e.pos[0], p[2] - e.pos[2]) < E.waitDistance[0]) walk(e, -nx, -nz, speed * 0.5, dt, { noDrop: true });
      return;
    }
    if (w.kind === 'stay') return;
    takeMove(e, w, speed, dt);
  }

  /** Carry out one move from the flow field. */
  function takeMove(e, m, speed, dt) {
    if (m.kind === 'ladder') {
      const l = ladders.find((x) => x.cell[0] === m.cell[0] && x.cell[1] === m.cell[1]);
      if (l && e.grounded && atLadder(e, l)) {
        e.climb = { ladder: l, time: 0 };
        e.vy = 0;
        e.path = null;
        return;
      }
    } else if (m.kind === 'toaster') {
      const t = toasters.find((x) => x.cell[0] === m.cell[0] && x.cell[1] === m.cell[1]);
      if (t) {
        const dx = t.pos[0] - e.pos[0];
        const dz = t.pos[2] - e.pos[2];
        const d = Math.hypot(dx, dz);
        // Walk onto the pad (as close as it launches you), then wait for its turn.
        if (d > 0.8) walk(e, dx / d, dz / d, Math.min(speed, d / dt), dt);
        else if (e.grounded && (padWait.get(t) ?? 0) <= 0) launch(e, t, m.land);
        return;
      }
    }
    walk(e, m.dir[0], m.dir[1], speed, dt);
  }

  // --- Ladders and toaster pads

  /** Is the enemy standing at the foot of ladder `l`, up against it? */
  function atLadder(e, l) {
    const along = l.dir[0] !== 0 ? 0 : 2;
    const across = 2 - along;
    const face = along === 0 ? l.face[0] : l.face[1];
    const mid = (l.min[across] + l.max[across]) / 2;
    const gap = (face - e.pos[along]) * l.dir[along] - e.half[along]; // how far its front is from the face
    const feet = e.pos[1] - e.half[1];
    return gap < 0.5 && gap > -0.2 && Math.abs(e.pos[across] - mid) < 0.7 && feet > l.base - 0.3 && feet < l.top;
  }

  /** Climb straight up the ladder (no attacking), then step onto the top. */
  function climbStep(e, dt) {
    const c = e.climb;
    const l = c.ladder;
    c.time += dt;
    const along = l.dir[0] !== 0 ? 0 : 2;
    const across = 2 - along;
    const sgn = l.dir[along];
    const face = along === 0 ? l.face[0] : l.face[1];
    const spd = speedOf(e) / e.cfg.speed; // frost slows climbing too
    e.yaw = Math.atan2(l.dir[0], l.dir[2]);
    // Keep to the middle of the ladder.
    const mid = (l.min[across] + l.max[across]) / 2;
    const off = mid - e.pos[across];
    moveAxis(e.pos, e.half, across, Math.sign(off) * Math.min(Math.abs(off), 2 * dt), colliders);
    const feet = e.pos[1] - e.half[1];
    if (feet < l.top + 0.05) {
      moveAxis(e.pos, e.half, along, sgn * dt, colliders); // stay up against it
      moveAxis(e.pos, e.half, 1, Math.min(E.climbSpeed * spd * dt, l.top + 0.06 - feet), colliders);
    } else {
      // At the top: step forward onto the higher cell.
      moveAxis(e.pos, e.half, along, sgn * e.cfg.speed * spd * dt, colliders);
      if ((e.pos[along] - face) * sgn > e.half[along] + 0.05) endClimb(e);
    }
    // Stuck (something in the way): let go.
    if (c.time > (l.top - l.base + 1) / (E.climbSpeed * 0.3) + 2) endClimb(e);
  }

  function endClimb(e) {
    e.climb = null;
    e.vy = 0;
    e.grounded = false;
    // A moment to get its bearings before it can bite.
    e.attackTimer = Math.max(e.attackTimer, e.cfg.attackWindup ?? 0);
  }

  /** A blast knocks a climbing enemy off its ladder. */
  function knockOff(e) {
    if (!e.climb) return;
    const { dir } = e.climb.ladder;
    endClimb(e);
    e.knock = [-dir[0] * 3, -dir[2] * 3];
  }

  /**
   * Toaster pad: launch as high as it launches you, with just the sideways
   * speed to land on cell `land`. No steering in the air.
   */
  function launch(e, t, land) {
    const g = CONFIG.move.gravity;
    const vy = Math.sqrt(2 * g * CONFIG.level.toasterHeight);
    const [lx, , lz] = flows.centerOf(land[0], land[1]);
    const rise = flows.heightOf(land[0], land[1]) - (e.pos[1] - e.half[1]);
    const time = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * rise))) / g;
    e.flight = { v: [(lx - e.pos[0]) / time, (lz - e.pos[2]) / time], time: 0, land: [lx, lz], landY: flows.heightOf(land[0], land[1]), up: rise > 0.5 };
    e.vy = vy;
    e.grounded = false;
    t.pop();
    padWait.set(t, E.toasterWait);
    e.path = null;
  }

  /** In the air after a toaster pad: carry on sideways (gravity is in fall). */
  function flightStep(e, dt) {
    const f = e.flight;
    f.time += dt;
    // Going up to somewhere higher: rise clear of its edge first (so it can't
    // clip the side of a counter or a floating shelf), then drift over and
    // come down right on it.
    const feet = e.pos[1] - e.half[1];
    if (f.up) {
      if (e.vy > 0 && feet < f.landY + 0.3) return;
      const g = CONFIG.move.gravity;
      const left = (e.vy + Math.sqrt(Math.max(0, e.vy * e.vy + 2 * g * (feet - f.landY)))) / g; // seconds until it's back down to the landing
      const k = Math.min(1, dt / Math.max(left, dt));
      moveAxis(e.pos, e.half, 0, (f.land[0] - e.pos[0]) * k, colliders);
      moveAxis(e.pos, e.half, 2, (f.land[1] - e.pos[2]) * k, colliders);
      return;
    }
    if (moveAxis(e.pos, e.half, 0, f.v[0] * dt, colliders)) f.v[0] = 0;
    if (moveAxis(e.pos, e.half, 2, f.v[1] * dt, colliders)) f.v[1] = 0;
  }

  // --- Behaviors: one per enemy type. `c` holds this step's facts about the player.

  /** Moldy Dough and sprinkles: walk up and bite. */
  function melee(e, c) {
    const { cfg } = e;
    // It can only reach you if your feet are below its middle, so standing on
    // a counter or flour sacks keeps you out of reach.
    const canReach = reachable(e, c);
    if (c.dist > cfg.attackRange * 0.85) approach(e, c.p, c.nx, c.nz, c.spd, c.dt, c.feet);
    else if (!canReach) {
      // Right below you: if there's a way up (a ramp, stairs, a ladder or a pad), take it.
      if (!followPath(e, c.spd, c.dt) && stranded(e)) waitAround(e, c.nx, c.nz, c.spd, c.dt);
    }
    e.biting = c.dist <= cfg.attackRange && canReach;
    if (e.biting) {
      e.attackTimer -= c.dt;
      if (e.attackTimer <= 0) {
        onMeleeHit(cfg.damage, center(e));
        e.attackTimer = cfg.attackCooldown;
      }
    } else {
      e.attackTimer = Math.max(e.attackTimer, cfg.attackWindup);
    }
  }

  /** Crumb Spitter: keep its distance, strafe, spit. */
  function spitter(e, c) {
    const { cfg } = e;
    const { p, nx, nz, dist, spd, dt } = c;
    if (!e.canSee) {
      // Find a way to where it can see you.
      approach(e, p, nx, nz, spd, dt, c.feet);
    } else if (dist > cfg.maxDistance) {
      walk(e, nx, nz, spd, dt, { noDrop: true });
    } else if (dist < cfg.minDistance) {
      walk(e, -nx, -nz, spd, dt, { noDrop: true });
    } else if (e.shotBlocked && c.feet > e.pos[1]) {
      // You're up on a ledge whose edge catches its crumbs: back up for a better angle.
      walk(e, -nx, -nz, spd, dt, { noDrop: true });
    } else {
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeDir *= -1;
        e.strafeTimer = cfg.strafeSwitchTime;
      }
      walk(e, -nz * e.strafeDir, nx * e.strafeDir, spd * 0.6, dt, { noDrop: true });
    }
    // Spit only when it can see you.
    e.fireTimer -= dt;
    if (e.fireTimer <= 0) {
      if (e.canSee) {
        const origin = [e.pos[0] + nx * 0.6, e.pos[1] - e.half[1] + cfg.mouthHeight, e.pos[2] + nz * 0.6];
        const tx = p[0] - origin[0];
        const ty = p[1] - origin[1];
        const tz = p[2] - origin[2];
        const len = Math.hypot(tx, ty, tz);
        const dir = [tx / len, ty / len, tz / len];
        // The whole crumb has to get through, not just its middle: check
        // along its bottom edge too (a ledge's lip would catch it).
        const low = [origin[0], origin[1] - CONFIG.crumb.radius, origin[2]];
        if (raycast(origin, dir, colliders) > len && raycast(low, dir, colliders) > len - 0.5) {
          onSpit(origin, dir);
          e.fireTimer = cfg.fireInterval;
          e.shotBlocked = false;
        } else {
          e.fireTimer = 0.25;
          e.shotBlocked = true;
        }
      } else {
        e.fireTimer = 0.25; // try again soon
      }
    }
  }

  /** Yeast Bomb: chase, then stop, swell up and pop once it's close. */
  function yeastBomb(e, c) {
    const { cfg } = e;
    if (e.fuse === null) {
      const close = c.dist <= cfg.fuseRange && Math.abs(c.p[1] - e.pos[1]) < 2.5 && e.canSee;
      if (close) e.fuse = 0;
      else approach(e, c.p, c.nx, c.nz, c.spd, c.dt, c.feet);
    }
    if (e.fuse === null) return;
    // Once it starts swelling it can't stop.
    e.fuse += c.dt;
    const k = Math.min(1, e.fuse / cfg.fuseTime);
    e.root.scaling.setAll(1 + (cfg.swellScale - 1) * k);
    e.ownMat.diffuseColor.set(...YEAST_PALE.map((v, i) => v + (YEAST_PINK[i] - v) * k));
    // Flashes faster and faster.
    e.body.renderOverlay = Math.floor(e.fuse * (4 + 14 * k)) % 2 === 0;
    if (e.fuse >= cfg.fuseTime) popNow(e);
  }

  /** Stale Loaf: lumber up, rear back, slam you away. */
  function staleLoaf(e, c) {
    const { cfg } = e;
    const canReach = reachable(e, c);
    if (e.windup > 0) {
      e.windup -= c.dt;
      e.tilt.rotation.x = -LOAF_REAR * Math.min(1, 1 - e.windup / cfg.attackWindup);
      if (e.windup <= 0) {
        // Slam! It only lands if you're still in reach.
        if (c.dist <= cfg.attackRange * 1.15 && canReach) {
          onSlam(cfg.damage, center(e), [c.nx * cfg.knockback, cfg.knockUp, c.nz * cfg.knockback]);
        }
        e.cooldown = cfg.attackCooldown;
        e.tilt.rotation.x = 0.15; // nose down after the slam
      }
      return;
    }
    e.tilt.rotation.x *= Math.max(0, 1 - c.dt * 8); // settle back
    e.cooldown -= c.dt;
    if (c.dist > cfg.attackRange * 0.85) approach(e, c.p, c.nx, c.nz, c.spd, c.dt, c.feet);
    else if (!canReach && !followPath(e, c.spd, c.dt) && stranded(e)) waitAround(e, c.nx, c.nz, c.spd, c.dt);
    if (c.dist <= cfg.attackRange && canReach && e.cooldown <= 0) e.windup = cfg.attackWindup;
  }

  /** Fly toward `target`: straight when the way is clear, else along the walking path, staying high. */
  function fly(e, target, speed, dt, top) {
    const tx = target[0] - e.pos[0];
    const ty = target[1] - e.pos[1];
    const tz = target[2] - e.pos[2];
    const len = Math.hypot(tx, ty, tz);
    if (len < 0.05) return;
    let dir = [tx / len, ty / len, tz / len];
    if (raycast(e.pos, dir, colliders) < len) {
      const d = flowOf(e)?.direction(e.pos[0], e.pos[1] - e.half[1], e.pos[2]);
      const flat = Math.hypot(tx, tz) || 1;
      const [hx, hz] = d ?? [tx / flat, tz / flat];
      const wantY = Math.min(top, Math.max(target[1], (flows?.floorAt(e.pos[0], e.pos[1] - e.half[1], e.pos[2]) ?? 0) + e.cfg.hoverHeight));
      const vy = Math.max(-1, Math.min(1, (wantY - e.pos[1]) / 2));
      const n = Math.hypot(hx, vy, hz) || 1;
      dir = [hx / n, vy / n, hz / n];
    }
    const step = Math.min(speed * dt, len);
    const bx = moveAxis(e.pos, e.half, 0, dir[0] * step, colliders);
    const bz = moveAxis(e.pos, e.half, 2, dir[2] * step, colliders);
    // Something in the way sideways (a counter): rise over it.
    let dy = bx || bz ? speed * dt : dir[1] * step;
    if (e.pos[1] + dy > top) dy = top - e.pos[1]; // stay under the ceiling
    moveAxis(e.pos, e.half, 1, dy, colliders);
  }

  /** Cream Puff: hover above you, wobble, dive, float back up. */
  function creamPuff(e, c) {
    const { cfg } = e;
    const { p, dt } = c;
    // Mixers can still knock it around, but it doesn't fall.
    applyKnock(e, colliders, dt);
    e.vy = 0;
    // Under the room's ceiling, and under any floating shelf over it.
    const shelf = flows?.ceilingAt(e.pos[0], e.pos[1] - e.half[1], e.pos[2]) ?? Infinity;
    const top = Math.min(ceilingY - cfg.ceilingGap, shelf - 0.1) - e.half[1];
    e.bob += dt;
    if (!e.awake) {
      moveAxis(e.pos, e.half, 1, e.homeY + Math.sin(e.bob * 2) * 0.15 - e.pos[1], colliders);
      return;
    }
    const spd = speedOf(e);
    e.diveCool -= dt;
    e.modeTime += dt;
    const toMode = (m) => {
      e.mode = m;
      e.modeTime = 0;
    };
    e.root.rotation.z = 0;
    if (e.mode === 'hover') {
      fly(e, [p[0], Math.min(p[1] + cfg.hoverHeight, top), p[2]], spd, dt, top);
      const side = Math.hypot(p[0] - e.pos[0], p[2] - e.pos[2]);
      if (e.diveCool <= 0 && e.canSee && side < cfg.diveRange && e.pos[1] - p[1] > 1.5) toMode('warn');
    } else if (e.mode === 'warn') {
      e.root.rotation.z = Math.sin(e.modeTime * 40) * 0.25; // wobble: here it comes
      if (e.modeTime >= cfg.diveWarning) {
        const tx = p[0] - e.pos[0];
        const ty = p[1] - e.pos[1];
        const tz = p[2] - e.pos[2];
        const len = Math.hypot(tx, ty, tz) || 1;
        e.diveDir = [tx / len, ty / len, tz / len];
        toMode('dive');
      }
    } else if (e.mode === 'dive') {
      const d = cfg.diveSpeed * dt;
      const hit =
        moveAxis(e.pos, e.half, 0, e.diveDir[0] * d, colliders) ||
        moveAxis(e.pos, e.half, 1, e.diveDir[1] * d, colliders) ||
        moveAxis(e.pos, e.half, 2, e.diveDir[2] * d, colliders);
      if (c.touching(e)) {
        onMeleeHit(cfg.damage, center(e));
        toMode('rise');
      } else if (hit || e.modeTime > cfg.diveTime) toMode('rise');
    } else if (e.mode === 'rise') {
      const up = Math.min(spd * 1.5 * dt, top - e.pos[1]);
      const blocked = up <= 0 || moveAxis(e.pos, e.half, 1, up, colliders);
      if (blocked || e.pos[1] >= p[1] + cfg.hoverHeight - 0.5 || e.modeTime > cfg.riseTime) {
        toMode('hover');
        e.diveCool = cfg.diveCooldown;
      }
    }
  }

  /** Pretzel Roller: walk in, coil (the warning), roll straight down its lane, then sit dizzy. */
  function pretzelRoller(e, c) {
    const toMode = (m) => {
      e.mode = m;
      e.modeTime = 0;
    };
    e.modeTime += c.dt;
    e.cooldown -= c.dt;
    if (e.mode === 'walk') {
      e.wheel.rotation.x *= Math.max(0, 1 - c.dt * 6);
      const level = Math.abs(c.p[1] - e.pos[1]) < 1.5;
      const [near, far] = e.cfg.rollRange;
      if (e.cooldown <= 0 && e.canSee && level && c.dist >= near && c.dist <= far) {
        // Lock the lane now: it rolls where you were when it started to coil.
        e.rollDir = [c.nx, c.nz];
        e.rollYaw = Math.atan2(c.nx, c.nz);
        const wall = raycast(e.pos, [c.nx, 0, c.nz], colliders);
        const len = Math.min(e.cfg.rollDistance, Number.isFinite(wall) ? Math.max(0, wall - e.half[2]) : e.cfg.rollDistance);
        e.lane.position.set(e.pos[0], e.pos[1] - e.half[1] + 0.04, e.pos[2]);
        e.lane.rotation.y = e.rollYaw;
        e.lane.scaling.set(e.half[0] * 2, 1, Math.max(0.5, len));
        e.lane.setEnabled(true);
        toMode('coil');
      } else if (c.dist < near && e.canSee) {
        walk(e, -c.nx, -c.nz, c.spd, c.dt, { noDrop: true }); // too close to get going: back off
      } else {
        approach(e, c.p, c.nx, c.nz, c.spd, c.dt, c.feet);
      }
      return;
    }
    e.yaw = e.rollYaw;
    if (e.mode === 'coil') {
      // The warning: it glows orange and shakes, faster and faster.
      const k = Math.min(1, e.modeTime / e.cfg.coilTime);
      e.ownMat.emissiveColor.set(...PRETZEL_GLOW.map((v) => v * k));
      e.root.rotation.z = Math.sin(e.modeTime * (20 + 30 * k)) * 0.12;
      if (e.modeTime >= e.cfg.coilTime) {
        e.root.rotation.z = 0;
        e.rolled = 0;
        e.rollHit = false;
        toMode('roll');
      }
      return;
    }
    if (e.mode === 'roll') {
      const step = e.cfg.rollSpeed * c.dt;
      const x0 = e.pos[0];
      const z0 = e.pos[2];
      const { hitX, hitZ } = moveWithStep(e.pos, e.half, e.rollDir[0] * step, e.rollDir[1] * step, colliders, STEP);
      const moved = Math.hypot(e.pos[0] - x0, e.pos[2] - z0);
      e.rolled += moved;
      e.wheel.rotation.x += moved / (e.half[1] * 0.8);
      if (!e.rollHit && c.touching(e)) {
        e.rollHit = true;
        onSlam(e.cfg.damage, center(e), [e.rollDir[0] * e.cfg.knockback, e.cfg.knockUp, e.rollDir[1] * e.cfg.knockback]);
      }
      if (e.rollHit || hitX || hitZ || moved < step * 0.2 || e.rolled >= e.cfg.rollDistance) {
        e.lane.setEnabled(false);
        e.ownMat.emissiveColor.set(0, 0, 0);
        toMode('dizzy');
      }
      return;
    }
    // Dizzy: wobbles in place, then walks again.
    e.root.rotation.z = Math.sin(e.modeTime * 9) * 0.25 * (1 - e.modeTime / e.cfg.dizzyTime);
    if (e.modeTime >= e.cfg.dizzyTime) {
      e.root.rotation.z = 0;
      e.cooldown = e.cfg.rollCooldown;
      toMode('walk');
    }
  }

  /** Waffle Guard: walk up behind the shield, lift it (the warning), swing. */
  function waffleGuard(e, c) {
    const { cfg } = e;
    const canReach = reachable(e, c);
    if (e.windup > 0) {
      e.windup -= c.dt;
      e.shield.rotation.x = -SHIELD_LIFT * Math.min(1, 1 - e.windup / cfg.attackWindup);
      if (e.windup <= 0) {
        if (c.dist <= cfg.attackRange * 1.15 && canReach) onMeleeHit(cfg.damage, center(e));
        e.cooldown = cfg.attackCooldown;
      }
      return;
    }
    e.shield.rotation.x *= Math.max(0, 1 - c.dt * 10); // shield back down
    e.cooldown -= c.dt;
    if (c.dist > cfg.attackRange * 0.85) approach(e, c.p, c.nx, c.nz, c.spd, c.dt, c.feet);
    else if (!canReach && !followPath(e, c.spd, c.dt) && stranded(e)) waitAround(e, c.nx, c.nz, c.spd, c.dt);
    if (c.dist <= cfg.attackRange && canReach && e.cooldown <= 0) e.windup = cfg.attackWindup;
  }

  /**
   * Does a Waffle Guard's shield block a shot going along `dir`? Only from the
   * front, and not while it's lifted for a swing.
   */
  function shieldBlocks(e, dir) {
    if (e.type !== 'waffleGuard' || e.windup > 0) return false;
    const len = Math.hypot(dir[0], dir[2]);
    if (len < 1e-6) return false;
    // The shot comes at it from the side the shot started on: against its facing.
    const facing = -(dir[0] * Math.sin(e.yaw) + dir[2] * Math.cos(e.yaw)) / len;
    return facing >= Math.cos((e.cfg.shieldAngle * Math.PI) / 180);
  }

  /** Sourdough Starter: while you're near, rattle its lid (the warning), then make a Moldy Dough. */
  function sourdoughStarter(e, c) {
    const { cfg } = e;
    e.doughs = e.doughs.filter((d) => !d.dead);
    const canMake = e.doughs.length < cfg.maxAlive && e.made < cfg.maxTotal;
    e.lid.rotation.z = 0;
    e.lid.position.y = cfg.size[1] * 0.86;
    e.rattling = false;
    if (!canMake || c.dist > cfg.range) {
      // Waits with the warning still ahead: the next dough always rattles first.
      e.spawnTimer = Math.max(e.spawnTimer, cfg.rattleTime);
      return;
    }
    e.spawnTimer -= c.dt;
    if (e.spawnTimer <= cfg.rattleTime) {
      e.rattling = true; // (the Models look stretches during it too)
      e.lid.rotation.z = Math.sin(e.spawnTimer * 50) * 0.12;
      e.lid.position.y = cfg.size[1] * 0.86 + Math.abs(Math.sin(e.spawnTimer * 37)) * 0.08;
    }
    if (e.spawnTimer > 0) return;
    // Out it comes, on the side toward you (or any side with room).
    const feetY = e.pos[1] - e.half[1];
    const r = e.half[0] + CONFIG.moldyDough.size[0] / 2 + 0.3;
    const base = Math.atan2(c.nx, c.nz);
    for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const a = base + (turn * Math.PI) / 4;
      const dir = [Math.sin(a), 0, Math.cos(a)];
      if (raycast(e.pos, dir, colliders) < r + CONFIG.moldyDough.size[0]) continue;
      const d = onSummon([e.pos[0] + dir[0] * r, feetY, e.pos[2] + dir[2] * r]);
      if (d) {
        e.doughs.push(d);
        e.made++;
      }
      break;
    }
    e.spawnTimer = cfg.spawnInterval;
  }

  /** Popcorn Kernel: hop at you, then puff up (the warning) and pop into hot kernels. */
  function popcornKernel(e, c) {
    const { cfg } = e;
    if (e.fuse === null) {
      e.bob += c.dt;
      e.hop.position.y = Math.abs(Math.sin(e.bob * 9)) * cfg.hopHeight;
      const close = c.dist <= cfg.popRange && Math.abs(c.p[1] - e.pos[1]) < 2.5 && e.canSee;
      if (close) e.fuse = 0;
      else approach(e, c.p, c.nx, c.nz, c.spd, c.dt, c.feet);
    }
    if (e.fuse === null) return;
    // Once it starts puffing it can't stop (but a shot still bursts it harmlessly).
    e.hop.position.y = 0;
    e.fuse += c.dt;
    const k = Math.min(1, e.fuse / cfg.puffTime);
    e.root.scaling.setAll(1 + (cfg.puffScale - 1) * k);
    e.root.rotation.z = Math.sin(e.fuse * 60) * 0.15 * k;
    e.ownMat.diffuseColor.set(...POPCORN_YELLOW.map((v, i) => v + (POPCORN_WHITE[i] - v) * k));
    e.body.renderOverlay = Math.floor(e.fuse * (5 + 16 * k)) % 2 === 0;
    if (e.fuse >= cfg.puffTime) {
      onKilled(e, { drops: false });
      remove(e);
      onKernels(center(e), cfg);
    }
  }


  /** Keep between cfg.minDistance and cfg.maxDistance of you, strafing (like a Crumb Spitter). */
  function keepAway(e, c) {
    const { cfg } = e;
    const { p, nx, nz, dist, spd, dt } = c;
    if (!e.canSee) approach(e, p, nx, nz, spd, dt, c.feet);
    else if (dist > cfg.maxDistance) walk(e, nx, nz, spd, dt, { noDrop: true });
    else if (dist < cfg.minDistance) walk(e, -nx, -nz, spd, dt, { noDrop: true });
    else {
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeDir *= -1;
        e.strafeTimer = cfg.strafeSwitchTime;
      }
      walk(e, -nz * e.strafeDir, nx * e.strafeDir, spd * 0.6, dt, { noDrop: true });
    }
  }

  /** Is a straight line from a to b clear of the level (walls, closed doors)? */
  function clearLine(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...d);
    if (len < 1e-6) return true;
    return raycast(a, d.map((v) => v / len), colliders) > len;
  }

  /** Cinnamon Swirl: keep its distance, uncurl (the icing arc shows where), whip the ribbon. */
  function cinnamonSwirl(e, c) {
    const { cfg } = e;
    const feetY = e.pos[1] - e.half[1];
    e.cooldown -= c.dt;
    if (e.windup > 0) {
      e.yaw = e.whipYaw;
      e.windup -= c.dt;
      const k = 1 - Math.max(0, e.windup) / cfg.windup;
      e.coil.scaling.y = 1 + 0.5 * k; // unrolls upward
      e.coil.rotation.y += c.dt * (6 + 20 * k); // spins faster
      if (e.windup <= 0) {
        // The whip: it hits if you're in the arc, low enough, with nothing between.
        e.arcMark.setEnabled(false);
        e.warning = false;
        e.coil.scaling.y = 1;
        e.whip = cfg.whipTime;
        e.ribbon.setEnabled(true);
        e.cooldown = cfg.cooldown;
        const dx = c.p[0] - e.pos[0];
        const dz = c.p[2] - e.pos[2];
        const d = Math.hypot(dx, dz);
        let off = Math.atan2(dx, dz) - e.whipYaw;
        off = Math.atan2(Math.sin(off), Math.cos(off));
        const inArc = d <= cfg.reach && Math.abs(off) <= ((cfg.arc / 2) * Math.PI) / 180;
        const low = c.feet < feetY + cfg.ribbonHeight && c.feet > feetY - cfg.ribbonHeight;
        const eye = [e.pos[0], feetY + cfg.ribbonHeight * 0.6, e.pos[2]];
        if (inArc && low && clearLine(eye, [c.p[0], feetY + cfg.ribbonHeight * 0.6, c.p[2]])) onIcing(cfg.damage, center(e));
      }
      return;
    }
    if (e.whip > 0) {
      // The ribbon sweeps across the arc (just the look).
      e.whip -= c.dt;
      const t = 1 - Math.max(0, e.whip) / cfg.whipTime;
      const a = e.whipYaw + (((t - 0.5) * cfg.arc) * Math.PI) / 180;
      e.ribbon.position.set(e.pos[0], feetY + cfg.ribbonHeight * 0.5, e.pos[2]);
      e.ribbon.rotation.y = a;
      e.ribbon.scaling.z = cfg.reach;
      if (e.whip <= 0) e.ribbon.setEnabled(false);
      return;
    }
    keepAway(e, c);
    const level = Math.abs(c.feet - feetY) < 1.5;
    if (e.cooldown <= 0 && e.canSee && level && c.dist <= cfg.reach) {
      // Lock the arc on where you are now.
      e.whipYaw = Math.atan2(c.nx, c.nz);
      e.windup = cfg.windup;
      e.warning = true;
      e.arcMark.position.set(e.pos[0], feetY + 0.05, e.pos[2]);
      e.arcMark.rotation.y = e.whipYaw;
      e.arcMark.scaling.setAll(cfg.reach);
      e.arcMark.setEnabled(true);
    }
  }

  /**
   * Wind-up Mouse: sprint at you until its spring runs down. In reach, it
   * skids to a stop with its key spinning fast (the warning), then bites if
   * you're still there. After a bite or a full run it stands still while it
   * winds back up.
   */
  function windupMouse(e, c) {
    const { cfg } = e;
    const spin = e.mode === 'skid' ? 30 : e.mode === 'wind' ? 2 : 12;
    if (e.key) e.key.rotation.y += spin * c.dt; // the wind-up key turns on its back
    if (e.mode === 'wind') {
      e.modeTime -= c.dt;
      if (e.modeTime <= 0) {
        e.mode = 'run';
        e.runLeft = cfg.runTime;
      }
      return;
    }
    if (e.mode === 'skid') {
      e.modeTime -= c.dt;
      if (e.modeTime <= 0) {
        e.warning = false;
        if (c.dist <= cfg.attackRange * 1.1 && reachable(e, c)) onMeleeHit(cfg.damage, center(e));
        e.mode = 'wind';
        e.modeTime = cfg.windDown;
      }
      return;
    }
    const canReach = reachable(e, c);
    if (c.dist <= cfg.attackRange && canReach) {
      e.mode = 'skid';
      e.modeTime = cfg.skid;
      e.warning = true;
      return;
    }
    if (c.dist > cfg.attackRange * 0.85) approach(e, c.p, c.nx, c.nz, c.spd, c.dt, c.feet);
    else if (!followPath(e, c.spd, c.dt) && stranded(e)) waitAround(e, c.nx, c.nz, c.spd, c.dt);
    e.runLeft -= c.dt;
    if (e.runLeft <= 0) {
      e.mode = 'wind';
      e.modeTime = cfg.windDown;
    }
  }

  /** Ice Cream Scoop: keep its distance, pull its arm back (the ring shows where), lob a scoop. */
  function iceCreamScoop(e, c) {
    const { cfg } = e;
    e.cooldown -= c.dt;
    if (e.lob) {
      // In the air: an arc from its hand to the ring.
      const L = e.lob;
      L.t += c.dt;
      const k = Math.min(1, L.t / cfg.flightTime);
      const top = Math.max(L.from[1], L.to[1]) + cfg.arcHeight;
      // A parabola through from (k=0), top (k=0.5, roughly) and to (k=1).
      const y = (1 - k) * (1 - k) * L.from[1] + 2 * k * (1 - k) * (2 * top - (L.from[1] + L.to[1]) / 2) + k * k * L.to[1];
      e.ball.position.set(L.from[0] + (L.to[0] - L.from[0]) * k, y, L.from[2] + (L.to[2] - L.from[2]) * k);
      if (k >= 1) {
        e.ball.setEnabled(false);
        e.ring.setEnabled(false);
        e.warning = false;
        e.lob = null;
        const d = Math.hypot(c.p[0] - L.to[0], c.p[2] - L.to[2]);
        const hit = d <= cfg.splashRadius && Math.abs(c.feet - L.to[1]) <= cfg.splashHeight;
        if (e.type === 'toySnowman') {
          if (hit) onChill(cfg.damage, L.to); // a snowball: a short slow, no puddle
        } else {
          if (hit) onMeleeHit(cfg.damage, L.to);
          onPuddle(L.to, cfg);
        }
      }
    }
    if (e.windup > 0) {
      e.windup -= c.dt;
      const k = 1 - Math.max(0, e.windup) / cfg.windup;
      e.arm.rotation.x = -1.6 * k; // pulled back
      if (e.windup <= 0) {
        e.arm.rotation.x = 0;
        e.cooldown = cfg.cooldown;
        const from = [e.pos[0], e.pos[1] + e.half[1], e.pos[2]];
        e.lob = { from, to: e.target, t: 0 };
        e.ball.position.set(...from);
        e.ball.setEnabled(true);
      }
      return;
    }
    keepAway(e, c);
    if (!e.lob && e.cooldown <= 0 && e.canSee && c.dist <= cfg.maxDistance) {
      // The ring goes where you're standing now: keep moving and it misses.
      e.target = [c.p[0], c.feet, c.p[2]];
      e.windup = cfg.windup;
      e.warning = true;
      e.ring.position.set(e.target[0], e.target[1] + 0.06, e.target[2]);
      e.ring.scaling.set(cfg.splashRadius * 2, 1, cfg.splashRadius * 2);
      e.ring.setEnabled(true);
    }
  }

  /**
   * Where a Jelly Bouncer can land on a bounce toward you: the farthest spot
   * along the way (up to hopRange) that enemies can walk on, no more than
   * hopUp above where it is, with a clear line there. null if there's none.
   */
  function bounceSpot(e, c) {
    const { cfg } = e;
    const f = flows?.get({ speed: 3 }); // (only for "can enemies stand here?")
    if (!f) return null;
    const feetY = e.pos[1] - e.half[1];
    const [near, far] = cfg.hopRange;
    const want = Math.min(far, Math.max(near, c.dist));
    for (let d = want; d >= near; d -= 0.5) {
      const x = e.pos[0] + c.nx * d;
      const z = e.pos[2] + c.nz * d;
      const y = f.floorAt(x, Math.max(feetY, c.feet) + 0.1, z);
      if (!Number.isFinite(y) || y > feetY + cfg.hopUp || y < feetY - 12) continue;
      // Its whole body has to land on that same floor (not half on a counter's edge, or in a wall).
      const k = e.half[0] * 0.95;
      if ([[k, k], [k, -k], [-k, k], [-k, -k]].some(([ox, oz]) => Math.abs(f.floorAt(x + ox, y + 0.1, z + oz) - y) > 0.05)) continue;
      // Its whole body has to fit along the way: middle and top.
      const mid = e.half[1];
      if (!clearLine([e.pos[0], feetY + mid, e.pos[2]], [x, y + mid, z])) continue;
      if (!clearLine([e.pos[0], feetY + mid * 1.8, e.pos[2]], [x, y + mid * 1.8, z])) continue;
      return [x, y, z];
    }
    return null;
  }

  /** Jelly Bouncer: rest, then bounce toward you (a red ring shows where) and land in a shockwave. */
  function jellyBouncer(e, c) {
    const { cfg } = e;
    if (e.hop) {
      const H = e.hop;
      H.t += c.dt;
      const k = Math.min(1, H.t / cfg.flightTime);
      const top = Math.max(H.from[1], H.to[1]) + cfg.hopHeight;
      const y = (1 - k) * (1 - k) * H.from[1] + 2 * k * (1 - k) * (2 * top - (H.from[1] + H.to[1]) / 2) + k * k * H.to[1];
      e.pos[0] = H.from[0] + (H.to[0] - H.from[0]) * k;
      e.pos[1] = y + e.half[1];
      e.pos[2] = H.from[2] + (H.to[2] - H.from[2]) * k;
      e.squish.scaling.set(0.85, 1.25, 0.85);
      if (k >= 1) {
        e.hop = null;
        e.vy = 0;
        e.grounded = true;
        e.ring.setEnabled(false);
        e.warning = false;
        e.squish.scaling.set(1.4, 0.6, 1.4);
        e.cooldown = cfg.bounceEvery;
        // The shockwave: on the ground, near its height, close enough.
        const dx = c.p[0] - H.to[0];
        const dz = c.p[2] - H.to[2];
        const d = Math.hypot(dx, dz);
        const low = c.grounded || (c.climbing && c.feet - H.to[1] <= cfg.shockLadderHeight); // low on a ladder counts
        if (d <= cfg.shockRadius && low && Math.abs(c.feet - H.to[1]) <= cfg.shockHeight) {
          const ux = d > 1e-3 ? dx / d : c.nx;
          const uz = d > 1e-3 ? dz / d : c.nz;
          onSlam(cfg.damage, H.to, [ux * cfg.knockback, cfg.knockUp, uz * cfg.knockback]);
        }
      }
      return;
    }
    // Resting: squash back to round.
    const sq = e.squish.scaling;
    sq.x += (1 - sq.x) * Math.min(1, c.dt * 6);
    sq.y += (1 - sq.y) * Math.min(1, c.dt * 6);
    sq.z = sq.x;
    e.cooldown -= c.dt;
    if (e.cooldown > 0 || !e.grounded) return;
    const to = bounceSpot(e, c);
    if (!to) {
      e.cooldown = 0.5; // no clear bounce: try again soon
      return;
    }
    e.hop = { from: [e.pos[0], e.pos[1] - e.half[1], e.pos[2]], to, t: 0 };
    e.warning = true;
    e.ring.position.set(to[0], to[1] + 0.06, to[2]);
    e.ring.scaling.set(cfg.shockRadius * 2, 1, cfg.shockRadius * 2);
    e.ring.setEnabled(true);
  }

  /** Fortune Cookie: roll at you and bite; at half health, crack (the warning) and split. */
  function fortuneCookie(e, c) {
    const { cfg } = e;
    if (e.cracking !== undefined) {
      e.cracking += c.dt;
      const k = Math.min(1, e.cracking / cfg.crackTime);
      e.crack.material.emissiveColor = e.crack.material.emissiveColor ?? new Color3();
      e.crack.material.emissiveColor.set(1 * k, 0.8 * k, 0.2 * k);
      e.root.rotation.z = Math.sin(e.cracking * 50) * 0.1 * k;
      if (e.cracking >= cfg.crackTime) {
        e.warning = false;
        e.dead = true; // not a kill: its last shard counts as one
        onSplit(e);
        remove(e);
      }
      return;
    }
    const x0 = e.pos[0];
    const z0 = e.pos[2];
    melee(e, c);
    e.wheel.rotation.x += Math.hypot(e.pos[0] - x0, e.pos[2] - z0) / (e.half[1] * 0.9);
  }

  const BEHAVIOR = { moldyDough: melee, sprinkle: melee, cookieShard: melee, crumbSpitter: spitter, yeastBomb, staleLoaf, creamPuff, pretzelRoller, waffleGuard, sourdoughStarter, popcornKernel, cinnamonSwirl, iceCreamScoop, jellyBouncer, fortuneCookie, windupMouse, toySnowman: iceCreamScoop };

  function tick(dt, player) {
    for (let i = splatting.length - 1; i >= 0; i--) if (stepSplat(splatting[i], dt)) endSplat(splatting[i]);
    // Yeast Bombs killed by shots and blasts pop now.
    for (let i = pendingPops.length - 1; i >= 0; i--) {
      pendingPops[i].delay -= dt;
      if (pendingPops[i].delay <= 0) onPop(pendingPops.splice(i, 1)[0].pos);
    }

    for (const [t, left] of padWait) {
      if (left - dt <= 0) padWait.delete(t);
      else padWait.set(t, left - dt);
    }

    const p = player.state.position;
    lastPlayer = p;
    const feet = p[1] - player.half[1];
    const climbing = Boolean(player.state.climbing);
    // On a ladder they also check sight to your eyes, so peeking over an edge gets you seen.
    const eyes = climbing ? [p[0], feet + CONFIG.move.eyeHeight, p[2]] : null;
    // Is the enemy's box touching the player's?
    const touching = (e) =>
      Math.abs(p[0] - e.pos[0]) <= player.half[0] + e.half[0] &&
      Math.abs(p[1] - e.pos[1]) <= player.half[1] + e.half[1] &&
      Math.abs(p[2] - e.pos[2]) <= player.half[2] + e.half[2];
    for (const e of [...list]) {
      if (e.dead) continue; // popped by another one this step
      const dx = p[0] - e.pos[0];
      const dz = p[2] - e.pos[2];
      const dist = Math.hypot(dx, dz) || 1e-6;

      e.sightTimer -= dt;
      if (e.sightTimer <= 0) {
        e.sightTimer = E.sightCheckInterval;
        e.canSee = lineOfSight(e, p) || (eyes !== null && lineOfSight(e, eyes));
      }

      if (!e.awake) {
        if (dist <= (e.cfg.noticeDistance ?? E.wakeDistance) || e.canSee) wake(e); // each enemy's notice distance (the number editor can change it)
      }

      if (e.frostTime > 0) e.frostTime = Math.max(0, e.frostTime - dt);
      const c = { p, feet, dist, nx: dx / dist, nz: dz / dist, dt, touching, spd: speedOf(e), grounded: player.state.grounded, climbing };
      if (e.cfg.hoverHeight) {
        if (e.awake) e.yaw = Math.atan2(dx, dz);
        creamPuff(e, c);
      } else {
        const x0 = e.pos[0];
        const z0 = e.pos[2];
        if (e.climb && e.knock) endClimb(e); // a mixer knocked it off
        if (e.climb) climbStep(e, dt); // on a ladder: no attacking
        else if (e.flight) flightStep(e, dt); // flying off a toaster pad
        else if (e.awake) {
          e.yaw = Math.atan2(dx, dz);
          BEHAVIOR[e.type](e, c);
        }
        if (e.dead) continue;
        if (!e.climb) {
          // (No gravity on a ladder.)
          if (!e.flight && !e.hop) slideOnIce(e, x0, z0, dt);
          if (!e.hop) fall(e, dt); // a Jelly Bouncer in the air follows its own arc
          if (e.flight && e.grounded && e.flight.time > 0.1) e.flight = null; // landed
        }
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0) {
          if (e.fuse === null) setFlash(e, false);
          else for (const t of e.tints) t.instancedBuffers.instanceColor.set(1, 1, 1, 1);
        }
      }
      if (e.look === 'models') stepMotion(e, dt);
      syncMesh(e);
    }

    // Light push apart so enemies don't stack inside each other.
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (Math.abs(b.pos[1] - a.pos[1]) >= a.half[1] + b.half[1]) continue; // one is above the other
        const dx = b.pos[0] - a.pos[0];
        const dz = b.pos[2] - a.pos[2];
        const d = Math.hypot(dx, dz);
        const minD = a.half[0] + b.half[0];
        if (d >= minD) continue;
        const push = ((minD - d) / 2) * 0.5;
        const ux = d > 1e-6 ? dx / d : 1;
        const uz = d > 1e-6 ? dz / d : 0;
        moveAxis(a.pos, a.half, 0, -ux * push, colliders);
        moveAxis(a.pos, a.half, 2, -uz * push, colliders);
        moveAxis(b.pos, b.half, 0, ux * push, colliders);
        moveAxis(b.pos, b.half, 2, uz * push, colliders);
      }
    }
  }

  /** Nearest enemy a ray hits: { enemy, t } or null. */
  function raycastEnemies(origin, dir) {
    let best = null;
    for (const e of list) {
      const box = {
        min: [e.pos[0] - e.half[0], e.pos[1] - e.half[1], e.pos[2] - e.half[2]],
        max: [e.pos[0] + e.half[0], e.pos[1] + e.half[1], e.pos[2] + e.half[2]],
      };
      const t = raycastBox(origin, dir, box);
      if (t < (best?.t ?? Infinity)) best = { enemy: e, t };
    }
    return best;
  }

  function clear() {
    while (list.length) remove(list[list.length - 1]);
    dropTints(simpleTints); // (no enemy is left to wear them)
    clearSplats();
    pendingPops.length = 0;
    padWait.clear();
  }

  return {
    list,
    setLevel,
    spawn,
    damage,
    knockOff,
    wake,
    wakeAll,
    tick,
    raycastEnemies,
    clear,
    shieldBlocks,
    prepareLooks,
    restyle,
    // (For tests: the model templates, the splats playing, and making a type's model fail.)
    looks: { templates: looks, splatting, forceFail, failed, recipes: RECIPES, buildTemplates: (id, colors) => buildTemplates(scene, `${id}Test`, RECIPES[id], colors, lookMat, { glass: lookGlass }) },
  };
}
