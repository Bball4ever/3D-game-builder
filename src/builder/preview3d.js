// The Level Builder's live 3D view: the level built the same way the game
// builds it (buildLevel), without the ceiling, on its own small canvas.
//
// Kept light for a Chromebook:
// - it only draws when something changes (a rebuild, the camera moving, a
//   hover), never every frame while idle;
// - it's made when the editor opens and fully disposed (engine, scene and
//   canvas) when you leave, hide it or go to Test Play.
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import '@babylonjs/core/Meshes/instancedMesh';
import { CONFIG } from '../config.js';
import { buildLevel, cellCenter } from '../levels/buildLevel.js';
import { FLYING_TYPES } from '../levels/parseLevel.js';

const PV = CONFIG.builder.preview;
const CS = CONFIG.level.cellSize;

/** Marker colors, the same as the grid's dots. */
const MARKERS = {
  start: '#3fbf5f',
  moldyDough: '#7a9b4a',
  crumbSpitter: '#c7873d',
  yeastBomb: '#e8d27a',
  staleLoaf: '#a0763f',
  sprinkleSwarm: '#ff6fb1',
  creamPuff: '#f4efe4',
  pretzelRoller: '#b5651d',
  waffleGuard: '#e0a84a',
  sourdoughStarter: '#e9e2cf',
  popcornKernel: '#fff6c9',
  cinnamonSwirl: '#9c5a2e',
  iceCreamScoop: '#ffb8d1',
  jellyBouncer: '#d9282f',
  fortuneCookie: '#e8b45f',
  windupMouse: '#9e9ea8',
  toySnowman: '#f4f8ff',
  boss: '#2b1a10',
  donut: '#ff8fb8',
  ammo: '#9aa3b2',
  bomb: '#d7263d',
  key_red: '#ec2a38',
  key_blue: '#337af8',
  key_yellow: '#ffcc1f',
  stash: '#ffd24a',
  switch: '#c9ccd2',
};

/**
 * Make the 3D view inside `host` (an element). Returns
 * { setLevel(level, rowOffset), hover(row, col, layer), resize(), dispose(), stats }.
 */
