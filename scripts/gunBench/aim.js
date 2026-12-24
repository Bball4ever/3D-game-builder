// How the bench bot (and, later, the fight bot) uses each gun: its best
// fighting distance and how it aims. `AIM_SRC` is code that runs inside the
// game page; it expects `g` (window.game) and `rand()` (seeded) in scope.
//
// The bot carries a list of weapons and picks one per target with `pickWeapon`,
// so a later step can add 2-gun loadouts and the melee smack as more entries.

/** Each gun: fighting distance [near, far] and its aim rule. */
export const PLAY = {
  pistol: { near: 6, far: 14, aim: 'body', click: true },
  shotgun: { near: 3, far: 8, aim: 'body', click: true },
  whisk: { near: 6, far: 14, aim: 'body' },
  baguette: { near: 8, far: 14, aim: 'feet', click: true, corner: 'wall' },
  frosting: { near: 3, far: 8, aim: 'body' },
  sniper: { near: 12, far: 35, aim: 'body', click: true, scope: true },
  cutter: { near: 6, far: 14, aim: 'body', click: true, corner: 'bounce' },
  zapper: { near: 6, far: 14, aim: 'body', click: true },
  chili: { near: 6, far: 14, aim: 'body', click: true },
  croissant: { near: 6, far: 16, aim: 'body', click: true },
  gumdrop: { near: 3, far: 8, aim: 'gumdrop', click: true, lob: true },
  mortar: { near: 8, far: 30, aim: 'mortar', click: true, lob: true },
};
/** Smack only: how close it fights, to the target's edge (the smack reaches 2 m from your eyes). */
export const SMACK_PLAY = { near: 0.4, far: 1.4, aim: 'body' };

export const AIM_SRC = `
const PLAY = ${JSON.stringify({ ...PLAY, smack: SMACK_PLAY })};
const CLICK_EVERY = 0.16; // about 6 clicks a second, like a person

/** The weapon to use on a target at distance d: the first in the list whose far reach covers it, else the first. */
function pickWeapon(list, d) {
  return list.find((w) => d <= PLAY[w].far) ?? list[0];
}

/** A random spot around a body (inside its own width about half the time), seen from 'a'. */
function missSpot(a, m, half) {
  const R = Math.max(0.3, half) * Math.SQRT2;
  const ang = rand() * Math.PI * 2;
  const rr = R * Math.sqrt(rand());
  const dx0 = m[0] - a[0], dz0 = m[2] - a[2];
  const len = Math.hypot(dx0, dz0) || 1;
  return [m[0] + (dz0 / len) * Math.cos(ang) * rr, m[1] + Math.sin(ang) * rr, m[2] - (dx0 / len) * Math.cos(ang) * rr];
}

function lookAt(a, t) {
  const dx = t[0] - a[0], dy = t[1] - a[1], dz = t[2] - a[2];
  g.player.state.yaw = Math.atan2(dx, dz);
  g.player.state.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
}

/** Pitch (radians, up is negative) that makes a lobbed gumdrop land 'dist' away on the floor 'drop' below the eye. */
const gumPitch = (() => {
  const cache = new Map();
  return (S, dist, drop) => {
    const key = Math.round(dist * 2) + ':' + Math.round(drop * 2);
    if (cache.has(key)) return cache.get(key);
    let best = 0, bestErr = Infinity;
    for (let deg = -70; deg <= 60; deg += 1) {
      const u = (deg * Math.PI) / 180;
      const d = [Math.cos(u), Math.sin(u) + S.lift];
      const l = Math.hypot(d[0], d[1]);
      const vx = (d[0] / l) * S.throwSpeed, vy = (d[1] / l) * S.throwSpeed;
      // Land when y = -drop: vy t - g t^2 / 2 = -drop.
      const t = (vy + Math.sqrt(vy * vy + 2 * S.gravity * drop)) / S.gravity;
      const err = Math.abs(vx * t - dist);
      if (err < bestErr) { bestErr = err; best = -u; }
    }
    cache.set(key, best);
    return best;
  };
})();

/**
 * Aim the gun 'id' at target 'e' (an enemy or the boss: pos, half, and
 * optionally a velocity 'vel'). 'job' is the setup (for its bounce wall).
 * Returns false when this gun has no way to reach it from here (don't shoot).
 */
function aimGun(id, e, { eye, sees, job }) {
  const P = PLAY[id];
  const half = e.half?.[0] ?? 0.5;
  const mid = [e.pos[0], e.pos[1], e.pos[2]];
  const feet = [e.pos[0], e.pos[1] - (e.half?.[1] ?? 0.6) + 0.1, e.pos[2]];
  const d = Math.hypot(mid[0] - eye[0], mid[2] - eye[2]);
  const S = g.guns.carried[g.guns.active.slot].stats;
  if (P.aim === 'mortar') {
    if (d < S.nearRange) return false; // too close: back off
    // Lead a moving target by its speed x the flight time x a random 0.5-1.2.
    const lead = S.flightTime * (0.5 + 0.7 * rand());
    const v = e.vel ?? [0, 0, 0];
    const t = missSpot(eye, [mid[0] + v[0] * lead, feet[1], mid[2] + v[2] * lead], half);
    const dd = Math.hypot(t[0] - eye[0], t[2] - eye[2]);
    if (dd < S.minRange) { lookAt(eye, [t[0], feet[1], t[2]]); return true; } // close: aim at the feet
    const up = (Math.min(1, (dd - S.minRange) / (S.maxRange - S.minRange)) * S.maxRangePitch * Math.PI) / 180;
    g.player.state.yaw = Math.atan2(t[0] - eye[0], t[2] - eye[2]);
    g.player.state.pitch = -up;
    return dd <= S.maxRange + 1;
  }
  if (P.aim === 'gumdrop') {
    // In a job setup: as far as it goes, toward it. Otherwise lay it about 4 m ahead of the enemy, on its way to you.
    const want = job ? 99 : Math.max(2, d - 4);
    const t = missSpot(eye, mid, half);
    g.player.state.yaw = Math.atan2(t[0] - eye[0], t[2] - eye[2]);
    g.player.state.pitch = job ? -Math.PI / 4 : gumPitch(S, Math.min(want, 8), eye[1] - (e.pos[1] - (e.half?.[1] ?? 0.6)));
    return job || d < 12;
  }
  if (!sees(mid)) {
    // Out of sight: only a bounce (the Cookie Cutter) or a blast on a wall next to it (the Baguette).
    if (P.corner === 'bounce' && job?.bounce) {
      const t = missSpot(eye, mid, half);
      const m = [...t];
      m[job.bounce.axis] = 2 * job.bounce.at - t[job.bounce.axis]; // the target mirrored across the wall
      lookAt(eye, m);
      return true;
    }
    if (P.corner === 'wall' && job?.bounce) {
      const w = [mid[0], 1, mid[2]];
      w[job.bounce.axis] = job.bounce.at + (job.bounce.at > mid[job.bounce.axis] ? -0.05 : 0.05);
      if (Math.hypot(w[0] - mid[0], w[2] - mid[2]) > 4 || !sees(w)) return false;
      lookAt(eye, w);
      return true;
    }
    return false;
  }
  lookAt(eye, missSpot(eye, P.aim === 'feet' ? feet : mid, half));
  return true;
}
`;
