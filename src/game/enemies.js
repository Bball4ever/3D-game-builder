import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG } from '../config.js';
import { moveAxis, moveWithStep, raycast, raycastBox, slideOff, snapDown } from '../physics/collision.js';
import { applyKnock } from './hazards.js';

const HIT_FLASH_TIME = 0.1;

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
  };
}

/**
 * All living enemies. Each is a box collider that slides along the level with
 * moveAxis. Enemies start idle and wake up (then chase) when they see the
 * player, the player gets close, or they're shot. Chasing enemies head
 * straight at the player when they can see them, and otherwise follow the
 * level's flow field around walls and through doorways.
 *
 * Callbacks:
 *   onMeleeHit(damage, fromPos)      a Moldy Dough hits the player
 *   onSpit(origin, dir)              a Crumb Spitter fires a crumb
 *   onKilled(enemy)                  an enemy dies (drops are handled by the game)
 */
export function createEnemies(scene, { onMeleeHit, onSpit, onKilled }) {
  const types = makeTypes(scene);
  const list = [];
  let colliders = [];
  let flow = null;
  const E = CONFIG.enemies;
  const STEP = CONFIG.level.stepHeight;

  /** Use a new level's colliders and flow field. */
  function setLevel(levelColliders, flowField) {
    colliders = levelColliders;
    flow = flowField;
  }

  function spawn(typeId, [x, feetY, z], { id = null, awake = false } = {}) {
    const type = types[typeId];
    const { cfg } = type;
    const root = new TransformNode(typeId, scene);
    const body = type.build(root);
    body.overlayColor = new Color3(1, 1, 1);
    body.overlayAlpha = 0.85;
    const half = [cfg.size[0] / 2, cfg.size[1] / 2, cfg.size[2] / 2];
    const enemy = {
      id,
      type: typeId,
      cfg,
      root,
      body,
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
      attackTimer: cfg.attackWindup ?? 0,
      fireTimer: cfg.firstShotDelay ?? 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: cfg.strafeSwitchTime ?? 0,
    };
    list.push(enemy);
    syncMesh(enemy);
    return enemy;
  }

  function syncMesh(e) {
    e.root.position.set(e.pos[0], e.pos[1] - e.half[1], e.pos[2]);
    e.root.rotation.y = e.yaw;
  }

  function remove(e) {
    e.root.dispose();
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

  /** Damage an enemy (waking it). Returns true if it died. */
  function damage(e, amount) {
    wake(e);
    e.health -= amount;
    e.hitFlash = HIT_FLASH_TIME;
    e.body.renderOverlay = true;
    if (e.health > 0) return false;
    onKilled(e);
    remove(e);
    return true;
  }

  /** Move horizontally toward (dirX, dirZ) * speed, sliding along the level. */
  function walk(e, dirX, dirZ, speed, dt, { noDrop = false } = {}) {
    if (!noDrop || !flow) {
      moveWithStep(e.pos, e.half, dirX * speed * dt, dirZ * speed * dt, colliders, STEP);
      return;
    }
    const trial = [...e.pos];
    moveWithStep(trial, e.half, dirX * speed * dt, dirZ * speed * dt, colliders, STEP);
    if (!wouldDrop(e, trial)) e.pos.splice(0, 3, ...trial);
  }

  /** Would standing at `pos` mean falling off a ledge? */
  function wouldDrop(e, pos) {
    if (!flow) return false;
    return flow.floorAt(pos[0], pos[2]) < e.pos[1] - e.half[1] - 0.5;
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
    // into the side of your platform: follow the path (ramps, stairs) instead.
    const above = playerFeet > e.pos[1] - e.half[1] + 0.5;
    const pathDir = above ? flow?.direction(e.pos[0], e.pos[2]) : null;
    if (pathDir) {
      walk(e, pathDir[0], pathDir[1], speed, dt);
      return;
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
    const dir = flow?.direction(e.pos[0], e.pos[2]);
    if (dir) walk(e, dir[0], dir[1], speed, dt);
    else walk(e, nx, nz, speed, dt);
  }

  function tick(dt, player) {
    const p = player.state.position;
    for (const e of [...list]) {
      const dx = p[0] - e.pos[0];
      const dz = p[2] - e.pos[2];
      const dist = Math.hypot(dx, dz) || 1e-6;
      const nx = dx / dist;
      const nz = dz / dist;

      e.sightTimer -= dt;
      if (e.sightTimer <= 0) {
        e.sightTimer = E.sightCheckInterval;
        e.canSee = lineOfSight(e, p);
      }

      if (!e.awake) {
        if (dist <= E.wakeDistance || e.canSee) wake(e);
      }

      if (e.awake) {
        e.yaw = Math.atan2(dx, dz);
        const spd = e.cfg.speed * (e.speedScale ?? 1); // walk-in fridges slow enemies down
        if (e.type === 'moldyDough') {
          const { cfg } = e;
          // It can only reach you if your feet are below its middle, so standing on
          // a counter or flour sacks keeps you out of reach.
          const feet = p[1] - player.half[1];
          const canReach = feet < e.pos[1];
          if (dist > cfg.attackRange * 0.85) approach(e, p, nx, nz, spd, dt, feet);
          else if (!canReach) {
            // Right below you: if there's a way up (a ramp or stairs), take it.
            const dir = flow?.direction(e.pos[0], e.pos[2]);
            if (dir) walk(e, dir[0], dir[1], spd, dt);
          }
          if (dist <= cfg.attackRange && canReach) {
            e.attackTimer -= dt;
            if (e.attackTimer <= 0) {
              onMeleeHit(cfg.damage, [e.pos[0], e.pos[1], e.pos[2]]);
              e.attackTimer = cfg.attackCooldown;
            }
          } else {
            e.attackTimer = Math.max(e.attackTimer, cfg.attackWindup);
          }
        } else {
          const { cfg } = e;
          if (!e.canSee) {
            // Find a way to where it can see you.
            approach(e, p, nx, nz, spd, dt, p[1] - player.half[1]);
          } else if (dist > cfg.maxDistance) {
            walk(e, nx, nz, spd, dt, { noDrop: true });
          } else if (dist < cfg.minDistance) {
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
              if (raycast(origin, dir, colliders) > len) {
                onSpit(origin, dir);
                e.fireTimer = cfg.fireInterval;
              } else {
                e.fireTimer = 0.25;
              }
            } else {
              e.fireTimer = 0.25; // try again soon
            }
          }
        }
      }

      fall(e, dt);

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0) e.body.renderOverlay = false;
      }
      syncMesh(e);
    }

    // Light push apart so enemies don't stack inside each other.
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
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
  }

  return { list, setLevel, spawn, damage, wake, wakeAll, tick, raycastEnemies, clear };
}
