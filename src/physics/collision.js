// Minimal axis-aligned box (AABB) collision for the player.
// Plain math with no Babylon dependency, so the same code could run on a
// server later. Level geometry is registered as boxes; rotated or curved
// meshes are approximated by their bounding box.

const SKIN = 1e-4; // touching surfaces closer than this don't count as overlapping

/** Create a collider from min/max corners: { min: [x,y,z], max: [x,y,z] }. */
export function makeBox(min, max) {
  return { min: [...min], max: [...max] };
}

/** Collider from a Babylon mesh's world-space bounding box. */
export function boxFromMesh(mesh) {
  mesh.computeWorldMatrix(true);
  const bb = mesh.getBoundingInfo().boundingBox;
  return makeBox(bb.minimumWorld.asArray(), bb.maximumWorld.asArray());
}

function overlaps(pos, half, box) {
  for (let i = 0; i < 3; i++) {
    if (pos[i] - half[i] >= box.max[i] - SKIN) return false;
    if (pos[i] + half[i] <= box.min[i] + SKIN) return false;
  }
  return true;
}

/**
 * Move a box centered at `pos` (array, mutated) with half-extents `half` by
 * `delta` along one axis (0 = x, 1 = y, 2 = z). Stops flush against any
 * collider in the way. Returns true if something blocked the move.
 */
export function moveAxis(pos, half, axis, delta, colliders) {
  if (delta === 0) return false;
  pos[axis] += delta;
  let hit = false;
  for (const box of colliders) {
    if (!overlaps(pos, half, box)) continue;
    pos[axis] = delta > 0 ? box.min[axis] - half[axis] : box.max[axis] + half[axis];
    hit = true;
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
 * Distance along a ray (origin + t * dir, dir normalized) to where it enters
 * `box`, or Infinity if it misses. A ray starting inside the box returns 0.
 */
export function raycastBox(origin, dir, box) {
  let tMin = 0;
  let tMax = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(dir[i]) < 1e-12) {
      if (origin[i] < box.min[i] || origin[i] > box.max[i]) return Infinity;
      continue;
    }
    let t1 = (box.min[i] - origin[i]) / dir[i];
    let t2 = (box.max[i] - origin[i]) / dir[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return Infinity;
  }
  return tMin;
}

/** Nearest distance at which a ray hits any of `colliders`, or Infinity. */
export function raycast(origin, dir, colliders) {
  let best = Infinity;
  for (const box of colliders) best = Math.min(best, raycastBox(origin, dir, box));
  return best;
}

/**
 * Nearest hit of a ray against `colliders`: { t, normal } where normal is the
 * face that was hit (an axis-aligned unit vector), or null if nothing is hit.
 */
export function raycastHit(origin, dir, colliders) {
  let best = null;
  for (const box of colliders) {
    let tMin = 0;
    let tMax = Infinity;
    let axis = -1;
    let missed = false;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dir[i]) < 1e-12) {
        if (origin[i] < box.min[i] || origin[i] > box.max[i]) {
          missed = true;
          break;
        }
        continue;
      }
      let t1 = (box.min[i] - origin[i]) / dir[i];
      let t2 = (box.max[i] - origin[i]) / dir[i];
      if (t1 > t2) [t1, t2] = [t2, t1];
      if (t1 > tMin) {
        tMin = t1;
        axis = i;
      }
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) {
        missed = true;
        break;
      }
    }
    if (missed || tMin >= (best?.t ?? Infinity)) continue;
    const normal = [0, 0, 0];
    if (axis >= 0) normal[axis] = dir[axis] > 0 ? -1 : 1;
    else normal[1] = 1; // started inside: call it a floor
    best = { t: tMin, normal };
  }
  return best;
}

/**
 * Move a box horizontally by (dx, dz), stepping up onto anything in the way
 * whose top is at most `stepHeight` above the box's bottom (stairs, ramps
 * built from small steps, low lips). Mutates `pos`. Returns { hitX, hitZ }
 * for the move that was kept.
 */
export function moveWithStep(pos, half, dx, dz, colliders, stepHeight) {
  const start = [pos[0], pos[1], pos[2]];
  const hitX = moveAxis(pos, half, 0, dx, colliders);
  const hitZ = moveAxis(pos, half, 2, dz, colliders);
  if (!(hitX || hitZ) || stepHeight <= 0) return { hitX, hitZ };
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
