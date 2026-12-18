import { CONFIG } from '../config.js';
import { moveAxis, raycast, raycastBox } from '../physics/collision.js';

const HZ = CONFIG.hazards;

/**
 * Kitchen hazards on the current level, stepped with the game's fixed tick:
 *   burners  stove burners flare up in a wave; standing on one when it flares hurts
 *   ovens    oven doors under stoves; the closer you are, the faster you lose health
 *   fridge   walk-in fridge floors slow you (and enemies) the longer you stay
 *   mixers   spinning blades hurt and knock you back
 *   grease   spills where you barely grip the floor (just you)
 *   cookers  pressure cookers that blow up when shot or caught in a blast
 * Everything that hurts you hurts enemies too.
 *
 * Callbacks: hurtPlayer(amount, from), hurtEnemy(enemy, amount),
 * blast(point, stats) (the game's explosion: damages everyone in range and
 * calls blastCookers so cookers chain), burst(point) (cooker effects).
 */
export function createHazards({ hurtPlayer, hurtEnemy, blast, burst }) {
  let built = null;
  let colliders = [];
  let time = 0;
  let heatTimer = 0;
  const you = { burnKeys: new Set(), mixerCooldown: 0, cold: 0 };

  function setLevel(b) {
    built = b;
    colliders = b.colliders;
    for (const c of built.cookers) c.isCooker = true;
    reset();
  }

  /** Back to the start of a life: cookers back, timers and cold cleared. */
  function reset() {
    time = 0;
    heatTimer = 0;
    you.burnKeys.clear();
    you.mixerCooldown = 0;
    you.cold = 0;
    for (const c of built.cookers) {
      c.alive = true;
      c.fuse = 0;
      c.health = HZ.cooker.health;
      c.node.setEnabled(true);
      if (!colliders.includes(c.box)) colliders.push(c.box);
    }
  }

  // --- Burners ---------------------------------------------------------------
  const B = HZ.burner;
  /** Where in its cycle a burner is: { warning, flaring, id } (id counts flares). */
  function burnerState(b) {
    const offset = (((b.col + b.row) % B.waveSteps) * B.cycle) / B.waveSteps;
    const t = time + offset;
    const phase = t % B.cycle;
    const flaring = phase >= B.cycle - B.flare;
    const warning = !flaring && phase >= B.cycle - B.flare - B.warning;
    return { warning, flaring, id: Math.floor(t / B.cycle) };
  }

  /** Is a box (center, half-extents) standing on burner b? */
  function onBurner(b, pos, half) {
    const feet = pos[1] - half[1];
    return Math.abs(feet - b.pos[1]) < 0.35 && Math.hypot(pos[0] - b.pos[0], pos[2] - b.pos[2]) < B.radius + half[0] * 0.5;
  }

  function tickBurners(player, enemies) {
    const p = player.state.position;
    built.burners.forEach((b, i) => {
      const s = burnerState(b);
      b.glow.setEnabled(s.warning && Math.floor(time * 10) % 2 === 0); // flickering warning
      b.flame.setEnabled(s.flaring);
      if (s.flaring) b.flame.scaling.y = B.flameHeight * (0.85 + 0.15 * Math.sin(time * 40 + i));
      if (!s.flaring) return;
      const key = `${i}:${s.id}`;
      if (onBurner(b, p, player.half) && !you.burnKeys.has(key)) {
        you.burnKeys.add(key);
        hurtPlayer(B.damage, b.pos);
      }
      for (const e of [...enemies.list]) {
        e.burnKeys ??= new Set();
        if (onBurner(b, e.pos, e.half) && !e.burnKeys.has(key)) {
          e.burnKeys.add(key);
          hurtEnemy(e, B.damage);
        }
      }
    });
    // Old flares can be forgotten.
    if (you.burnKeys.size > 64) you.burnKeys.clear();
  }

  // --- Ovens -----------------------------------------------------------------
  const O = HZ.oven;
  /** Heat damage per second at a body center, from the hottest oven that can see it. */
  function heatAt(center) {
    let best = 0;
    let from = null;
    for (const o of built.ovens) {
      const d = Math.hypot(center[0] - o.pos[0], center[1] - o.pos[1], center[2] - o.pos[2]);
      if (d >= O.reach) continue;
      const rate = O.damagePerSecond * (1 - d / O.reach);
      if (rate <= best) continue;
      const dir = [(center[0] - o.pos[0]) / d, (center[1] - o.pos[1]) / d, (center[2] - o.pos[2]) / d];
      if (d > 0.05 && raycast(o.pos, dir, colliders) < d - 0.1) continue; // a wall in the way
      best = rate;
      from = o.pos;
    }
    return { rate: best, from };
  }

  function tickOvens(dt, player, enemies) {
    heatTimer += dt;
    if (heatTimer < O.tick || !built.ovens.length) return;
    heatTimer -= O.tick;
    const h = heatAt(player.state.position);
    if (h.rate > 0) hurtPlayer(h.rate * O.tick, h.from);
    for (const e of [...enemies.list]) {
      const eh = heatAt(e.pos);
      if (eh.rate > 0) hurtEnemy(e, eh.rate * O.tick);
    }
  }

  // --- Walk-in fridge and grease ---------------------------------------------
  const F = HZ.fridge;
  const chill = (cold, inside, dt) =>
    inside ? Math.min(1, cold + dt / F.slowTime) : Math.max(0, cold - dt / F.recoverTime);
  const speedFor = (cold) => 1 - (1 - F.minSpeed) * cold;

  function tickFloors(dt, player, enemies) {
    const p = player.state.position;
    const look = built.floorLookAt(p[0], p[2], player.feetY);
    you.cold = chill(you.cold, look === 'cold', dt);
    player.state.speedScale = speedFor(you.cold);
    player.state.onGrease = look === 'grease';
    for (const e of enemies.list) {
      const inside = built.floorLookAt(e.pos[0], e.pos[2], e.pos[1] - e.half[1]) === 'cold';
      e.cold = chill(e.cold ?? 0, inside, dt);
      e.speedScale = speedFor(e.cold);
    }
  }

  // --- Mixers ----------------------------------------------------------------
  const MX = HZ.mixer;
  /** Is a body hit by a mixer's blades at angle a? Returns the push direction [x, z] or null. */
  function bladeHit(m, a, pos, half) {
    const feet = pos[1] - half[1];
    const top = pos[1] + half[1];
    if (feet > m.pos[1] + MX.bladeTop || top < m.pos[1] + 0.3) return null;
    const rx = pos[0] - m.pos[0];
    const rz = pos[2] - m.pos[2];
    const dist = Math.hypot(rx, rz);
    if (dist < 0.1 || dist > MX.reach + half[0]) return null;
    // Blade direction in the world for a Babylon rotation.y of a: local +x turns to (cos a, -sin a).
    const dx = Math.cos(a);
    const dz = -Math.sin(a);
    const along = rx * dx + rz * dz;
    const perp = Math.abs(rx * dz - rz * dx);
    if (Math.abs(along) < 0.3 || perp > half[0] + 0.12) return null;
    return [rx / dist, rz / dist];
  }

  function tickMixers(dt, player, enemies) {
    const a = time * MX.spinSpeed * Math.PI * 2;
    you.mixerCooldown = Math.max(0, you.mixerCooldown - dt);
    const p = player.state.position;
    for (const m of built.mixers) {
      m.spinner.rotation.y = a;
      const push = you.mixerCooldown <= 0 && bladeHit(m, a, p, player.half);
      if (push) {
        you.mixerCooldown = MX.hitCooldown;
        player.knock(push[0] * MX.knockback, MX.knockUp, push[1] * MX.knockback);
        hurtPlayer(MX.damage, m.pos);
      }
      for (const e of [...enemies.list]) {
        e.mixerCooldown = Math.max(0, (e.mixerCooldown ?? 0) - dt / built.mixers.length);
        if (e.mixerCooldown > 0) continue;
        const ep = bladeHit(m, a, e.pos, e.half);
        if (!ep) continue;
        e.mixerCooldown = MX.hitCooldown;
        e.knock = [ep[0] * MX.knockback, ep[1] * MX.knockback];
        e.vy = MX.knockUp;
        hurtEnemy(e, MX.damage);
      }
    }
  }

  // --- Pressure cookers ------------------------------------------------------
  const CK = HZ.cooker;
  const cookerStats = {
    damage: CK.damage,
    splashRadius: CK.splashRadius,
    splashMin: CK.splashMin,
    selfDamageScale: 1,
  };

  /** Nearest living cooker along a ray: { enemy: cooker, t } or null (shots treat it like a target). */
  function raycastCookers(origin, dir) {
    let best = null;
    for (const c of built?.cookers ?? []) {
      if (!c.alive) continue;
      const t = raycastBox(origin, dir, c.box);
      if (t < (best?.t ?? Infinity)) best = { enemy: c, t: Math.max(0, t - 1e-3) };
    }
    return best;
  }

  function damageCooker(c, amount) {
    if (!c.alive) return;
    c.health -= amount;
    if (c.health <= 0) explodeCooker(c);
  }

  function explodeCooker(c) {
    if (!c.alive) return;
    c.alive = false;
    c.fuse = 0;
    c.node.setEnabled(false);
    const i = colliders.indexOf(c.box);
    if (i >= 0) colliders.splice(i, 1);
    burst(c.center);
    blast(c.center, cookerStats);
  }

  /** A blast at `point` with radius R lights the fuse of every cooker it reaches. */
  function blastCookers(point, R) {
    for (const c of built.cookers) {
      if (!c.alive || c.fuse > 0) continue;
      const d = Math.hypot(point[0] - c.center[0], point[1] - c.center[1], point[2] - c.center[2]);
      if (d - 0.7 <= R) c.fuse = d < 0.8 ? 1e-6 : CK.chainDelay; // the one that was hit goes at once
    }
  }

  function tickCookers(dt) {
    for (const c of built.cookers) {
      if (!c.alive) continue;
      c.lid.rotation.z = Math.sin(time * 23 + c.pos[0]) * 0.04; // rattling lid
      if (c.fuse > 0) {
        c.fuse -= dt;
        if (c.fuse <= 0) explodeCooker(c);
      }
    }
  }

  function tick(dt, player, enemies) {
    if (!built) return;
    time += dt;
    tickFloors(dt, player, enemies);
    tickCookers(dt);
    tickBurners(player, enemies);
    tickOvens(dt, player, enemies);
    tickMixers(dt, player, enemies);
  }

  return {
    setLevel,
    reset,
    tick,
    raycastCookers,
    damageCooker,
    blastCookers,
    /** How cold you are, 0..1 (for tests and the HUD). */
    get cold() {
      return you.cold;
    },
    get time() {
      return time;
    },
    burnerState,
  };
}

/** Push an enemy that a mixer knocked away (called from the enemies' gravity step). */
export function applyKnock(e, colliders, dt) {
  if (!e.knock) return;
  moveAxis(e.pos, e.half, 0, e.knock[0] * dt, colliders);
  moveAxis(e.pos, e.half, 2, e.knock[1] * dt, colliders);
  const k = Math.exp(-6 * dt);
  e.knock[0] *= k;
  e.knock[1] *= k;
  if (Math.hypot(e.knock[0], e.knock[1]) < 0.2) e.knock = null;
}
