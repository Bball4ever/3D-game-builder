import { CONFIG } from '../config.js';
import { createPlayer } from '../player/playerController.js';
import { raycast } from '../physics/collision.js';
import { createPistol } from './weapon.js';
import { createEnemies } from './enemies.js';
import { createCrumbs } from './projectiles.js';
import { createPickups } from './pickups.js';
import { createWaves } from './waves.js';
import { addCoins, getCoins } from './wallet.js';

/**
 * The Phase 1 arena game. Owns the fixed-step simulation and the update order:
 * movement → weapon → enemies → crumbs → pickups → waves. The simulation only
 * runs while playing (mouse locked and alive), so pausing freezes everything.
 */
export function createGame({ scene, canvas, input, world, hud, menu }) {
  const dt = 1 / CONFIG.tickRate;
  const player = createPlayer(scene, input, world.colliders);
  scene.activeCamera = player.camera;
  const pistol = createPistol(scene, player.camera);
  const crumbs = createCrumbs(scene, world.colliders);
  const pickups = createPickups(scene, world.colliders);

  const run = { health: CONFIG.player.maxHealth, coins: 0, dead: false, started: false };

  const enemies = createEnemies(scene, world.colliders, {
    onMeleeHit: (damage) => damagePlayer(damage),
    onSpit: (origin, dir) => crumbs.spawn(origin, dir),
    onKilled: (e) => {
      const [min, max] = e.cfg.coins;
      const n = min + Math.floor(Math.random() * (max - min + 1));
      for (let i = 0; i < n; i++) pickups.spawn('coin', e.pos);
      if (e.cfg.donutChance && Math.random() < e.cfg.donutChance) pickups.spawn('donut', e.pos);
    },
  });

  const waves = createWaves({
    spawnPoints: world.spawnPoints,
    spawnEnemy: (type, point) => enemies.spawn(type, point),
    aliveCount: () => enemies.list.length,
    playerPosition: () => player.state.position,
    onWaveStart: (n) => hud.showBanner(`Wave ${n}`),
  });

  function damagePlayer(amount) {
    if (run.dead) return;
    run.health = Math.max(0, run.health - amount);
    hud.hurt();
    if (run.health === 0) die();
  }

  function heal(amount) {
    run.health = Math.min(CONFIG.player.maxHealth, run.health + amount);
  }

  function die() {
    run.dead = true;
    pistol.setVisible(false);
    menu.showDeath({ wave: waves.wave, runCoins: run.coins, totalCoins: getCoins() });
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Reset the arena for a fresh run. Coins already collected are kept. */
  function restart() {
    enemies.clear();
    crumbs.clear();
    pickups.clear();
    pistol.reset();
    pistol.setVisible(true);
    player.reset(CONFIG.player.spawn, 0);
    run.health = CONFIG.player.maxHealth;
    run.coins = 0;
    run.dead = false;
    waves.reset();
  }

  function shoot() {
    const { origin, dir } = player.aim();
    const wallT = Math.min(raycast(origin, dir, world.colliders), CONFIG.pistol.range);
    const hit = enemies.raycastEnemies(origin, dir);
    if (hit && hit.t < wallT) {
      enemies.damage(hit.enemy, CONFIG.pistol.damage);
      pistol.showImpact(origin.map((o, i) => o + dir[i] * hit.t));
    } else if (wallT < CONFIG.pistol.range) {
      pistol.showImpact(origin.map((o, i) => o + dir[i] * wallT));
    }
  }

  function step() {
    player.step(dt);
    if (pistol.tick(dt, input.pressed('shoot'))) shoot();
    enemies.tick(dt, player);
    if (run.dead) return;
    const crumbDamage = crumbs.tick(dt, player.state.position, player.half);
    if (crumbDamage) damagePlayer(crumbDamage);
    if (run.dead) return;
    const got = pickups.tick(dt, player.state.position, player.half, (kind) =>
      kind === 'donut' ? run.health < CONFIG.player.maxHealth : true,
    );
    if (got.coin) {
      run.coins += got.coin;
      addCoins(got.coin);
    }
    for (let i = 0; i < got.donut; i++) heal(CONFIG.donut.heal);
    waves.tick(dt);
  }

  let accumulator = 0;
  const playing = () => input.enabled && !run.dead;

  function update(frameSeconds) {
    if (playing()) {
      run.started = true;
      player.look();
      accumulator += Math.min(frameSeconds, 0.25); // avoid a spiral after a long pause
      while (accumulator >= dt && playing()) {
        step();
        accumulator -= dt;
      }
    } else {
      accumulator = 0;
    }
    input.endFrame();
    player.render(playing() ? accumulator / dt : 1);
    hud.update({
      health: run.health,
      maxHealth: CONFIG.player.maxHealth,
      coins: getCoins(),
      wave: waves.wave,
      enemiesLeft: enemies.list.length + waves.remainingToSpawn,
      playing: playing(),
    });
  }

  restart();

  return { update, restart, damagePlayer, heal, player, enemies, crumbs, pickups, waves, pistol, run };
}
