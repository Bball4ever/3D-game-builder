// Step 30 (audit ADD 1), part b: attack warnings (panned toward the enemy),
// blasts, pickups, doors, checkpoints, moving and hazards.
import { test, expect, freezeSim, sim, setCustomLevels, openCustom } from './helpers.js';
import { CONFIG } from '../src/config.js';
import { level, room } from './maps/shelfMaps.js';

// 20x14 room: a wall across row 6 with a door at column 9; a checkpoint at (5, 12).
const marks = { '5,12': 'C' };
for (let c = 1; c < 19; c++) marks[`${c},6`] = c === 9 ? 'D' : '#';
const MAP = level({ name: 'Sound Room', map: room(marks) });
const at = (c, r, y = 0) => [(c + 0.5) * 2, y, -(r + 0.5) * 2];

async function setup(p) {
  await setCustomLevels(p, [{ id: 'snd', text: MAP }]);
  await openCustom(p, 'Sound Room');
  await freezeSim(p);
}

test('every enemy warning sounds once its warning starts, panned toward the enemy', async ({ game: p }) => {
  await setup(p);
  // Facing +z (yaw 0): +x is your right.
  const cases = [
    ['moldyDough', 'warn_bite', 1.2],
    ['staleLoaf', 'warn_rear', 1.8],
    ['waffleGuard', 'warn_shield', 1.6],
    ['yeastBomb', 'warn_fuse', 1.5],
    ['sprinkle', 'warn_bite', 1],
    ['crumbSpitter', 'warn_spit', 7],
    ['popcornKernel', 'warn_fuse', 2],
    ['pretzelRoller', 'warn_coil', 7],
    ['cinnamonSwirl', 'warn_swirl', 5],
    ['iceCreamScoop', 'warn_scoop', 7],
    ['jellyBouncer', 'warn_hop', 5],
    ['sourdoughStarter', 'warn_rattle', 5],
  ];
  for (const [type, name, d] of cases) {
    for (const side of [-1, 1]) {
      const r = await p.evaluate(({ type, d, side, spot }) => {
        const g = window.game;
        g.run.screen = null;
        g.enemies.clear();
        g.run.health = g.run.maxHealth = 1e6;
        g.player.reset(spot, 0);
        g.update(1 / 60);
        g.sound.log.length = 0;
        const half = g.enemies.spawn(type, [0, -50, 0], {}).half[1]; // (its size, then a fresh one)
        g.enemies.clear();
        const e = g.enemies.spawn(type, [spot[0] + side * d, half + 0.01, spot[2]], { awake: true });
        e.cooldown = 0;
        if (typeof e.spawnTimer === 'number') e.spawnTimer = Math.min(e.spawnTimer, 1.5); // (a Sourdough Starter's first dough comes sooner)
        for (let i = 0; i < 360; i++) {
          g.player.reset(spot, 0);
          g.update(1 / 60);
          if (g.sound.log.some((x) => x.name.startsWith('warn_'))) break;
        }
        return g.sound.log.filter((x) => x.name.startsWith('warn_')).map((x) => [x.name, x.pan]);
      }, { type, d, side, spot: at(10, 10) });
      console.log(type, side, JSON.stringify(r));
      const mine = r.filter(([n]) => n === name);
      expect(mine.length, `${type} ${side}`).toBeGreaterThan(0);
      expect(Math.sign(mine[0][1]), `${type} pan`).toBe(side);
    }
  }
});

test('hazard warnings sound only near you; a boss attack warning sounds', async ({ game: p }) => {
  await setup(p);
  const hz = await p.evaluate((R) => {
    const g = window.game;
    g.run.screen = null;
    g.player.reset([20, 0, -20], 0); // facing +z: +x is your right
    g.update(1 / 60);
    const pos = g.player.state.position;
    g.sound.log.length = 0;
    g.hazardSound('warn_burner', [pos[0] - 3, pos[1], pos[2]]); // near, on your left
    g.hazardSound('warn_vent', [pos[0] + R + 5, pos[1], pos[2]]); // too far
    return g.sound.log.map((x) => [x.name, x.pan]);
  }, CONFIG.sound.hazardRange);
  expect(hz.length).toBe(1);
  expect(hz[0][0]).toBe('warn_burner');
  expect(hz[0][1]).toBeLessThan(0);
  // A boss in the Sandbox: its first attack's warning.
  const r = await p.evaluate(() => {
    const g = window.game;
    g.startSandbox();
    g.run.screen = null;
    g.sandbox.boss('burntLoaf');
    g.run.health = g.run.maxHealth = 1e6;
    g.sound.log.length = 0;
    const h = g.boss.boss.home;
    const spot = [h[0], h[1], h[2] - 8]; // in front of its platform, in sight
    g.player.reset(spot, 0);
    g.update(1 / 60);
    g.boss.damage(1); // (a first hit starts the fight)
    for (let i = 0; i < 60 * 20; i++) {
      g.run.health = 1e6;
      g.player.reset(spot, 0);
      g.update(1 / 60);
      if (g.sound.log.some((x) => x.name.startsWith('warn_'))) break;
    }
    return g.sound.log.filter((x) => x.name.startsWith('warn_') || x.name === 'bossStart').map((x) => x.name);
  });
  console.log('boss', JSON.stringify(r));
  expect(r).toContain('bossStart');
  expect(r.some((n) => ['warn_pin', 'warn_slam', 'warn_summon'].includes(n))).toBe(true);
});

