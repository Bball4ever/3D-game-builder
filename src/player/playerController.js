import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CONFIG } from '../config.js';
import { getSensitivity } from '../input/settings.js';
import { moveAxis, moveWithStep } from '../physics/collision.js';

const MOVE = CONFIG.move;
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
  camera.fov = 1.2;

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
  };
  let ladders = [];
  const prevPos = [0, 0, 0];
  let walkSpeed = MOVE.walkSpeed; // the shop's speed upgrade changes this

  /** Apply mouse movement. Call once per frame while playing. */
  function look() {
    const { x, y } = input.takeMouseDelta();
    const k = MOVE.mouseRadiansPerPixel * getSensitivity();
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
    if (len > 0) {
      const sin = Math.sin(state.yaw);
      const cos = Math.cos(state.yaw);
      fx /= len;
      fz /= len;
      wishX = (fz * sin + fx * cos) * walkSpeed;
      wishZ = (fz * cos - fx * sin) * walkSpeed;
    }

    const feet = pos[1] - half[1];
    const wantUp = input.isDown('forward');
    const wantDown = input.isDown('back');
    state.regrabTimer = Math.max(0, state.regrabTimer - dt);

    // Ladders: walk into one while facing it and hold forward to climb.
    if (state.climbing && !onLadder(state.climbing, feet)) state.climbing = null;
    if (!state.climbing && state.regrabTimer <= 0 && wantUp) {
      for (const l of ladders) {
        const facing = Math.sin(state.yaw) * l.dir[0] + Math.cos(state.yaw) * l.dir[2];
        if (facing > 0.35 && feet < l.top - 0.05 && onLadder(l, feet)) {
          state.climbing = l;
          break;
        }
      }
    }
    if (state.climbing && input.pressed('jump')) {
      // Let go with a small push away from the ladder.
      const l = state.climbing;
      state.climbing = null;
      state.regrabTimer = 0.4;
      v[0] = -l.dir[0] * 4;
      v[2] = -l.dir[2] * 4;
      v[1] = 3;
      state.jumpBufferTimer = 0;
    }

    // Accelerate toward it: snappy on the ground, limited control in the air
    // (no input in the air keeps your momentum).
    if (state.grounded || state.climbing || len > 0) {
      const accel = state.grounded || state.climbing ? MOVE.groundAccel : MOVE.airAccel;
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
    state.coyoteTimer = state.grounded ? MOVE.coyoteTime : Math.max(0, state.coyoteTimer - dt);
    if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
      v[1] = Math.sqrt(2 * MOVE.gravity * MOVE.jumpHeight);
      state.grounded = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
    }
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);

    if (state.climbing) {
      // No gravity on a ladder: forward climbs, back climbs down. At the top
      // you hold there until you step forward onto the platform.
      const l = state.climbing;
      v[1] = ((wantUp ? 1 : 0) - (wantDown ? 1 : 0)) * LV.climbSpeed;
      if (v[1] > 0 && feet >= l.top + 0.15) v[1] = 0;
    } else {
      // Gravity always pulls; landing on something zeroes it again.
      v[1] = Math.max(v[1] - MOVE.gravity * dt, -MOVE.maxFallSpeed);
    }

    // Move one axis at a time against the level.
    prevPos[0] = pos[0];
    prevPos[1] = pos[1];
    prevPos[2] = pos[2];
    // On the ground you step up small ledges (ramps and stairs are made of these).
    const { hitX, hitZ } = moveWithStep(pos, half, v[0] * dt, v[2] * dt, colliders, state.grounded ? LV.stepHeight : 0);
    if (hitX) v[0] = 0;
    if (hitZ) v[2] = 0;
    const falling = v[1] < 0;
    const hitY = moveAxis(pos, half, 1, v[1] * dt, colliders);
    state.grounded = hitY && falling; // ground check: blocked while moving down
    if (hitY) v[1] = 0; // landed, or bumped head
    if (state.grounded && state.climbing && wantDown) state.climbing = null; // climbed down to the floor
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
    /** Walking speed in m/s (move speed upgrades). */
    setWalkSpeed(v) {
      walkSpeed = v;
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
