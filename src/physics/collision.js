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
