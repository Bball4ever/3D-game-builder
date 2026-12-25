// Step 22: squash, stretch and bounce for the Models look. It all moves the
// enemy's "motion" node (between its root and its model), never its hit box,
// so today's warnings (swelling, coiling, the shield lift) still work on top.
import { CONFIG } from '../../config.js';

const L = CONFIG.looks;

/** Walking enemies bounce; these already move on their own, so they don't. */
export const HOPS = new Set(['moldyDough', 'crumbSpitter', 'yeastBomb', 'staleLoaf', 'sprinkle', 'waffleGuard', 'cinnamonSwirl', 'iceCreamScoop', 'cookieShard', 'toySnowman']);
/** These pop or split when they die, so they don't splat. */
export const NO_SPLAT = new Set(['yeastBomb', 'popcornKernel', 'fortuneCookie']);

/**
 * Is it showing an attack warning right now? Only during each enemy's
 * existing warning time, so warnings never get shorter. Returns
 * { lean } (radians to lean back) or null.
 */
export function tellOf(e) {
  switch (e.type) {
    case 'moldyDough':
    case 'sprinkle':
      return e.biting && e.attackTimer <= L.biteTell ? { lean: (L.stretchLean * Math.PI) / 180 } : null;
    case 'crumbSpitter':
      return e.awake && e.canSee && e.fireTimer <= L.biteTell ? { lean: (L.stretchLean * Math.PI) / 180 } : null;
    case 'staleLoaf':
      return e.windup > 0 ? { lean: 0 } : null; // it already rears back: just the stretch
    case 'waffleGuard':
    case 'cinnamonSwirl': // its coil
    case 'iceCreamScoop': // its arm pull
    case 'toySnowman': // its arm pull
      return e.windup > 0 ? { lean: (L.stretchLean * Math.PI) / 180 } : null;
    case 'windupMouse':
      return e.mode === 'skid' ? { lean: (L.stretchLean * Math.PI) / 180 } : null; // its skid
    case 'sourdoughStarter':
      return e.rattling ? { lean: 0 } : null; // its lid rattle (a jar doesn't lean)
    default:
      return null;
  }
}

/** A fresh motion state for an enemy. */
export const motionState = (e) => ({ x: e.pos[0], z: e.pos[2], walked: 0, blend: 0, squish: 0 });

/** A hit: squish (a new hit restarts it; it never adds). */
export function squish(e) {
  if (e.mo) e.mo.squish = L.squishTime;
}

/** Move the motion node for this frame: a hop, a squish or a stretch. */
export function stepMotion(e, dt) {
  const s = e.mo;
  const m = e.motion;
  let y = 0;
  let tall = 1;
  let wide = 1;
  let lean = 0;
  if (HOPS.has(e.type)) {
    const d = Math.hypot(e.pos[0] - s.x, e.pos[2] - s.z);
    const moving = e.grounded && dt > 0 && d / dt > 0.3;
    s.blend = Math.min(1, Math.max(0, s.blend + (moving ? dt : -dt) * 6));
    if (moving) s.walked += d;
    const k = Math.abs(Math.sin((Math.PI * s.walked) / L.hopEvery));
    y = L.hopHeight * k * s.blend;
    const sq = L.hopSquash * (1 - k) * s.blend; // squashes as it lands
    tall = 1 - sq;
    wide = 1 + sq / 2;
  }
  s.x = e.pos[0];
  s.z = e.pos[2];
  const tell = tellOf(e);
  if (s.squish > 0) {
    // A squish shows over a stretch, then it goes back to the stretch.
    s.squish -= dt;
    tall = L.squishTall;
    wide = L.squishWide;
  } else if (tell) {
    tall = L.stretchTall;
    wide = L.stretchWide;
    lean = tell.lean;
  }
  m.position.y = y;
  m.scaling.set(wide, tall, wide);
  m.rotation.x = -lean;
}

/** A dying model's splat: flattens and spreads over splatTime. Returns true when done. */
export function stepSplat(sp, dt) {
  sp.t += dt;
  const k = Math.min(1, sp.t / L.splatTime);
  const tall = 1 + (L.splatTall - 1) * k;
  const wide = 1 + (L.splatWide - 1) * k;
  sp.node.scaling.set(sp.wide * wide, sp.tall * tall, sp.wide * wide);
  return k >= 1;
}
