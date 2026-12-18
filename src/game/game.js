import { CONFIG } from '../config.js';
import { createPlayer } from '../player/playerController.js';
import { raycast } from '../physics/collision.js';
import { LEVELS } from '../levels/index.js';
import { buildLevel, cellCenter } from '../levels/buildLevel.js';
import { ENEMY_TYPES } from '../levels/parseLevel.js';
import { createFlowField } from './pathfinding.js';
import { createPistol } from './weapon.js';
import { createEnemies } from './enemies.js';
import { createCrumbs } from './projectiles.js';
import { createPickups } from './pickups.js';
import { addCoins, getCoins } from './wallet.js';
import { loadLevelIndex, saveLevelIndex } from './progress.js';

/**
 * The game: loads levels and runs the fixed-step simulation in this order:
 * movement → weapon → enemies → crumbs → pickups → level triggers.
 * The simulation only runs while playing (mouse locked, no screen open),
 * so pausing freezes everything.
 *
 * Level rules: grab the recipe (wakes every enemy, opens the exit, saves a
 * checkpoint), then leave through the exit. Dying respawns you at the last
 * checkpoint: killed enemies stay dead, living ones go back to their spots,
 * and anything left on the ground is lost except unpicked map donuts.
 */
export function createGame({ scene, input, hud, menu }) {
  const dt = 1 / CONFIG.tickRate;
  const player = createPlayer(scene, input);
  scene.activeCamera = player.camera;
  const pistol = createPistol(scene, player.camera);
  const crumbs = createCrumbs(scene);
  const pickups = createPickups(scene);

  const run = {
    health: CONFIG.player.maxHealth,
    screen: null, // null while playing; 'dead' | 'complete' | 'win' when a screen is up
  };

  // Per-level state
  const lvl = {
    index: 0,
    built: null,
    flow: null,
    hasRecipe: false,
    checkpoint: null, // { pos, yaw }
    usedCheckpoints: new Set(),
    deadIds: new Set(), // enemies killed in this level (by map id)
    takenIds: new Set(), // map donuts picked up
    coins: 0, // coins picked up in this level
    nearExit: false,
  };

  const enemies = createEnemies(scene, {
    onMeleeHit: (damage, from) => damagePlayer(damage, from),
    onSpit: (origin, dir) => crumbs.spawn(origin, dir),
    onKilled: (e) => {
      if (e.id) lvl.deadIds.add(e.id);
      const [min, max] = e.cfg.coins;
      const n = min + Math.floor(Math.random() * (max - min + 1));
      for (let i = 0; i < n; i++) pickups.spawn('coin', e.pos);
      if (e.cfg.donutChance && Math.random() < e.cfg.donutChance) pickups.spawn('donut', e.pos);
    },
  });

  const level = () => LEVELS[lvl.index];

  function damagePlayer(amount, from = null) {
    if (run.screen) return;
    run.health = Math.max(0, run.health - amount);
    hud.hurt(from);
    if (run.health === 0) {
      run.screen = 'dead';
      pistol.setVisible(false);
      menu.showDeath({ levelName: level().name, levelCoins: lvl.coins, totalCoins: getCoins() });
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  function heal(amount) {
    run.health = Math.min(CONFIG.player.maxHealth, run.health + amount);
  }

  /** Put enemies and map donuts in their starting spots (skipping killed/taken ones). */
  function placeThings() {
    enemies.clear();
    pickups.clear();
    for (const t of level().things) {
      const [x, , z] = cellCenter(t.col, t.row);
      if (ENEMY_TYPES.includes(t.type) && !lvl.deadIds.has(t.id)) {
        enemies.spawn(t.type, [x, 0, z], { id: t.id, awake: lvl.hasRecipe });
      } else if (t.type === 'donut' && !lvl.takenIds.has(t.id)) {
        pickups.spawn('donut', [x, 0.3, z], { pop: false, id: t.id });
      }
    }
  }

  /** Start (or restart) at the last checkpoint with full health. */
  function respawn() {
    crumbs.clear();
    pistol.reset();
    pistol.setVisible(true);
    placeThings();
    player.reset(lvl.checkpoint.pos, lvl.checkpoint.yaw);
    lvl.flow.reset();
    lvl.nearExit = false;
    run.health = CONFIG.player.maxHealth;
    run.screen = null;
  }

  /** Load level `index` fresh: no recipe, no checkpoints, everyone alive. */
  function startLevel(index) {
    lvl.built?.dispose();
    lvl.index = index;
    saveLevelIndex(index);
    const built = buildLevel(scene, level());
    lvl.built = built;
    lvl.flow = createFlowField({ width: level().width, height: level().height, walkable: built.walkable });
    player.setColliders(built.colliders);
    enemies.setLevel(built.colliders, lvl.flow);
    crumbs.setColliders(built.colliders);
    pickups.setColliders(built.colliders);
    lvl.hasRecipe = false;
    lvl.usedCheckpoints.clear();
    lvl.deadIds.clear();
    lvl.takenIds.clear();
    lvl.coins = 0;
    lvl.checkpoint = { pos: built.start.pos, yaw: built.start.yaw };
    built.exit.setOpen(false);
    built.recipe.setTaken(false);
    for (const c of built.checkpoints) c.setActive(false);
    respawn();
    hud.showBanner(`Level ${index + 1}: ${level().name}`);
    menu.setLevelInfo({ number: index + 1, name: level().name });
  }

  function shoot() {
    const { origin, dir } = player.aim();
    const wallT = Math.min(raycast(origin, dir, lvl.built.colliders), CONFIG.pistol.range);
    const hit = enemies.raycastEnemies(origin, dir);
    if (hit && hit.t < wallT) {
      const killed = enemies.damage(hit.enemy, CONFIG.pistol.damage);
      hud.hitMarker(killed);
      pistol.showImpact(origin.map((o, i) => o + dir[i] * hit.t));
    } else if (wallT < CONFIG.pistol.range) {
      pistol.showImpact(origin.map((o, i) => o + dir[i] * wallT));
    }
  }

  /** Is the player standing at (x, z), on the floor? */
  function playerAt([x, , z]) {
    const p = player.state.position;
    return Math.hypot(p[0] - x, p[2] - z) < CONFIG.level.pickupRadius && player.feetY < 1.5;
  }

  function checkTriggers() {
    const built = lvl.built;
    if (!lvl.hasRecipe && playerAt(built.recipe.pos)) {
      lvl.hasRecipe = true;
      built.recipe.setTaken(true);
      built.exit.setOpen(true);
      enemies.wakeAll();
      lvl.checkpoint = { pos: [...built.recipe.pos], yaw: player.state.yaw };
      hud.showBanner('Recipe grabbed! Escape!');
    }
    for (const c of built.checkpoints) {
      if (!lvl.usedCheckpoints.has(c.id) && playerAt(c.pos)) {
        lvl.usedCheckpoints.add(c.id);
        c.setActive(true);
        lvl.checkpoint = { pos: [...c.pos], yaw: player.state.yaw };
        hud.showBanner('Checkpoint');
      }
    }
    const atExit = playerAt(built.exit.pos);
    if (atExit && !lvl.nearExit) {
      if (lvl.hasRecipe) completeLevel();
      else hud.showBanner('Find the recipe first');
    }
    lvl.nearExit = atExit;
  }

  function completeLevel() {
    const last = lvl.index === LEVELS.length - 1;
    run.screen = last ? 'win' : 'complete';
    if (last) {
      saveLevelIndex(0);
      menu.showWin({ totalCoins: getCoins() });
    } else {
      saveLevelIndex(lvl.index + 1);
      menu.showLevelComplete({ levelName: level().name, levelCoins: lvl.coins, totalCoins: getCoins() });
    }
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function step() {
    player.step(dt);
    lvl.flow.update(player.state.position[0], player.state.position[2]);
    if (pistol.tick(dt, input.pressed('shoot'))) shoot();
    enemies.tick(dt, player);
    if (run.screen) return;
    for (const hit of crumbs.tick(dt, player.state.position, player.half)) damagePlayer(hit.damage, hit.from);
    if (run.screen) return;
    const got = pickups.tick(dt, player.state.position, player.half, (kind) =>
      kind === 'donut' ? run.health < CONFIG.player.maxHealth : true,
    );
    if (got.coin) {
      lvl.coins += got.coin;
      addCoins(got.coin);
    }
    for (let i = 0; i < got.donut; i++) heal(CONFIG.donut.heal);
    for (const id of got.ids) lvl.takenIds.add(id);
    checkTriggers();
  }

  let accumulator = 0;
  const playing = () => input.enabled && !run.screen;

  function update(frameSeconds) {
    if (playing()) {
      player.look();
      accumulator += Math.min(frameSeconds, 0.25); // avoid a spiral after a long pause
      while (accumulator >= dt && playing()) {
        step();
        accumulator -= dt;
      }
      lvl.built.animate(frameSeconds);
    } else {
      accumulator = 0;
    }
    input.endFrame();
    player.render(playing() ? accumulator / dt : 1);
    hud.update({
      health: run.health,
      maxHealth: CONFIG.player.maxHealth,
      coins: getCoins(),
      goal: `Level ${lvl.index + 1} · ${lvl.hasRecipe ? 'Escape!' : 'Find the recipe'}`,
      escaping: lvl.hasRecipe,
      playerPos: player.state.position,
      playerYaw: player.state.yaw,
      playing: playing(),
    });
  }

  startLevel(loadLevelIndex(LEVELS.length));

  return {
    update,
    respawn,
    startLevel,
    nextLevel: () => startLevel(Math.min(lvl.index + 1, LEVELS.length - 1)),
    damagePlayer,
    heal,
    player,
    enemies,
    crumbs,
    pickups,
    pistol,
    run,
    lvl,
    levels: LEVELS,
  };
}
