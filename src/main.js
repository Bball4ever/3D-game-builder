import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';

import { createWorld } from './world.js';
import { createInput } from './input/input.js';
import { MOVE, createPlayer } from './player/playerController.js';
import { createMenu } from './ui/menu.js';

const canvas = document.getElementById('renderCanvas');
const engine = new Engine(canvas, true);
const scene = new Scene(engine);

const world = createWorld(scene);
const input = createInput(canvas);
const player = createPlayer(scene, input, world.colliders);
scene.activeCamera = player.camera;
createMenu(canvas);

scene.onBeforeRenderObservable.add(() => {
  player.update(engine.getDeltaTime() / 1000);
});

engine.runRenderLoop(() => scene.render());
window.addEventListener('resize', () => engine.resize());

// Handy for debugging in the console.
window.game = { engine, scene, player, input, MOVE };
