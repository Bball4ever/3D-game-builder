// The quick check (`npm run test:smoke`): every level loads, and you can
// move, shoot and get hit.
import { test, expect, play, freezeSim, sim, cell, aimAt, startLevel } from './helpers.js';

test.describe('@smoke', () => {
  test('every level loads with enemies and a working exit', async ({ game: p }) => {
    const count = await p.evaluate(() => window.game.levels.length);
    expect(count).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < count; i++) {
      await startLevel(p, i);
      const info = await p.evaluate(() => {
        const g = window.game;
        return { enemies: g.enemies.list.length, exit: Boolean(g.lvl.built.exit), recipe: Boolean(g.lvl.built.recipe) };
      });
      expect(info.enemies, `level ${i + 1} enemies`).toBeGreaterThan(0);
      expect(info.exit && info.recipe, `level ${i + 1} exit and recipe`).toBe(true);
    }
  });

  test('you can move, shoot an enemy and get hit', async ({ game: p }) => {
    await play(p);
    await freezeSim(p);
    // Move: walk forward for a second.
    const start = await p.evaluate(() => [...window.game.player.state.position]);
    const moved = await sim(p, 60, ['forward']);
    expect(Math.hypot(moved.pos[0] - start[0], moved.pos[2] - start[2])).toBeGreaterThan(2);
    // Shoot: a dough 8 m ahead in the open bottom hall of Level 1.
    await p.evaluate(
      ([you, them]) => {
        const g = window.game;
        g.enemies.clear();
        g.player.reset(you, Math.PI / 2);
        const e = g.enemies.spawn('moldyDough', them, { id: 'target' });
        e.cfg = { ...e.cfg, speed: 0, damage: 0 };
      },
      [cell(5, 11), cell(9, 11)],
    );
    await aimAt(p, 'target');
    await sim(p, 20, ['shoot'], ['shoot']);
    const health = await p.evaluate(() => window.game.enemies.list[0]?.health ?? 0);
    expect(health).toBeLessThan(70);
    // Get hit: a dough right next to you bites.
    const hurt = await p.evaluate((pos) => {
      const g = window.game;
      g.enemies.clear();
      g.run.health = 100;
      const e = g.enemies.spawn('moldyDough', [pos[0] + 1.2, 0, pos[2]], { awake: true });
      for (let i = 0; i < 180 && g.run.health >= 100; i++) g.update(1 / 60);
      return g.run.health;
    }, cell(5, 11));
    expect(hurt).toBeLessThan(100);
  });
});
