import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { boxFromMesh } from './physics/collision.js';

/**
 * Builds the test level: lights, ground and a few boxes.
 * Returns the colliders the player collides with.
 */
export function createWorld(scene) {
  scene.clearColor = new Color4(0.55, 0.75, 0.95, 1);

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.8;
  hemi.groundColor = new Color3(0.45, 0.45, 0.5);
  const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene);
  sun.intensity = 0.6;

  const ground = MeshBuilder.CreateGround('ground', { width: 100, height: 100 }, scene);
  const groundMat = new StandardMaterial('groundMat', scene);
  groundMat.diffuseColor = new Color3(0.35, 0.55, 0.3);
  groundMat.specularColor = Color3.Black();
  ground.material = groundMat;
  // Give the ground collider some thickness so fast falls can't pass through.
  const groundCollider = boxFromMesh(ground);
  groundCollider.min[1] -= 1;
  const colliders = [groundCollider];

  // [x, z, width, height, depth, color]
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
    colliders.push(boxFromMesh(box));
  });

  return { colliders };
}
