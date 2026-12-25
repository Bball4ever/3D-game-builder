import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CONFIG } from '../config.js';
import { getSensitivity } from '../input/settings.js';
import { moveAxis, moveWithStep, slideOff, snapDown } from '../physics/collision.js';

const MOVE = CONFIG.move;
const DASH = CONFIG.move.dash;
const LV = CONFIG.level;
const LADDER_POINT = Math.cos(Math.PI / 3); // within 60° (flat) counts as pointing at the ladder
const LADDER_OVER = 0.15; // the climb ends with your feet this far over the top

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
    belt: null, // the push [x, z] m/s of the conveyor belt you stand on (set by hazards), or null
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
  let stepOff = null; // set when you climb over a ladder's top: the velocity you step off with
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

    // Ladders: from the floor at its foot, walk into one while facing it and
    // it grabs you (never in mid-air). On it, forward climbs up, back climbs
    // down, and with neither you hold still; the side keys do nothing. At the
    // top you step off the way you face; at the foot, back walks you off. A
    // jump or a dash lets go: pointing at the ladder you just drop, otherwise
    // you jump or dash the way you're looking.
    if (state.climbing && !onLadder(state.climbing, feet)) state.climbing = null;
    const onFloor = state.grounded || state.coyoteTimer > 0;
    if (!state.climbing && state.regrabTimer <= 0 && len > 0 && onFloor) {
      for (const l of ladders) {
        const into = (wishX * l.dir[0] + wishZ * l.dir[2]) / speed; // 1 = walking straight at it
        if (facingOf(l) > 0.5 && into > 0.5 && feet <= l.base + LV.ladderGrabFromBase && onLadder(l, feet)) {
          grab(l);
          break;
        }
      }
    }
    let ladderDash = false; // dashing off a ladder this step
    let leftLadder = false; // let go of a ladder with a jump or dash press this step (no second use of the press)
    if (state.climbing) {
      const l = state.climbing;
      const atLadder = facingOf(l) >= LADDER_POINT; // looking at the ladder (flat)
      if (input.pressed('jump')) {
        leftLadder = true;
        if (atLadder) letGo(0, 0, 0);
        // Jump off the way you're looking (only the flat part of it), plus a little up.
        else letGo(Math.sin(state.yaw) * LV.ladderJumpSpeed, LV.ladderJumpUp, Math.cos(state.yaw) * LV.ladderJumpSpeed);
        state.jumpBufferTimer = 0;
      } else if (input.pressed('dash') && state.dashWait <= 0 && state.airDashes > 0) {
        leftLadder = true;
        if (atLadder) letGo(0, 0, 0);
        else {
          letGo(0, 0, 0);
          ladderDash = true;
        }
      } else if (input.isDown('back') && !input.isDown('forward') && feet <= l.base + 0.02) {
        letGo(0, 0, 0); // at the foot: back walks you off
      }
    }
    if (state.climbing) {
      wishX = 0;
      wishZ = 0;
    }

    // Dash: a short burst where you're looking, up and down too. Looking up
    // lifts you (at most dash.lift), like a double jump in the air; looking
    // down in the air drives you down, but on the ground it stays flat. On the
    // ground any time it's ready; in the air once per jump or fall, given back
    // when you land. On a ladder it lets go first (above), and always uses up
    // your air dash.
    state.dashWait = Math.max(0, state.dashWait - dt);
    if (state.grounded && !ladderDash) state.airDashes = DASH.airDashes;
    if (state.climbing) state.dashTime = 0;
    if (ladderDash || (input.pressed('dash') && !state.climbing && !leftLadder && state.dashWait <= 0 && (state.grounded || state.airDashes > 0))) {
      const flat = Math.cos(state.pitch);
      let dx = Math.sin(state.yaw) * flat;
      let dz = Math.cos(state.yaw) * flat;
      let dy = -Math.sin(state.pitch); // (positive pitch looks down)
      if (state.grounded && !ladderDash && dy < 0) {
        // On the ground, looking down: flat, the full distance (not into the floor).
        dy = 0;
        dx = Math.sin(state.yaw);
        dz = Math.cos(state.yaw);
      }
      state.dashDir = [dx, dy, dz];
      state.dashRise = 0;
      state.dashTime = DASH.time;
      state.dashWait = dashCooldown;
      if (!state.grounded || ladderDash) state.airDashes--;
      if (ladderDash) state.grounded = false;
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
    if (input.pressed('jump') && !state.climbing && !leftLadder) state.jumpBufferTimer = MOVE.jumpBuffer;
    state.coyoteTimer = footing ? MOVE.coyoteTime : Math.max(0, state.coyoteTimer - dt);
    if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
      v[1] = Math.sqrt(2 * MOVE.gravity * MOVE.jumpHeight);
      state.grounded = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
    }
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);

    if (state.climbing) {
      // No gravity on a ladder. Slows slow climbing too (the strongest wins).
      const l = state.climbing;
      const up = input.isDown('forward') ? 1 : 0;
      const down = input.isDown('back') ? 1 : 0;
      v[0] = 0;
      v[2] = 0;
      v[1] = (up - down > 0 ? LV.climbSpeed : up - down < 0 ? -LV.climbDownSpeed : 0) * state.speedScale;
      if (v[1] < 0 && feet + v[1] * dt < l.base) v[1] = (l.base - feet) / dt;
      if (v[1] > 0 && feet + v[1] * dt >= l.top + LADDER_OVER) {
        // Over the top: let go. Facing the top (within 90°, flat) you step off
        // onto it, with at least ladderStepOffMin toward it; facing away you fall.
        v[1] = (l.top + LADDER_OVER - feet) / dt;
        if (facingOf(l) >= 0) {
          let sx = Math.sin(state.yaw) * LV.ladderStepOffSpeed;
          let sz = Math.cos(state.yaw) * LV.ladderStepOffSpeed;
          const along = sx * l.dir[0] + sz * l.dir[2];
          if (along < LV.ladderStepOffMin) {
            sx += l.dir[0] * (LV.ladderStepOffMin - along);
            sz += l.dir[2] * (LV.ladderStepOffMin - along);
          }
          stepOff = [sx, LV.ladderStepOffUp, sz];
        } else stepOff = [0, 0, 0];
      }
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
    // A conveyor belt under you (Step 25) adds its push to this step's move, not to your speed.
    const belt = footing && !state.climbing ? state.belt : null;
    const { hitX, hitZ } = moveWithStep(pos, half, (v[0] + (belt?.[0] ?? 0)) * dt, (v[2] + (belt?.[1] ?? 0)) * dt, colliders, footing ? LV.stepHeight : 0);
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
    if (stepOff) {
      letGo(...stepOff);
      stepOff = null;
    }
  }

  /** How much you face a ladder's way (flat look direction): 1 = straight at it. */
  function facingOf(l) {
    return Math.sin(state.yaw) * l.dir[0] + Math.cos(state.yaw) * l.dir[2];
  }

  /** Grab a ladder: snap to its middle, ladderSnap from its face (sliding, so never into a wall). */
  function grab(l) {
    state.climbing = l;
    state.sliding = false;
    const p = state.position;
    moveAxis(p, half, 0, l.face[0] - l.dir[0] * LV.ladderSnap - p[0], colliders);
    moveAxis(p, half, 2, l.face[1] - l.dir[2] * LV.ladderSnap - p[2], colliders);
    state.velocity.fill(0);
  }

  /** Let go of the ladder with this velocity. */
  function letGo(vx, vy, vz) {
    state.climbing = null;
    state.regrabTimer = 0.4;
    state.velocity[0] = vx;
    state.velocity[1] = vy;
    state.velocity[2] = vz;
    state.coyoteTimer = 0;
    state.grounded = false;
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
    state.belt = null;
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
      const usable = state.dashWait <= 0 && (state.climbing ? state.airDashes > 0 : state.grounded || state.airDashes > 0);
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
