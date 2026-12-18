import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
// Side effect: registers the collision coordinator used by checkCollisions.
import '@babylonjs/core/Collisions/collisionCoordinator';

const canvas = document.getElementById('renderCanvas');
const overlay = document.getElementById('overlay');

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.55, 0.75, 0.95, 1);

// Physics-lite: gravity and collisions handled by Babylon's camera collision system.
scene.gravity = new Vector3(0, -0.5, 0);
scene.collisionsEnabled = true;

// Lights
const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
hemi.intensity = 0.8;
hemi.groundColor = new Color3(0.45, 0.45, 0.5);
const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene);
sun.intensity = 0.6;

// Ground
const ground = MeshBuilder.CreateGround('ground', { width: 100, height: 100 }, scene);
const groundMat = new StandardMaterial('groundMat', scene);
groundMat.diffuseColor = new Color3(0.35, 0.55, 0.3);
groundMat.specularColor = Color3.Black();
ground.material = groundMat;
ground.checkCollisions = true;

// A few boxes scattered around: [x, z, width, height, depth, color]
const boxes = [
  [6, 8, 2, 2, 2, [0.8, 0.3, 0.3]],
  [-8, 5, 3, 1.5, 3, [0.3, 0.4, 0.8]],
  [12, -6, 2, 4, 2, [0.85, 0.7, 0.25]],
  [-5, -10, 4, 2, 1, [0.6, 0.35, 0.7]],
  [0, 15, 6, 3, 1, [0.5, 0.5, 0.5]],
  [-15, -2, 2, 2, 6, [0.3, 0.7, 0.7]],
  [18, 10, 3, 3, 3, [0.75, 0.45, 0.2]],
  [-12, 16, 1.5, 5, 1.5, [0.9, 0.9, 0.9]],
];
boxes.forEach(([x, z, w, h, d, c], i) => {
  const box = MeshBuilder.CreateBox(`box${i}`, { width: w, height: h, depth: d }, scene);
  box.position = new Vector3(x, h / 2, z);
  const mat = new StandardMaterial(`boxMat${i}`, scene);
  mat.diffuseColor = new Color3(...c);
  box.material = mat;
  box.checkCollisions = true;
});

// First-person camera
const camera = new UniversalCamera('player', new Vector3(0, 1.8, -10), scene);
camera.setTarget(new Vector3(0, 1.8, 0));
camera.attachControl(canvas, true);
camera.applyGravity = true;
camera.checkCollisions = true;
camera.ellipsoid = new Vector3(0.5, 0.9, 0.5); // player body; eyes sit ~0.9 above its center
camera.minZ = 0.1;
camera.speed = 0.4;
camera.inertia = 0.7;
camera.angularSensibility = 2000;
// WASD
camera.keysUp = [87];    // W
camera.keysDown = [83];  // S
camera.keysLeft = [65];  // A
camera.keysRight = [68]; // D
camera.keysUpward = [];
camera.keysDownward = [];

// Pointer lock: click to lock, Esc releases (browser default).
canvas.addEventListener('click', () => {
  if (document.pointerLockElement !== canvas) canvas.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  overlay.classList.toggle('hidden', document.pointerLockElement === canvas);
});

engine.runRenderLoop(() => scene.render());
window.addEventListener('resize', () => engine.resize());

// Handy for debugging in the console.
window.game = { engine, scene, camera };
