// Minimal axis-aligned box (AABB) collision for the player and enemies.
// Plain math with no Babylon dependency, so the same code could run on a
// server later. Level geometry is registered as boxes, plus wedges for ramps
// and stairs: a box whose top slopes up along one axis.

const SKIN = 1e-4; // touching surfaces closer than this don't count as overlapping
const WEDGE_LIFT = 0.35; // walking onto a walkable slope lifts you at most this much in one move

/** Create a collider from min/max corners: { min: [x,y,z], max: [x,y,z] }. */
export function makeBox(min, max) {
  return { min: [...min], max: [...max] };
}

/**
 * A wedge: a box from min to max whose top slopes from y0 (the low side) up
 * to y1 (the high side) along `axis` (0 = x, 2 = z), rising toward +axis when
 * `sign` is 1 and toward -axis when it's -1. `walkable` slopes can be walked
 * up; steeper ones act like a wall and you slide down them.
 */
export function makeWedge(min, max, { axis, sign, y0, y1, walkable }) {
  const box = makeBox(min, max);
  box.max[1] = Math.max(y0, y1);
  const run = max[axis] - min[axis];
  box.slope = { axis, sign, y0, y1, k: (y1 - y0) / run, walkable, angle: Math.atan2(y1 - y0, run) };
  return box;
}

/** Height of a wedge's top at a horizontal coordinate along its axis (clamped to the wedge). */
export function wedgeHeightAt(box, coord) {
  const s = box.slope;
  const x = Math.min(box.max[s.axis], Math.max(box.min[s.axis], coord));
  return s.y0 + s.k * (s.sign > 0 ? x - box.min[s.axis] : box.max[s.axis] - x);
}

/** Top of a collider under a box at `pos`: a wedge's top at the box's uphill edge. */
function topUnder(box, pos, half) {
  const s = box.slope;
  if (!s) return box.max[1];
  return wedgeHeightAt(box, pos[s.axis] + s.sign * half[s.axis]);
}

/** Collider from a Babylon mesh's world-space bounding box. */
export function boxFromMesh(mesh) {
  mesh.computeWorldMatrix(true);
  const bb = mesh.getBoundingInfo().boundingBox;
  return makeBox(bb.minimumWorld.asArray(), bb.maximumWorld.asArray());
}

function overlaps(pos, half, box) {
  for (let i = 0; i < 3; i++) {
    const top = i === 1 ? topUnder(box, pos, half) : box.max[i];
    if (pos[i] - half[i] >= top - SKIN) return false;
    if (pos[i] + half[i] <= box.min[i] + SKIN) return false;
  }
  return true;
}

/**
 * Move a box centered at `pos` (array, mutated) with half-extents `half` by
 * `delta` along one axis (0 = x, 1 = y, 2 = z). Stops flush against any
 * collider in the way. Walking sideways onto a walkable slope lifts the box
 * onto it instead. Returns the collider that blocked the move (or landed
 * you), or null.
 */
export function moveAxis(pos, half, axis, delta, colliders) {
  if (delta === 0) return null;
  const from = pos[axis];
  pos[axis] += delta;
  let hit = null;
  for (const box of colliders) {
    if (!overlaps(pos, half, box)) continue;
    if (box.slope && axis !== 1) {
      const lift = topUnder(box, pos, half) - (pos[1] - half[1]);
      if (box.slope.walkable && lift <= WEDGE_LIFT) {
        pos[1] += lift + SKIN;
        continue;
      }
      pos[axis] = from; // too steep or too high: a wall
      hit = box;
      continue;
    }
    if (axis === 1 && delta < 0) pos[1] = topUnder(box, pos, half) + half[1];
    else pos[axis] = delta > 0 ? box.min[axis] - half[axis] : box.max[axis] + half[axis];
    hit = box;
  }
  return hit;
}

/** True if two boxes given as center + half-extents overlap (touching doesn't count). */
export function boxesOverlap(posA, halfA, posB, halfB) {
  for (let i = 0; i < 3; i++) {
    if (Math.abs(posA[i] - posB[i]) >= halfA[i] + halfB[i] - SKIN) return false;
  }
  return true;
}

/** True if a box at `pos` with half-extents `half` overlaps any collider. */
export function overlapsAny(pos, half, colliders) {
  return colliders.some((box) => overlaps(pos, half, box));
}

/**
 * Where a ray (origin + t * dir, dir normalized) enters a collider:
 * { t, normal } or null if it misses. A ray starting inside gets t = 0 and an
 * upward normal. Wedges are clipped by their sloped top.
 */
