import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CONFIG, NAV_OPTIONS } from '../config.js';
import { makeBox } from '../physics/collision.js';
import { isWalkable } from './parseLevel.js';
import { createNav } from './navigation.js';

const L = CONFIG.level;
const CS = L.cellSize;

// Materials are shared by every level and created once per scene.
let materials = null;
function getMaterials(scene) {
  if (materials && materials.scene === scene) return materials;
  const mat = (name, color, emissive) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = new Color3(...color);
    m.specularColor = new Color3(0.05, 0.05, 0.05);
    if (emissive) m.emissiveColor = new Color3(...emissive);
    return m;
  };
  materials = {
    scene,
    floor: mat('floorMat', [0.66, 0.53, 0.4]),
    wall: mat('wallMat', [0.93, 0.86, 0.74]),
    wallTrim: mat('wallTrimMat', [0.62, 0.42, 0.28]),
    counter: mat('counterMat', [0.55, 0.36, 0.22]),
    counterTop: mat('counterTopMat', [0.92, 0.9, 0.86]),
    flour: mat('flourMat', [0.95, 0.93, 0.86]),
    oven: mat('ovenMat', [0.25, 0.24, 0.26]),
    ovenDoor: mat('ovenDoorMat', [0.9, 0.45, 0.15], [0.7, 0.3, 0.05]),
    shelf: mat('shelfMat', [0.5, 0.32, 0.18]),
    jar: mat('jarMat', [0.85, 0.7, 0.4]),
    doorClosed: mat('doorClosedMat', [0.35, 0.2, 0.12]),
    doorOpen: mat('doorOpenMat', [0.5, 1, 0.6], [0.35, 0.9, 0.45]),
    checkpoint: mat('checkpointMat', [0.55, 0.55, 0.6]),
    checkpointOn: mat('checkpointOnMat', [0.4, 0.8, 1], [0.25, 0.6, 0.9]),
    recipe: mat('recipeMat', [1, 0.95, 0.75], [0.8, 0.7, 0.35]),
    recipeInk: mat('recipeInkMat', [0.5, 0.2, 0.1], [0.3, 0.1, 0.05]),
    platform: mat('platformMat', [0.74, 0.56, 0.36]),
    platformTop: mat('platformTopMat', [0.86, 0.72, 0.52]),
    board: mat('boardMat', [0.82, 0.62, 0.38]),
    books: [mat('bookRedMat', [0.72, 0.18, 0.16]), mat('bookBlueMat', [0.2, 0.35, 0.7]), mat('bookGreenMat', [0.25, 0.55, 0.3])],
    ladder: mat('ladderMat', [0.6, 0.6, 0.64]),
    toaster: mat('toasterMat', [0.75, 0.76, 0.8]),
    toasterGlow: mat('toasterGlowMat', [1, 0.4, 0.1], [0.9, 0.3, 0.05]),
  };
  return materials;
}

/** World position of a cell's center at floor height: [x, 0, z]. Map top is +Z. */
export function cellCenter(col, row) {
  return [(col + 0.5) * CS, 0, -(row + 0.5) * CS];
}

/** Grid cell containing a world position. */
export function cellOf(x, z) {
  return [Math.floor(x / CS), Math.floor(-z / CS)];
}

/**
 * Build a parsed level into the scene. Returns the colliders plus handles
 * for the exit, recipe and checkpoints. Everything hangs off one root node,
 * so dispose() removes the whole level.
 */