test('blasts, coins, keys, doors, checkpoints, jumps and dashes each sound; footsteps keep to their timer', async ({ game: p }) => {
  await setup(p);
  const r = await p.evaluate((spots) => {
    const g = window.game;
    const out = {};
    const log = () => g.sound.log.map((x) => x.name);
    g.run.screen = null;
    g.run.health = g.run.maxHealth = 1e6;
    g.enemies.clear();
    // A blast.
    g.sound.log.length = 0;
    g.explode([spots.far[0], 1, spots.far[2]], { damage: 0, splashRadius: 1, splashMin: 0 });
    out.blast = log();
    // A coin at your feet.
    g.player.reset(spots.open, 0);
    g.update(1 / 60);
    g.sound.log.length = 0;
    g.pickups.spawn('coin', [...g.player.state.position]);
    for (let i = 0; i < 90; i++) g.update(1 / 60);
    out.coin = log();
    // The door: walk up to it.
    g.sound.log.length = 0;
    for (let i = 0; i < 30; i++) {
      g.player.reset(spots.door, 0);
      g.update(1 / 60);
    }
    out.door = log();
    // The checkpoint.
    g.sound.log.length = 0;
    for (let i = 0; i < 10; i++) {
      g.player.reset(spots.check, 0);
      g.update(1 / 60);
    }
    out.check = log();
    return out;
  }, { far: at(15, 3), open: at(12, 10), door: at(9, 7), check: at(5, 12) });
  expect(r.blast).toContain('blast');
  expect(r.coin).toContain('coin');
  expect(r.door).toContain('doorOpen');
  expect(r.check).toContain('checkpoint');
  // Jump and dash.
  await p.evaluate((s) => { window.game.player.reset(s, 0); window.game.sound.log.length = 0; }, at(12, 10));
  await sim(p, 30);
  await sim(p, 40, [], ['jump']);
  await sim(p, 40, [], ['dash']);
  const moves = await p.evaluate(() => window.game.sound.log.map((x) => x.name));
  expect(moves).toContain('jump');
  expect(moves).toContain('dash');
  // Footsteps: 4 s of walking.
  await p.evaluate((s) => { window.game.player.reset(s, Math.PI / 2); }, at(2, 9));
  await sim(p, 20);
  await p.evaluate(() => { window.game.sound.log.length = 0; });
  await sim(p, 240, ['forward']);
  const steps = await p.evaluate(() => window.game.sound.log.filter((x) => x.name === 'step').length);
  console.log('steps', steps);
  // 4 s at one step every 0.38 s (walking speed is under stepFastSpeed): 4 / 0.38 = 10.5.
  expect(CONFIG.move.walkSpeed).toBeLessThan(CONFIG.sound.stepFastSpeed);
  expect(steps).toBeGreaterThanOrEqual(9);
  expect(steps).toBeLessThanOrEqual(12);
  // A Cherry Bomb: thrown, its fuse ticks (faster as it burns down), then the blast.
  const bomb = await p.evaluate(([s, fuse]) => {
    const g = window.game;
    g.player.reset(s, 0);
    g.update(1 / 60);
    g.setBombCount?.(1);
    g.sound.log.length = 0;
    g.bombs.spawn([s[0], 1.5, s[2] + 1], [0, 2, 3]);
    for (let i = 0; i < 60 * (fuse + 0.5); i++) g.update(1 / 60);
    const ticks = g.sound.log.filter((x) => x.name === 'bombFuse').map((x) => x.t);
    return { ticks: ticks.length, blast: g.sound.log.some((x) => x.name === 'blast') };
  }, [at(12, 3), CONFIG.bomb.fuse]);
  console.log('bomb', JSON.stringify(bomb));
  // A 3 s fuse: gaps from 0.45 s down to 0.12 s, so between 3 / 0.45 and 3 / 0.12 ticks.
  expect(bomb.ticks).toBeGreaterThanOrEqual(Math.floor(CONFIG.bomb.fuse / 0.45));
  expect(bomb.ticks).toBeLessThanOrEqual(Math.ceil(CONFIG.bomb.fuse / 0.12));
  expect(bomb.blast).toBe(true);
});