export function createPreview(host) {
  const canvas = document.createElement('canvas');
  canvas.className = 'b-3d-canvas';
  canvas.setAttribute('aria-label', '3D view of the level: drag to spin, wheel to zoom');
  host.prepend(canvas);

  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
  engine.setHardwareScalingLevel(PV.renderScale);
  const gl = engine._gl;
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.98, 0.92, 0.8, 1); // the game's warm cream sky
  scene.skipPointerMovePicking = true;
  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.8;
  hemi.groundColor = new Color3(0.5, 0.45, 0.42);
  const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene);
  sun.intensity = 0.55;
  sun.diffuse = new Color3(1, 0.93, 0.8);

  const camera = new ArcRotateCamera('previewCam', -Math.PI / 2, 0.95, 80, Vector3.Zero(), scene);
  camera.lowerRadiusLimit = PV.minRadius;
  camera.upperRadiusLimit = PV.maxRadius;
  camera.upperBetaLimit = Math.PI / 2 - 0.05; // never under the floor
  camera.lowerBetaLimit = 0.05;
  camera.panningSensibility = 0; // drag spins, it doesn't slide
  camera.minZ = 0.5;
  camera.maxZ = 2000;
  camera.attachControl(canvas, true);

  // Markers: one base mesh per kind, then cheap instances.
  const bases = {};
  const baseFor = (kind) => {
    if (bases[kind]) return bases[kind];
    const mat = new StandardMaterial(`marker:${kind}`, scene);
    const c = Color3.FromHexString(MARKERS[kind] ?? '#ffffff');
    mat.diffuseColor = c;
    mat.emissiveColor = c.scale(0.45);
    mat.specularColor = Color3.Black();
    const big = kind === 'boss' ? 2.2 : 1;
    const m = MeshBuilder.CreateCylinder(`marker:${kind}`, { height: PV.markerHeight * big, diameterTop: 0.9 * big, diameterBottom: 0.5 * big, tessellation: 10 }, scene);
    m.material = mat;
    m.isPickable = false;
    m.setEnabled(false);
    bases[kind] = m;
    return m;
  };
  let markers = [];

  // Hover: a see-through glowing box on the hovered cell.
  const hoverMat = new StandardMaterial('hoverMat', scene);
  hoverMat.diffuseColor = new Color3(1, 0.85, 0.3);
  hoverMat.emissiveColor = new Color3(1, 0.8, 0.2);
  hoverMat.alpha = 0.45;
  hoverMat.disableLighting = true;
  const hoverBox = MeshBuilder.CreateBox('hoverBox', { width: CS * 1.02, height: 1, depth: CS * 1.02 }, scene);
  hoverBox.material = hoverMat;
  hoverBox.isPickable = false;
  hoverBox.setEnabled(false);

  let built = null;
  let rowOffset = 0;
  let framedSize = ''; // the level size the camera was last framed for
  let dirty = true;
  let busyUntil = 0; // keep drawing while the camera is moving (drag, wheel, inertia)
  const stats = { frames: 0, builds: 0, lastBuildMs: 0, lastFrameMs: 0 };

  const wake = () => {
    busyUntil = performance.now() + 900;
  };
  for (const ev of ['pointerdown', 'pointermove', 'wheel']) canvas.addEventListener(ev, (e) => (ev !== 'pointermove' || e.buttons) && wake(), { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  engine.runRenderLoop(() => {
    if (!dirty && performance.now() > busyUntil) return;
    dirty = false;
    const t = performance.now();
    scene.render();
    stats.lastFrameMs = performance.now() - t;
    stats.frames++;
  });

  const ro = new ResizeObserver(() => resize());
  ro.observe(host);

  function resize() {
    engine.resize();
    dirty = true;
  }

  /** Rebuild from a parsed level. `offset`: editor rows above the level's row 0. Returns false if it couldn't be built. */
  function setLevel(level, offset = 0) {
    const t = performance.now();
    let next;
    try {
      next = buildLevel(scene, level, { preview: true });
    } catch (e) {
      console.warn('3D view: could not build this level', e);
      return false;
    }
    built?.dispose();
    for (const m of markers) m.dispose();
    built = next;
    rowOffset = offset;
    markers = [];
    for (const thing of level.things) {
      const kind = thing.color ? `${thing.type}_${thing.color}` : thing.type; // keys come in colors
      if (!MARKERS[kind]) continue; // exit, recipe and checkpoints are built by buildLevel
      const [x, , z] = cellCenter(thing.col, thing.row);
      const m = baseFor(kind).createInstance(`m:${kind}`);
      // On its floating shelf if it's on one (its layer), else on the floor or counter.
      const h = built.cellHeight(thing.col, thing.row, thing.layer ?? 0) + (FLYING_TYPES.includes(thing.type) ? PV.flyerLift : 0);
      m.position.set(x, h + (m.sourceMesh ?? m).getBoundingInfo().boundingBox.extendSize.y, z);
      m.isPickable = false;
      markers.push(m);
    }
    const W = level.width * CS;
    const D = level.height * CS;
    // Frame the whole level the first time, and again after a resize.
    if (framedSize !== `${W}x${D}`) {
      camera.setTarget(new Vector3(W / 2, 0, -D / 2));
      // Look in from the start side, a bit from above, with the whole level in view.
      camera.alpha = -Math.PI / 2 - 0.5;
      camera.beta = 0.85;
      // Far enough that the whole level fits the pane, tall or wide.
      const aspect = engine.getAspectRatio(camera) || 1;
      const fovH = 2 * Math.atan(Math.tan(camera.fov / 2) * aspect);
      const fit = Math.hypot(W, D) / 2 / Math.sin(Math.min(camera.fov, fovH) / 2);
      camera.radius = Math.min(PV.maxRadius, Math.max(PV.minRadius, fit * PV.frameDistance));
      framedSize = `${W}x${D}`;
    }
    camera.wheelDeltaPercentage = 0.01;
    stats.builds++;
    stats.lastBuildMs = performance.now() - t;
    dirty = true;
    return true;
  }

  /** Highlight an editor cell (or nothing with row null), on the floor or on floating shelf layer `layer`. */
  function hover(row, col, layer = 0) {
    const level = built?.level;
    const r = row === null ? -1 : row - rowOffset;
    if (!level || r < 0 || col < 0 || r >= level.height || col >= level.width) {
      if (hoverBox.isEnabled()) {
        hoverBox.setEnabled(false);
        dirty = true;
      }
      return;
    }
    const [x, , z] = cellCenter(col, r);
    const cell = level.cells[r][col];
    const shelf = layer > 0 ? level.layers?.[layer - 1]?.cells[r][col] : null;
    const top = shelf && shelf !== 'void' ? built.cellHeight(col, r, layer) : cell === 'wall' ? built.wallHeight : cell === 'void' ? 0 : level.heights[r][col];
    hoverBox.position.set(x, top + 0.5, z);
    hoverBox.setEnabled(true);
    dirty = true;
  }

  function dispose() {
    ro.disconnect();
    engine.stopRenderLoop();
    built?.dispose();
    scene.dispose();
    engine.dispose();
    // Give the GPU memory back now, not whenever the browser gets to it.
    try {
      if (!gl?.isContextLost()) gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // already gone
    }
    canvas.remove();
  }

  return {
    setLevel,
    hover,
    resize,
    dispose,
    stats,
    /** For tests. */
    get camera() {
      return { alpha: camera.alpha, beta: camera.beta, radius: camera.radius };
    },
    get hoverAt() {
      return hoverBox.isEnabled() ? [hoverBox.position.x, hoverBox.position.y, hoverBox.position.z] : null;
    },
    get markerCount() {
      return markers.length;
    },
    /** Each marker's kind and position, for tests. */
    get markerSpots() {
      return markers.map((m) => ({ kind: m.name.slice(2), at: [m.position.x, m.position.y, m.position.z] }));
    },
    /** How many floating shelf layers the 3D view is showing, for tests. */
    get shelvesShown() {
      return built?.level?.layers?.length ?? 0;
    },
    /** The kitchen look it's showing and how many textures its scene holds, for tests. */
    get look() {
      return built?.look ?? null;
    },
    get textureCount() {
      return scene.textures.length;
    },
    /** How many shadow generators the 3D view has (always 0: it never gets shadows). */
    get shadowCount() {
      return scene.lights.filter((l) => l.getShadowGenerator?.()).length;
    },
  };
}
