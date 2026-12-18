import '@babylonjs/core/Meshes/instancedMesh'; // side effect: enables mesh.createInstance
// Pools of Babylon instances of one hidden source mesh. Every copy on screen
// is an instance, so a whole pool costs one draw call. Instances are created
// once and then reused by enabling and disabling them.

/**
 * `source` is a mesh that is kept enabled but invisible (instances of a
 * disabled mesh don't render). Returns { take(), give(instance) }.
 */
export function createInstancePool(source) {
  source.isVisible = false;
  source.isPickable = false;
  source.doNotSyncBoundingInfo = true;
  const free = [];
  let made = 0;
  return {
    take() {
      let inst = free.pop();
      if (!inst) {
        inst = source.createInstance(`${source.name}_${made++}`);
        inst.isPickable = false;
      }
      inst.setEnabled(true);
      return inst;
    },
    give(inst) {
      inst.setEnabled(false);
      free.push(inst);
    },
    /** Make `n` instances ahead of time so play never has to. */
    warm(n) {
      const list = [];
      for (let i = 0; i < n; i++) list.push(this.take());
      for (const inst of list) this.give(inst);
    },
  };
}

/** Rotation (Euler x, y, z) that turns a flat +Y-facing shape to face `normal`. */
export function faceRotation(normal, spin = 0) {
  const [nx, ny, nz] = normal;
  if (ny > 0.5) return [0, spin, 0];
  if (ny < -0.5) return [Math.PI, spin, 0];
  if (nx > 0.5) return [0, 0, -Math.PI / 2];
  if (nx < -0.5) return [0, 0, Math.PI / 2];
  if (nz > 0.5) return [Math.PI / 2, 0, 0];
  return [-Math.PI / 2, 0, 0];
}