export function buildLevel(scene, level) {
  const M = getMaterials(scene);
  const root = new TransformNode(`level:${level.name}`, scene);
  const colliders = [];
  const toMerge = new Map(); // material -> meshes to merge into one draw call

  const addBox = (name, size, pos, material, { collide = true, merge = true } = {}) => {
    const mesh = MeshBuilder.CreateBox(name, size, scene);
    mesh.position.set(...pos);
    mesh.material = material;
    if (merge) {
      if (!toMerge.has(material)) toMerge.set(material, []);
      toMerge.get(material).push(mesh);
    } else {
      mesh.parent = root;
    }
    if (collide) {
      const h = [size.width / 2, size.height / 2, size.depth / 2];
      colliders.push(makeBox([pos[0] - h[0], pos[1] - h[1], pos[2] - h[2]], [pos[0] + h[0], pos[1] + h[1], pos[2] + h[2]]));
    }
    return mesh;
  };

  // Floor: one plane under the whole map, with a thick collider.
  const W = level.width * CS;
  const D = level.height * CS;
  const floor = MeshBuilder.CreateGround('floor', { width: W, height: D }, scene);
  floor.position.set(W / 2, 0, -D / 2);
  floor.material = M.floor;
  floor.parent = root;
  colliders.push(makeBox([0, -1, -D], [W, 0, 0]));

  const cellHeight = (col, row) =>
    col >= 0 && row >= 0 && col < level.width && row < level.height ? level.heights[row][col] : 0;
  let maxFloor = 0;
  for (const r of level.heights) for (const h of r) maxFloor = Math.max(maxFloor, h);
  // Walls are always taller than anything you can reach, even with a toaster
  // pad on the highest floor.
  const wallHeight = Math.max(L.wallHeight, maxFloor + L.toasterHeight + L.wallMargin);

  // Raised floor: merge runs of cells with the same height in each row.
  for (let row = 0; row < level.height; row++) {
    let col = 0;
    while (col < level.width) {
      const h = cellHeight(col, row);
      if (h <= 0 || !isWalkable(level.cells[row][col])) {
        col++;
        continue;
      }
      const start = col;
      while (col < level.width && cellHeight(col, row) === h && isWalkable(level.cells[row][col])) col++;
      const len = col - start;
      const [x0, , z] = cellCenter(start, row);
      const x = x0 + ((len - 1) * CS) / 2;
      addBox('platform', { width: len * CS, height: h - 0.1, depth: CS }, [x, (h - 0.1) / 2, z], M.platform, { collide: false });
      addBox('platformTop', { width: len * CS, height: 0.1, depth: CS }, [x, h - 0.05, z], M.platformTop, { collide: false });
      colliders.push(makeBox([x - (len * CS) / 2, 0, z - CS / 2], [x + (len * CS) / 2, h, z + CS / 2]));
    }
  }

  // Walls: merge runs of wall cells in each row into one box.
  for (let row = 0; row < level.height; row++) {
    let col = 0;
    while (col < level.width) {
      if (level.cells[row][col] !== 'wall') {
        col++;
        continue;
      }
      const start = col;
      while (col < level.width && level.cells[row][col] === 'wall') col++;
      const len = col - start;
      const [x0, , z] = cellCenter(start, row);
      const x = x0 + ((len - 1) * CS) / 2;
      addBox('wall', { width: len * CS, height: wallHeight, depth: CS }, [x, wallHeight / 2, z], M.wall);
      addBox('trim', { width: len * CS + 0.02, height: 0.25, depth: CS + 0.02 }, [x, 0.125, z], M.wallTrim, { collide: false });
    }
  }

  // Obstacles
  for (let row = 0; row < level.height; row++) {
    for (let col = 0; col < level.width; col++) {
      const cell = level.cells[row][col];
      const [x, , z] = cellCenter(col, row);
      if (cell === 'counter') {
        const h = L.counterHeight;
        addBox('counter', { width: CS, height: h - 0.08, depth: CS * 0.9 }, [x, (h - 0.08) / 2, z], M.counter, { collide: false });
        addBox('counterTop', { width: CS, height: 0.08, depth: CS * 0.9 }, [x, h - 0.04, z], M.counterTop, { collide: false });
        colliders.push(makeBox([x - CS / 2, 0, z - CS * 0.45], [x + CS / 2, h, z + CS * 0.45]));
      } else if (cell === 'flour') {
        const h = L.flourHeight;
        // Two slumped sacks side by side
        for (const dx of [-0.42, 0.42]) {
          const sack = MeshBuilder.CreateSphere('flourSack', { diameter: 1, segments: 8 }, scene);
          sack.scaling.set(0.8, h * 1.1, 1.5);
          sack.position.set(x + dx, h * 0.48, z);
          sack.material = M.flour;
          if (!toMerge.has(M.flour)) toMerge.set(M.flour, []);
          toMerge.get(M.flour).push(sack);
        }
        colliders.push(makeBox([x - 0.85, 0, z - 0.8], [x + 0.85, h, z + 0.8]));
      } else if (cell === 'oven') {
        const h = L.ovenHeight;
        addBox('oven', { width: CS * 0.9, height: h, depth: CS * 0.9 }, [x, h / 2, z], M.oven);
        // Glowing doors on all four sides, so the oven reads from anywhere.
        for (const [dx, dz, w, d] of [[0, 0.91, 1.1, 0.04], [0, -0.91, 1.1, 0.04], [0.91, 0, 0.04, 1.1], [-0.91, 0, 0.04, 1.1]]) {
          addBox('ovenDoor', { width: w, height: 0.6, depth: d }, [x + dx, h * 0.45, z + dz], M.ovenDoor, { collide: false });
        }
      } else if (cell === 'shelf') {
        const h = L.shelfHeight;
        colliders.push(makeBox([x - CS * 0.45, 0, z - CS * 0.3], [x + CS * 0.45, h, z + CS * 0.3]));
        for (const px of [-0.85, 0.85]) {
          addBox('shelfPost', { width: 0.1, height: h, depth: CS * 0.6 }, [x + px, h / 2, z], M.shelf, { collide: false });
        }
        for (let i = 0; i < 4; i++) {
          const y = 0.1 + i * (h - 0.2) / 3;
          addBox('shelfPlank', { width: CS * 0.9, height: 0.06, depth: CS * 0.6 }, [x, y, z], M.shelf, { collide: false });
          if (i < 3) {
            for (const jx of [-0.5, 0, 0.5]) {
              addBox('jar', { width: 0.28, height: 0.35, depth: 0.28 }, [x + jx, y + 0.21, z], M.jar, { collide: false });
            }
          }
        }
      }
    }
  }

  // Ramps, stairs, ladders and toaster pads.
  const ladders = [];
  const toasters = [];
  for (let row = 0; row < level.height; row++) {
    for (let col = 0; col < level.width; col++) {
      const cell = level.cells[row][col];
      const [x, , z] = cellCenter(col, row);
      const base = cellHeight(col, row);
      const link = level.links.get(`${col},${row}`);
      if (cell === 'ramp' || cell === 'stairs') {
        // Colliders: small stacked steps (each under the step-up height), so
        // you and enemies walk up them. World direction of "up" is [dc, -dr].
        const ux = link.dc;
        const uz = -link.dr;
        const rise = link.top - base;
        const n = Math.max(1, Math.ceil(rise / 0.25));
        for (let i = 0; i < n; i++) {
          const a0 = -CS / 2 + (i / n) * CS; // along the up direction
          const a1 = CS / 2;
          const top = base + ((i + 1) * rise) / n;
          const mid = (a0 + a1) / 2;
          const lenA = a1 - a0;
          const cx = x + ux * mid;
          const cz = z + uz * mid;
          const hx = ux !== 0 ? lenA / 2 : CS / 2;
          const hz = uz !== 0 ? lenA / 2 : CS / 2;
          colliders.push(makeBox([cx - hx, base, cz - hz], [cx + hx, top, cz + hz]));
          if (cell === 'stairs') {
            // One cookbook per step, lying flat, spines in different colors.
            const t = rise / n;
            const bx = x + ux * (a0 + CS / (2 * n));
            const bz = z + uz * (a0 + CS / (2 * n));
            const along = CS / n;
            const size = ux !== 0
              ? { width: along * 0.98, height: (i + 1) * t, depth: CS * 0.92 }
              : { width: CS * 0.92, height: (i + 1) * t, depth: along * 0.98 };
            addBox('book', size, [bx, base + ((i + 1) * t) / 2, bz], M.books[(i + col + row) % 3], { collide: false });
          }
        }
        if (cell === 'ramp') {
          const angle = Math.atan2(rise, CS);
          const plank = addBox('ramp', { width: ux !== 0 ? Math.hypot(CS, rise) : CS * 0.9, height: 0.12, depth: uz !== 0 ? Math.hypot(CS, rise) : CS * 0.9 },
            [x, base + rise / 2 + 0.06, z], M.board, { collide: false });
          if (ux !== 0) plank.rotation.z = ux * angle;
          else plank.rotation.x = -uz * angle;
          // A support under the high end, so it doesn't float.
          addBox('rampLeg', { width: ux !== 0 ? 0.15 : CS * 0.8, height: rise, depth: uz !== 0 ? 0.15 : CS * 0.8 },
            [x + ux * (CS / 2 - 0.1), base + rise / 2, z + uz * (CS / 2 - 0.1)], M.board, { collide: false });
        }
      } else if (cell === 'ladder') {
        // Rails and rungs on the face of the higher cell.
        const ux = link.dc;
        const uz = -link.dr;
        const fx = x + ux * (CS / 2 - 0.08); // just in front of the face
        const fz = z + uz * (CS / 2 - 0.08);
        const top = link.top;
        const railH = top - base + 1;
        for (const side of [-0.45, 0.45]) {
          const rx = fx + (uz !== 0 ? side : 0);
          const rz = fz + (ux !== 0 ? side : 0);
          addBox('ladderRail', { width: 0.08, height: railH, depth: 0.08 }, [rx, base + railH / 2, rz], M.ladder, { collide: false });
        }
        for (let y = base + 0.3; y < top + 0.95; y += 0.35) {
          addBox('ladderRung', { width: ux !== 0 ? 0.06 : 0.9, height: 0.05, depth: uz !== 0 ? 0.06 : 0.9 }, [fx, y, fz], M.ladder, { collide: false });
        }
        // Where you can grab it: the half of the low cell next to the face.
        const faceX = x + ux * (CS / 2);
        const faceZ = z + uz * (CS / 2);
        const near = [faceX - ux * 0.9, faceZ - uz * 0.9];
        const far = [faceX + ux * 0.15, faceZ + uz * 0.15];
        const across = 0.7;
        ladders.push({
          min: [Math.min(near[0], far[0]) - (uz !== 0 ? across : 0), base, Math.min(near[1], far[1]) - (ux !== 0 ? across : 0)],
          max: [Math.max(near[0], far[0]) + (uz !== 0 ? across : 0), top + 0.3, Math.max(near[1], far[1]) + (ux !== 0 ? across : 0)],
          dir: [ux, 0, uz], // toward the face (the way you climb)
          base,
          top,
        });
      } else if (cell === 'toaster') {
        const pad = new TransformNode('toasterPad', scene);
        pad.parent = root;
        pad.position.set(x, base, z);
        const body = MeshBuilder.CreateBox('toaster', { width: 1.5, height: 0.12, depth: 1.5 }, scene);
        body.position.y = 0.06;
        body.material = M.toaster;
        body.parent = pad;
        const plate = new TransformNode('toasterPlate', scene);
        plate.parent = pad;
        for (const dz of [-0.3, 0.3]) {
          const slot = MeshBuilder.CreateBox('toasterSlot', { width: 1.1, height: 0.04, depth: 0.22 }, scene);
          slot.position.set(0, 0.13, dz);
          slot.material = M.toasterGlow;
          slot.parent = plate;
        }
        const t = { pos: [x, base, z], popTime: 0, plate };
        toasters.push({
          pos: t.pos,
          pop() {
            t.popTime = 0.35;
          },
          _t: t,
        });
      }
    }
  }

  // Merge static meshes that share a material: fewer draw calls on slow devices.
  for (const [material, meshes] of toMerge) {
    const merged = Mesh.MergeMeshes(meshes, true, true);
    merged.material = material;
    merged.parent = root;
    merged.isPickable = false;
    merged.freezeWorldMatrix();
  }

  // Exit door: a doorway frame with a panel on each side that faces a wall or
  // the outside. The panels always block (so you can't walk off the map); the
  // door glows once you have the recipe.
  const { exit } = level;
  const [ex, , ez] = cellCenter(exit.col, exit.row);
  const exitY = cellHeight(exit.col, exit.row);
  const doorPanels = [];
  const sides = [
    [-1, 0, 0, 1], // [dRow, dCol, x dir, z dir]: north is +Z
    [1, 0, 0, -1],
    [0, -1, -1, 0],
    [0, 1, 1, 0],
  ];
  for (const [dr, dc, sx, sz] of sides) {
    const r = exit.row + dr;
    const c = exit.col + dc;
    const neighbor = r < 0 || c < 0 || r >= level.height || c >= level.width ? 'void' : level.cells[r][c];
    if (!['wall', 'void'].includes(neighbor)) continue;
    const px = ex + sx * (CS / 2 - 0.1);
    const pz = ez + sz * (CS / 2 - 0.1);
    const across = sx === 0 ? { width: CS, depth: 0.2 } : { width: 0.2, depth: CS };
    const panel = addBox('exitDoor', { ...across, height: 2.6 }, [px, exitY + 1.3, pz], M.doorClosed, { merge: false });
    doorPanels.push(panel);
    // Frame
    const fs = sx === 0 ? { width: 0.25, depth: 0.35 } : { width: 0.35, depth: 0.25 };
    for (const off of [-1, 1]) {
      const fx = px + (sx === 0 ? off * (CS / 2 - 0.12) : 0);
      const fz = pz + (sz === 0 ? off * (CS / 2 - 0.12) : 0);
      addBox('exitFrame', { ...fs, height: 2.9 }, [fx, exitY + 1.45, fz], M.wallTrim, { collide: false, merge: false });
    }
  }

  // Recipe card: glowing, bobbing, spinning.
  const [rx, , rz] = cellCenter(level.recipe.col, level.recipe.row);
  const recipeY = cellHeight(level.recipe.col, level.recipe.row);
  const recipe = new TransformNode('recipe', scene);
  recipe.parent = root;
  recipe.position.set(rx, recipeY + 1.2, rz);
  const card = MeshBuilder.CreateBox('recipeCard', { width: 0.6, height: 0.8, depth: 0.03 }, scene);
  card.material = M.recipe;
  card.parent = recipe;
  for (let i = 0; i < 4; i++) {
    const line = MeshBuilder.CreateBox('recipeLine', { width: 0.4 - (i % 2) * 0.1, height: 0.04, depth: 0.04 }, scene);
    line.position.set(-(i % 2) * 0.05, 0.22 - i * 0.14, 0);
    line.material = M.recipeInk;
    line.parent = recipe;
  }

  // Checkpoints: flat pads that light up once used.
  const checkpoints = level.things
    .filter((t) => t.type === 'checkpoint')
    .map((t) => {
      const [x, , z] = cellCenter(t.col, t.row);
      const pad = MeshBuilder.CreateCylinder('checkpoint', { diameter: 1.6, height: 0.06, tessellation: 24 }, scene);
      const y = cellHeight(t.col, t.row);
      pad.position.set(x, y + 0.03, z);
      pad.material = M.checkpoint;
      pad.parent = root;
      return {
        id: t.id,
        pos: [x, y, z],
        setActive(on) {
          pad.material = on ? M.checkpointOn : M.checkpoint;
        },
      };
    });

  // Who can move between which cells (enemy pathfinding uses this).
  const nav = createNav(level, NAV_OPTIONS);

  // Start position and facing: look away from the exit.
  const [sx, , sz] = cellCenter(level.start.col, level.start.row);
  const startYaw = Math.atan2(sx - ex, sz - ez);

  let time = 0;
  return {
    level,
    colliders,
    nav,
    ladders,
    toasters,
    wallHeight,
    cellHeight,
    /** Floor height of the cell under a world position. */
    heightAt(x, z) {
      const [c, r] = cellOf(x, z);
      return cellHeight(c, r);
    },
    start: { pos: [sx, cellHeight(level.start.col, level.start.row), sz], yaw: startYaw },
    exit: {
      pos: [ex, exitY, ez],
      setOpen(open) {
        for (const p of doorPanels) p.material = open ? M.doorOpen : M.doorClosed;
      },
    },
    recipe: {
      pos: [rx, recipeY, rz],
      setTaken(taken) {
        recipe.setEnabled(!taken);
      },
    },
    checkpoints,
    /** Per-frame animation. */
    animate(dt) {
      time += dt;
      recipe.rotation.y = time * 1.5;
      recipe.position.y = recipeY + 1.2 + Math.sin(time * 2.5) * 0.12;
      for (const { _t: t } of toasters) {
        // Pop: the glowing plate jumps up, then settles back.
        if (t.popTime > 0) t.popTime = Math.max(0, t.popTime - dt);
        const k = t.popTime / 0.35;
        t.plate.position.y = Math.sin(k * Math.PI) * 0.35;
      }
    },
    dispose() {
      root.dispose(false, false); // keep shared materials
    },
  };
}
