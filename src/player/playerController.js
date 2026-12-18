import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { getSensitivity } from '../input/settings.js';
import { moveAxis } from '../physics/collision.js';

// All movement tuning lives here.
export const MOVE = {
  tickRate: 60, // fixed physics steps per second
  walkSpeed: 6, // m/s
  groundAccel: 60, // m/s² toward the target velocity while grounded (also acts as friction)
  airAccel: 12, // m/s² of air control
  gravity: 25, // m/s²
  jumpHeight: 2.4, // m the feet rise at the top of a jump: clears 2 m boxes, not 3 m
  maxFallSpeed: 50, // m/s
  coyoteTime: 0.1, // s after leaving a ledge you can still jump
  jumpBuffer: 0.1, // s a jump press is remembered before landing
  width: 0.8, // m, player collision box is width × height × width
  height: 1.8, // m
  eyeHeight: 1.6, // m above the feet
  mouseRadiansPerPixel: 0.002, // at sensitivity 1
  maxPitch: (89 * Math.PI) / 180,
};

/**
 * Custom first-person movement: velocity, gravity, ground check and jumping on
 * a fixed timestep. The player is a box that collides with the level's
 * colliders (see physics/collision.js), resolved one axis at a time.
 */
export function createPlayer(scene, input, colliders, spawn = [0, 0, -10]) {
  const half = [MOVE.width / 2, MOVE.height / 2, MOVE.width / 2];
  const dt = 1 / MOVE.tickRate;

  const camera = new FreeCamera('playerCamera', Vector3.Zero(), scene);
  camera.inputs.clear(); // driven by this controller, not Babylon's inputs
  camera.minZ = 0.05;
  camera.fov = 1.2;

  const state = {
    position: [spawn[0], spawn[1] + half[1], spawn[2]], // center of the collision box
    velocity: [0, 0, 0],
    grounded: false,
    yaw: 0, // radians, 0 faces +Z
    pitch: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
  };

  let accumulator = 0;
  const prevPos = [...state.position];

  function look() {
    const { x, y } = input.takeMouseDelta();
    const k = MOVE.mouseRadiansPerPixel * getSensitivity();
    state.yaw += x * k;
    state.pitch = Math.max(-MOVE.maxPitch, Math.min(MOVE.maxPitch, state.pitch + y * k));
  }

  function step() {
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
      wishX = (fz * sin + fx * cos) * MOVE.walkSpeed;
      wishZ = (fz * cos - fx * sin) * MOVE.walkSpeed;
    }

    // Accelerate toward it: snappy on the ground, limited control in the air
    // (no input in the air keeps your momentum).
    if (state.grounded || len > 0) {
      const accel = state.grounded ? MOVE.groundAccel : MOVE.airAccel;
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
    if (input.pressed('jump')) state.jumpBufferTimer = MOVE.jumpBuffer;
    state.coyoteTimer = state.grounded ? MOVE.coyoteTime : Math.max(0, state.coyoteTimer - dt);
    if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
      v[1] = Math.sqrt(2 * MOVE.gravity * MOVE.jumpHeight);
      state.grounded = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
    }
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);

    // Gravity always pulls; landing on something zeroes it again.
    v[1] = Math.max(v[1] - MOVE.gravity * dt, -MOVE.maxFallSpeed);

    // Move one axis at a time against the level.
    prevPos[0] = pos[0];
    prevPos[1] = pos[1];
    prevPos[2] = pos[2];
    if (moveAxis(pos, half, 0, v[0] * dt, colliders)) v[0] = 0;
    if (moveAxis(pos, half, 2, v[2] * dt, colliders)) v[2] = 0;
    const falling = v[1] < 0;
    const hitY = moveAxis(pos, half, 1, v[1] * dt, colliders);
    state.grounded = hitY && falling; // ground check: blocked while moving down
    if (hitY) v[1] = 0; // landed, or bumped head
  }

  function update(frameSeconds) {
    look();
    accumulator += Math.min(frameSeconds, 0.25); // avoid a spiral after a long pause
    while (accumulator >= dt) {
      step();
      accumulator -= dt;
    }
    input.endFrame();

    // Smooth the camera between physics steps.
    const a = accumulator / dt;
    const p = state.position;
    camera.position.set(
      prevPos[0] + (p[0] - prevPos[0]) * a,
      prevPos[1] + (p[1] - prevPos[1]) * a + MOVE.eyeHeight - half[1],
      prevPos[2] + (p[2] - prevPos[2]) * a,
    );
    camera.rotation.set(state.pitch, state.yaw, 0);
  }

  return {
    camera,
    state,
    update,
    /** Height of the feet above y = 0. */
    get feetY() {
      return state.position[1] - half[1];
    },
    /** Teleport, e.g. to respawn. */
    setPosition(x, feetY, z) {
      state.position[0] = prevPos[0] = x;
      state.position[1] = prevPos[1] = feetY + half[1];
      state.position[2] = prevPos[2] = z;
      state.velocity.fill(0);
    },
  };
}
