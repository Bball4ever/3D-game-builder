import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CONFIG } from '../config.js';
import { getSensitivity } from '../input/settings.js';
import { moveAxis, moveWithStep, slideOff, snapDown } from '../physics/collision.js';

const MOVE = CONFIG.move;
const DASH = CONFIG.move.dash;
const LV = CONFIG.level;

/**
 * First-person movement: velocity, gravity, ground check and jumping. The game
 * calls step(dt) at a fixed rate and render(alpha) every frame. The player is a
 * box that collides with the level's colliders (see physics/collision.js).
 */
export function createPlayer(scene, input, colliders = []) {
  const half = [MOVE.width / 2, MOVE.height / 2, MOVE.width / 2];

  const camera = new FreeCamera('playerCamera', Vector3.Zero(), scene);
  camera.inputs.clear(); // driven by this controller, not Babylon's inputs
  camera.minZ = 0.05;
  camera.fov = CONFIG.scope.baseFov;

  const state = {
    position: [0, 0, 0], // center of the collision box
    velocity: [0, 0, 0],
    grounded: false,
    yaw: 0, // radians, 0 faces +Z
    pitch: 0, // radians, positive looks down
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    climbing: null, // the ladder you're on, or null
    regrabTimer: 0, // after letting go of a ladder, a moment before you can grab one again
    sliding: false, // standing on a slope too steep to walk
    speedScale: 1, // share of your speed left: the strongest of `slows` (they never stack)
    slows: {}, // each slow's own share of your speed, e.g. { fridge: 0.7, vent: 0.3 } (set by hazards and bosses)
    onGrease: false, // standing on a grease spill: you barely grip the floor
    onIce: false, // standing on ice: even less grip
    lookScale: 1, // mouse turns slower while scoped, so aiming feels the same
    dashTime: 0, // seconds left in the current dash burst (0 = not dashing)
    dashDir: [0, 0, 0], // the burst's direction (x, y, z): where you looked
    dashRise: 0, // meters this burst has lifted you so far (at most dash.lift)
    dashWait: 0, // seconds until Dash is ready again
    airDashes: DASH.airDashes, // dashes left before you land again
    dashes: 0, // dashes so far (for effects and tests)
  };
  let ladders = [];
  const prevPos = [0, 0, 0];
  let walkSpeed = MOVE.walkSpeed; // the shop's speed upgrade changes this
  let dashCooldown = DASH.cooldown; // the shop's Dash cooldown upgrade changes this

  /** Apply mouse movement. Call once per frame while playing. */
  function look() {
    const { x, y } = input.takeMouseDelta();
    const k = MOVE.mouseRadiansPerPixel * getSensitivity() * state.lookScale;
    state.yaw += x * k;
    state.pitch = Math.max(-MOVE.maxPitch, Math.min(MOVE.maxPitch, state.pitch + y * k));
  }

  function step(dt) {
    const v = state.velocity;
    const pos = state.position;

    // Desired horizontal velocity from input, relative to where we look.
    let fx = 0;
    let fz = 0;
    if (input.isDown('forward')) fz += 1;
    if (input.isDown('back')) fz -= 1;
    if (input.isDown('right')) fx += 1;
    if (input.isDown('left')) fx -= 1;
    const len = Math.hypot(fx, fz);
    let wishX = 0;
    let wishZ = 0;
    state.speedScale = Math.min(1, ...Object.values(state.slows));
    const speed = walkSpeed * state.speedScale;
    if (len > 0) {
      const sin = Math.sin(state.yaw);
      const cos = Math.cos(state.yaw);
      fx /= len;
      fz /= len;
      wishX = (fz * sin + fx * cos) * speed;
      wishZ = (fz * cos - fx * sin) * speed;
    }

    const feet = pos[1] - half[1];
    state.regrabTimer = Math.max(0, state.regrabTimer - dt);

    // Ladders: walk into one while facing it and it grabs you. Then you climb
    // up on your own, stop at the top, and only a jump gets you off.
    if (state.climbing && !onLadder(state.climbing, feet)) state.climbing = null;
    if (!state.climbing && state.regrabTimer <= 0 && len > 0) {
      for (const l of ladders) {
        const facing = Math.sin(state.yaw) * l.dir[0] + Math.cos(state.yaw) * l.dir[2];
        const into = (wishX * l.dir[0] + wishZ * l.dir[2]) / speed; // 1 = walking straight at it
        if (facing > 0.5 && into > 0.5 && feet < l.top - 0.05 && onLadder(l, feet)) {
          state.climbing = l;
          state.sliding = false;
          break;
        }
      }
    }
    if (state.climbing && input.pressed('jump')) {
      // Jump off the way you're looking (only the flat part of it), plus a little up.
      state.climbing = null;
      state.regrabTimer = 0.4;
      v[0] = Math.sin(state.yaw) * LV.ladderJumpSpeed;
      v[2] = Math.cos(state.yaw) * LV.ladderJumpSpeed;
      v[1] = LV.ladderJumpUp;
      state.jumpBufferTimer = 0;
      state.coyoteTimer = 0;
      state.grounded = false;
    }
    if (state.climbing) {
      wishX = 0;
      wishZ = 0;
    }

    // Dash: a short burst where you're looking, up and down too. Looking up
    // lifts you (at most dash.lift), like a double jump in the air; looking
    // down in the air drives you down, but on the ground it stays flat. On the
    // ground any time it's ready; in the air once per jump or fall, given back
    // when you land. Not on a ladder.
    state.dashWait = Math.max(0, state.dashWait - dt);
    if (state.grounded) state.airDashes = DASH.airDashes;
    if (state.climbing) state.dashTime = 0;
    if (input.pressed('dash') && !state.climbing && state.dashWait <= 0 && (state.grounded || state.airDashes > 0)) {
      const flat = Math.cos(state.pitch);
      let dx = Math.sin(state.yaw) * flat;
      let dz = Math.cos(state.yaw) * flat;
      let dy = -Math.sin(state.pitch); // (positive pitch looks down)
      if (state.grounded && dy < 0) {
        // On the ground, looking down: flat, the full distance (not into the floor).
        dy = 0;
        dx = Math.sin(state.yaw);
        dz = Math.cos(state.yaw);
      }
      state.dashDir = [dx, dy, dz];
      state.dashRise = 0;
      state.dashTime = DASH.time;
      state.dashWait = dashCooldown;
      if (!state.grounded) state.airDashes--;
      state.dashes++;
    }
    const dashing = state.dashTime > 0;
    if (dashing) {
      // Slows (frost, the fridge) shorten it, like they slow your walking.
      const burst = (DASH.distance / DASH.time) * state.speedScale;
      v[0] = state.dashDir[0] * burst;
      v[2] = state.dashDir[2] * burst;
      if (state.dashDir[1] !== 0) {
        // Up or down: the burst replaces gravity. Rising stops at dash.lift.
        let vy = state.dashDir[1] * burst;
        if (vy > 0) {
          vy = Math.min(vy, Math.max(0, DASH.lift - state.dashRise) / dt);
          state.dashRise += vy * dt;
        }
        v[1] = vy;
      }
      state.dashTime = Math.max(0, state.dashTime - dt);
      if (state.dashTime === 0) {
        if (v[1] > 0) v[1] = 0; // no keeping the lift either: you fall from where it took you
        // Back to normal speed: no keeping the burst across ice or through the air.
        const h = Math.hypot(v[0], v[2]);
        if (h > speed) {
          v[0] *= speed / h;
          v[2] *= speed / h;
        }
      }
    }

    // Accelerate toward it: snappy on the ground, limited control in the air
    // (no input in the air keeps your momentum).
    const footing = state.grounded && !state.sliding;
    if (!dashing && (footing || state.climbing || (len > 0 && !state.sliding))) {
      const grip = !footing
        ? MOVE.groundAccel
        : state.onIce
          ? CONFIG.hazards.ice.grip
          : state.onGrease
            ? CONFIG.hazards.grease.grip
            : MOVE.groundAccel;
      const accel = footing || state.climbing ? grip : MOVE.airAccel;
      const dx = wishX - v[0];
      const dz = wishZ - v[2];
      const d = Math.hypot(dx, dz);
      const maxDelta = accel * dt;
      if (d <= maxDelta) {
        v[0] = wishX;
        v[2] = wishZ;
      } else {
        v[0] += (dx / d) * maxDelta;
        v[2] += (dz / d) * maxDelta;
      }
    }

    // Jump: only from the ground, once per press. Coyote time and a short
    // buffer make it forgiving without allowing a second jump in the air.
    if (input.pressed('jump') && !state.climbing) state.jumpBufferTimer = MOVE.jumpBuffer;
    state.coyoteTimer = footing ? MOVE.coyoteTime : Math.max(0, state.coyoteTimer - dt);
    if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
      v[1] = Math.sqrt(2 * MOVE.gravity * MOVE.jumpHeight);
      state.grounded = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
    }
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);

    if (state.climbing) {
      // No gravity on a ladder: climb up on your own and hold at the top.
      const l = state.climbing;
      v[0] = 0;
      v[2] = 0;
      v[1] = feet >= l.top + 0.15 ? 0 : LV.climbSpeed;
      if (v[1] > 0 && feet + v[1] * dt > l.top + 0.15) v[1] = (l.top + 0.15 - feet) / dt;
    } else {
      // Gravity always pulls (except during an up or down dash, which sets its
      // own speed); landing on something zeroes it again.
      if (!(dashing && state.dashDir[1] !== 0)) v[1] = Math.max(v[1] - MOVE.gravity * dt, -MOVE.maxFallSpeed);
    }

    // Move one axis at a time against the level.
    prevPos[0] = pos[0];
    prevPos[1] = pos[1];
    prevPos[2] = pos[2];
    const wasGrounded = state.grounded && v[1] <= 0;
    // On the ground you step up small ledges; slopes you can walk lift you as you go.
    const { hitX, hitZ } = moveWithStep(pos, half, v[0] * dt, v[2] * dt, colliders, footing ? LV.stepHeight : 0);
    if (hitX) v[0] = 0;
    if (hitZ) v[2] = 0;
    const falling = v[1] < 0;
    const hitY = moveAxis(pos, half, 1, v[1] * dt, colliders);
    if (hitY) v[1] = 0; // landed, or bumped your head
    let ground = falling ? hitY : null;
    if (!ground && wasGrounded && !state.climbing) {
      // Walking down a slope or stairs: stay on the ground instead of hopping off.
      ground = snapDown(pos, half, colliders, LV.stepHeight + Math.hypot(v[0], v[2]) * dt);
    }
    state.grounded = Boolean(ground);
    // Too steep to stand on: slide down it (no walking, no jumping).
    state.sliding = slideOff(ground, v, MOVE.gravity, dt);
  }

  /** Is the player inside a ladder's grab area? */
  function onLadder(l, feet) {
    const p = state.position;
    return p[0] >= l.min[0] && p[0] <= l.max[0] && p[2] >= l.min[2] && p[2] <= l.max[2] && feet >= l.min[1] - 0.1 && feet <= l.max[1];
  }

  /** Place the camera, smoothed between the last two steps (alpha 0..1). */
  function render(alpha) {
    const p = state.position;
    camera.position.set(
      prevPos[0] + (p[0] - prevPos[0]) * alpha,
      prevPos[1] + (p[1] - prevPos[1]) * alpha + MOVE.eyeHeight - half[1],
      prevPos[2] + (p[2] - prevPos[2]) * alpha,
    );
    camera.rotation.set(state.pitch, state.yaw, 0);
  }

  /** Teleport to a feet position and look direction, with no velocity. */
  function reset([x, feetY, z], yaw = 0) {
    state.position[0] = prevPos[0] = x;
    state.position[1] = prevPos[1] = feetY + half[1];
    state.position[2] = prevPos[2] = z;
    state.velocity.fill(0);
    state.yaw = yaw;
    state.pitch = 0;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.climbing = null;
    state.regrabTimer = 0;
    state.sliding = false;
    state.speedScale = 1;
    state.slows = {};
    state.onGrease = false;
    state.onIce = false;
    state.dashTime = 0;
    state.dashWait = 0;
    state.airDashes = DASH.airDashes;
  }

  /** Eye position and look direction, for shooting. */
  function aim() {
    const p = state.position;
    const cp = Math.cos(state.pitch);
    return {
      origin: [p[0], p[1] - half[1] + MOVE.eyeHeight, p[2]],
      dir: [Math.sin(state.yaw) * cp, -Math.sin(state.pitch), Math.cos(state.yaw) * cp],
    };
  }

  return {
    camera,
    state,
    /** Collide with a new level's geometry. */
    setColliders(c) {
      colliders = c;
    },
    /** Ladders you can climb on this level. */
    setLadders(l) {
      ladders = l;
      state.climbing = null;
    },
    /** Shoot straight up (toaster pads). Air control still steers. */
    launch(vy) {
      state.velocity[1] = vy;
      state.grounded = false;
      state.climbing = null;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
    },
    /** Knocked away (mixer blades): a push that lifts you off the ground. */
    knock(vx, vy, vz) {
      state.velocity[0] = vx;
      state.velocity[1] = vy;
      state.velocity[2] = vz;
      state.grounded = false;
      state.climbing = null;
      state.coyoteTimer = 0;
      state.dashTime = 0; // a knock ends a dash
    },
    /** Walking speed in m/s (move speed upgrades). */
    setWalkSpeed(v) {
      walkSpeed = v;
    },
    /** Seconds between dashes (the Dash cooldown upgrade). */
    setDashCooldown(v) {
      dashCooldown = v;
    },
    /** For the HUD: how charged Dash is (0..1, 1 = ready) and whether it can go now. */
    dashInfo() {
      const charge = dashCooldown > 0 ? 1 - state.dashWait / dashCooldown : 1;
      const usable = state.dashWait <= 0 && !state.climbing && (state.grounded || state.airDashes > 0);
      return { charge, left: state.dashWait, ready: state.dashWait <= 0, usable, dashing: state.dashTime > 0 };
    },
    half,
    look,
    step,
    render,
    reset,
    aim,
    /** Height of the feet above y = 0. */
    get feetY() {
      return state.position[1] - half[1];
    },
  };
}
