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
import { createBuilder } from './builder/builder.js';
import { createEditsScreen } from './ui/editsScreen.js';
import { createGunWorkshop } from './ui/gunWorkshop.js';
import { customGuns } from './game/customGuns.js';
import { createEnemyWorkshop } from './ui/enemyWorkshop.js';
import { customEnemies } from './game/customEnemies.js';
import { getLevel } from './builder/customLevels.js';
import { getShowFps } from './input/settings.js';
import { CONFIG } from './config.js';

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
let builder;
const editsScreen = createEditsScreen();
const gunWorkshop = createGunWorkshop();
const enemyWorkshop = createEnemyWorkshop();
/** Play a custom level (from Test Play, My Levels or Zane's Levels). */
// A level's own custom guns ('gun:' lines) show on its gun pick as 'lv:<n>'.
const levelGuns = (level) => (level.customGuns ?? []).map((g, i) => ({ id: `lv:${i}`, name: `${g.name} (custom)` }));
const playCustom = (level, info) => menu.startCustom(() => game.startCustom(level, info), { levelGuns: levelGuns(level), onPick: (ids) => game.setLevelPick(ids, level) });
const menu = createMenu(canvas, {
  getScreen: () => game.run.screen,
  onTryAgain: () => game.respawn(),
  onGiftPick: (item) => game.claimGift(item),
  onNextLevel: () => game.nextLevel(),
  onPlayAgain: () => game.startLevel(0),
  onRestart: () => game.restartWorld(),
  getWorlds: () => game.worldsInfo(),
  onStartWorld: (w) => game.startWorld(w),
  onEquipLoadout: () => game.equipLoadout(),
  getCarried: () => game.lvl.loadout,
  // The level is loaded but not started (the Main Menu): your gun pick still counts.
  canPickNow: () => !!game && game.lvl.time === 0 && !game.run.screen,
  onResetProgress: () => game.resetProgress(),
  onOpenBuilder: () => {
    game.leaveCustom();
    builder.openMenu();
  },
  // From a custom level back to the editor (your own levels) or the builder menu.
  onBackToBuilder: () => {
    const c = game.lvl.custom;
    game.leaveCustom();
    if (c?.source === 'mine' && getLevel(c.id)) builder.openEditor(c.id);
    else builder.openMenu();
  },
  onCustomAgain: () => {
    const c = game.lvl.custom;
    if (c?.source === 'sandbox') menu.startCustom(() => game.startSandbox(), { pick: false }); // the Sandbox picks its guns in its own menu
    else if (c) playCustom(c.level, { source: c.source, id: c.id });
  },
  onCustomCancel: () => builder.openMenu(),
  // Main Menu in the middle of a level: start it over (a custom level: back to your place in the main game).
  onLeaveLevel: () => (game.lvl.custom ? game.leaveCustom() : game.nextLevel()),
  onStartSandbox: () => {
    game.leaveCustom();
    game.startSandbox();
  },
  getSandbox: () => game?.sandbox ?? null,
  onOpenEdits: (done) => editsScreen.open(done),
  onOpenGuns: (done) => gunWorkshop.open(done),
  getCustomGuns: () => customGuns(),
  onOpenEnemies: (done) => enemyWorkshop.open(done),
  getCustomEnemies: () => customEnemies(),
});
game = createGame({ scene, input, hud, menu });
builder = createBuilder({
  onPlay: (level, info) => {
    builder.close();
    playCustom(level, info);
  },
  onClose: () => {
    if (!game.lvl.custom) menu.showMain();
  },
  onOpenEdits: () => editsScreen.open(),
  onOpenGuns: () => gunWorkshop.open(() => builder.refreshGuns?.()),
  onOpenEnemies: () => enemyWorkshop.open(() => builder.refreshEnemies?.()),
});

scene.onBeforeRenderObservable.add(() => game.update(engine.getDeltaTime() / 1000));
// The 3D scene sleeps while the Level Builder is open.
engine.runRenderLoop(() => {
  if (!builder.isOpen()) scene.render();
});
window.addEventListener('resize', () => engine.resize());

// Show FPS: a small number under the coins, from a timer (not every frame). Hidden in the Level Builder.
const fpsBox = document.getElementById('fpsBox');
const fpsText = document.getElementById('fpsText');
setInterval(() => {
  const show = getShowFps() && !builder.isOpen();
  fpsBox.hidden = !show;
  if (show) fpsText.textContent = Math.round(engine.getFps());
}, CONFIG.looks.fpsEvery * 1000);

// Handy for debugging and tests in the console.
window.game = { engine, scene, input, hud, builder, editsScreen, gunWorkshop, enemyWorkshop, ...game };

// Step 30: a short tick for every button, dropdown and checkbox click, in the
// menus, the Level Builder and the workshops alike (one listener for all).
document.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('button, select, input[type="checkbox"], input[type="radio"]')) game.sound.play('click');
});