function rayEnter(origin, dir, box) {
  let tMin = 0;
  let tMax = Infinity;
  let normal = null;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-12) {
      if (origin[i] < box.min[i] || origin[i] > box.max[i]) return null;
      continue;
    }
    let t1 = (box.min[i] - origin[i]) / dir[i];
    let t2 = (box.max[i] - origin[i]) / dir[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tMin) {
      tMin = t1;
      normal = [0, 0, 0];
      normal[i] = dir[i] > 0 ? -1 : 1;
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  const s = box.slope;
  if (s) {
    // Inside when n . p <= d, with n pointing up and out of the sloped top.
    const n = [0, 1, 0];
    n[s.axis] = -s.k * s.sign;
    const d = s.y0 + (s.sign > 0 ? -s.k * box.min[s.axis] : s.k * box.max[s.axis]);
    const denom = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2];
    const num = d - (n[0] * origin[0] + n[1] * origin[1] + n[2] * origin[2]);
    if (Math.abs(denom) < 1e-12) {
      if (num < 0) return null;
    } else {
      const t = num / denom;
      if (denom < 0) {
        if (t > tMin) {
          tMin = t;
          const len = Math.hypot(n[0], n[1], n[2]);
          normal = n.map((v) => v / len);
        }
      } else tMax = Math.min(tMax, t);
    }
    if (tMin > tMax) return null;
  }
  return { t: tMin, normal: normal ?? [0, 1, 0] };
}

/**
 * Distance along a ray (origin + t * dir, dir normalized) to where it enters
 * `box`, or Infinity if it misses. A ray starting inside the box returns 0.
 */
export function raycastBox(origin, dir, box) {
  return rayEnter(origin, dir, box)?.t ?? Infinity;
}

/** Nearest distance at which a ray hits any of `colliders`, or Infinity. */
export function raycast(origin, dir, colliders) {
  let best = Infinity;
  for (const box of colliders) best = Math.min(best, raycastBox(origin, dir, box));
  return best;
}

/**
 * Nearest hit of a ray against `colliders`: { t, normal } where normal is the
 * face that was hit (a unit vector), or null if nothing is hit.
 */
export function raycastHit(origin, dir, colliders) {
  let best = null;
  for (const box of colliders) {
    const hit = rayEnter(origin, dir, box);
    if (hit && hit.t < (best?.t ?? Infinity)) best = hit;
  }
  return best;
}

/**
 * Move a box horizontally by (dx, dz), stepping up onto anything in the way
 * whose top is at most `stepHeight` above the box's bottom (low lips, cookbook
 * steps). Slopes are walked by moveAxis itself, and a wall of slope is never
 * stepped over. Mutates `pos`. Returns { hitX, hitZ } (the colliders that
 * blocked the move that was kept, or null).
 */
export function moveWithStep(pos, half, dx, dz, colliders, stepHeight) {
  const start = [pos[0], pos[1], pos[2]];
  const hitX = moveAxis(pos, half, 0, dx, colliders);
  const hitZ = moveAxis(pos, half, 2, dz, colliders);
  if (!(hitX || hitZ) || stepHeight <= 0 || hitX?.slope || hitZ?.slope) return { hitX, hitZ };
  // Try the same move from a little higher, then settle back down.
  const t = [...start];
  if (moveAxis(t, half, 1, stepHeight, colliders)) return { hitX, hitZ }; // no headroom
  const sx = moveAxis(t, half, 0, dx, colliders);
  const sz = moveAxis(t, half, 2, dz, colliders);
  moveAxis(t, half, 1, -stepHeight, colliders);
  const plain = Math.hypot(pos[0] - start[0], pos[2] - start[2]);
  const stepped = Math.hypot(t[0] - start[0], t[2] - start[2]);
  if (stepped > plain + 1e-4) {
    pos[0] = t[0];
    pos[1] = t[1];
    pos[2] = t[2];
    return { hitX: sx, hitZ: sz };
  }
  return { hitX, hitZ };
}

/**
 * Keep a box on the ground while walking down slopes and stairs: if there's
 * ground at most `maxDrop` below, move down onto it. Returns that collider,
 * or null (then nothing moved: you walked off a ledge).
 */
export function snapDown(pos, half, colliders, maxDrop) {
  const t = [pos[0], pos[1], pos[2]];
  const hit = moveAxis(t, half, 1, -maxDrop, colliders);
  if (hit) pos[1] = t[1];
  return hit;
}

/**
 * Slide down a slope that's too steep to stand on. `ground` is the collider
 * under you; changes `vel` (x and z) and returns true while sliding.
 */
export function slideOff(ground, vel, gravity, dt) {
  const s = ground?.slope;
  if (!s || s.walkable) return false;
  const a = gravity * Math.sin(s.angle) * Math.cos(s.angle);
  vel[s.axis] -= s.sign * a * dt;
  return true;
}
