import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

import { createInput } from './input/input.js';
import { createMenu } from './ui/menu.js';
import { createHud } from './ui/hud.js';
import { createGame } from './game/game.js';

const canvas = document.getElementById('renderCanvas');
const engine = new Engine(canvas, true);
const scene = new Scene(engine);

// Lighting and sky are shared by every level.
scene.clearColor = new Color4(0.98, 0.92, 0.8, 1); // warm cream
const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
hemi.intensity = 0.8;
hemi.groundColor = new Color3(0.5, 0.45, 0.42);
// Warm kitchen light from above (no shadows: keeps it smooth on a Chromebook).
const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.6), scene);
sun.intensity = 0.55;
sun.diffuse = new Color3(1, 0.93, 0.8);

const input = createInput(canvas);
const hud = createHud();

let game;
const menu = createMenu(canvas, {
  getScreen: () => game.run.screen,
  onTryAgain: () => game.respawn(),
  onNextLevel: () => game.nextLevel(),
  onPlayAgain: () => game.startLevel(0),
  onRestart: () => game.startLevel(0),
  onResetProgress: () => game.resetProgress(),
});
game = createGame({ scene, input, hud, menu });

scene.onBeforeRenderObservable.add(() => game.update(engine.getDeltaTime() / 1000));
engine.runRenderLoop(() => scene.render());
window.addEventListener('resize', () => engine.resize());

// Handy for debugging and tests in the console.
window.game = { engine, scene, input, hud, ...game };
