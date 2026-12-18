import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { boxFromMesh } from './physics/collision.js';

const ARENA_SIZE = 100;
const WALL_HEIGHT = 3;
const SPAWN_RING_RADIUS = 22;
const SPAWN_POINT_COUNT = 8;

/**
 * Builds the arena: lights, ground, boxes and edge walls.
 * Returns the level colliders and the enemy spawn points ([x, 0, z] feet).
 */
export function createWorld(scene) {
  scene.clearColor = new Color4(0.98, 0.92, 0.8, 1); // warm cream
  scene.ambientColor = new Color3(0.2, 0.18, 0.15);

  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.8;
  hemi.groundColor = new Color3(0.5, 0.45, 0.42);
  const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene);
  sun.intensity = 0.6;

  const colliders = [];
  const solid = (mesh, color) => {
    const mat = new StandardMaterial(`${mesh.name}Mat`, scene);
    mat.diffuseColor = new Color3(...color);
    mat.specularColor = new Color3(0.05, 0.05, 0.05);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix(); // static: skip per-frame matrix work
    mat.freeze();
    const collider = boxFromMesh(mesh);
    colliders.push(collider);
    return collider;
  };

  // Ground: a warm wooden bakery floor. Thick collider so fast falls can't pass through.
  const ground = MeshBuilder.CreateGround('ground', { width: ARENA_SIZE, height: ARENA_SIZE }, scene);
  solid(ground, [0.66, 0.53, 0.4]).min[1] -= 1;

  // Boxes: [x, z, width, height, depth, color]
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
    solid(box, c);
  });

  // Walls around the edge so nobody walks off the world.
  const halfSize = ARENA_SIZE / 2;
  const walls = [
    [0, halfSize + 0.5, ARENA_SIZE + 2, 1],
    [0, -halfSize - 0.5, ARENA_SIZE + 2, 1],
    [halfSize + 0.5, 0, 1, ARENA_SIZE],
    [-halfSize - 0.5, 0, 1, ARENA_SIZE],
  ];
  walls.forEach(([x, z, w, d], i) => {
    const wall = MeshBuilder.CreateBox(`wall${i}`, { width: w, height: WALL_HEIGHT, depth: d }, scene);
    wall.position = new Vector3(x, WALL_HEIGHT / 2, z);
    solid(wall, [0.93, 0.87, 0.76]);
  });

  // Enemy spawn points in a ring around the middle (none of them inside a box).
  const spawnPoints = [];
  for (let i = 0; i < SPAWN_POINT_COUNT; i++) {
    const a = (i / SPAWN_POINT_COUNT) * Math.PI * 2;
    spawnPoints.push([Math.sin(a) * SPAWN_RING_RADIUS, 0, Math.cos(a) * SPAWN_RING_RADIUS]);
  }

  return { colliders, spawnPoints };
}
