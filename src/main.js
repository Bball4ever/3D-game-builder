import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';

import { createWorld } from './world.js';
import { createInput } from './input/input.js';
import { createMenu } from './ui/menu.js';
import { createHud } from './ui/hud.js';
import { createGame } from './game/game.js';

const canvas = document.getElementById('renderCanvas');
const engine = new Engine(canvas, true);
const scene = new Scene(engine);

const world = createWorld(scene);
const input = createInput(canvas);
const hud = createHud();

let game;
const menu = createMenu(canvas, {
  isDead: () => game.run.dead,
  onTryAgain: () => game.restart(),
});
game = createGame({ scene, canvas, input, world, hud, menu });

scene.onBeforeRenderObservable.add(() => game.update(engine.getDeltaTime() / 1000));
engine.runRenderLoop(() => scene.render());
window.addEventListener('resize', () => engine.resize());

// Handy for debugging and tests in the console.
window.game = { engine, scene, input, world, ...game };
