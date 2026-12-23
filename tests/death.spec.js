// The death rule: after dying you go back to your last checkpoint; enemies
// killed before it stay dead, ones killed after it come back. Also the
// healing donut drop rate.
import { test, expect, play, freezeSim, menuClick, startClick } from './helpers.js';

test('Try Again: back at the checkpoint, only enemies killed after it return', async ({ game: p }) => {
  await play(p);
  const ids = await p.evaluate(() => {
    const g = window.game;
    const L = g.enemies.list;
    const a = L[0];
    const b = L[L.length - 1];
    g.enemies.damage(a, 999);
    return [a.id, b.id];
  });
  const cp = await p.evaluate(() => window.game.lvl.built.checkpoints[0].pos);
  await p.evaluate((cp) => {
    const g = window.game;
    g.enemies.list.forEach((e) => {
      e.cfg = { ...e.cfg, damage: 0 };
    });
    g.player.reset(cp, 0);
  }, cp);
  await expect.poll(() => p.evaluate(() => window.game.lvl.usedCheckpoints.size)).toBe(1);
  await expect(p.locator('#waveBanner')).toHaveText('Checkpoint');
  await p.evaluate((id) => {
    const g = window.game;
    g.enemies.damage(
      g.enemies.list.find((x) => x.id === id),
      999,
    );
  }, ids[1]);
  const aliveBefore = await p.evaluate(() => window.game.enemies.list.length);
  await p.evaluate(() => window.game.damagePlayer(9999));
  await expect(p.locator('#tryAgainBtn')).toBeVisible();
  await startClick(p, '#tryAgainBtn');
  await p.waitForTimeout(500);
  const after = await p.evaluate(() => {
    const g = window.game;
    const ids = g.enemies.list.map((e) => e.id);
    return { screen: g.run.screen, ids, at: g.player.state.position };
  });
  expect(after.screen).toBe(null);
  expect(after.ids).not.toContain(ids[0]);
  expect(after.ids).toContain(ids[1]);
  expect(after.ids.length).toBe(aliveBefore + 1);
  expect(Math.hypot(after.at[0] - cp[0], after.at[2] - cp[2])).toBeLessThan(0.5);
});

test('a Sprinkle Swarm: sprinkles killed before the checkpoint stay dead', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const sprinkles = () => g.enemies.list.filter((e) => e.type === 'sprinkle');
    const atStart = sprinkles().map((e) => e.id);
    for (const e of sprinkles().slice(0, 2)) g.enemies.damage(e, 20);
    g.player.reset([41, 0, -41], 0); // the checkpoint at (20,20)
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    const checkpoint = Boolean(g.lvl.checkpoint);
    for (const e of sprinkles()) g.enemies.damage(e, 20);
    g.run.armor = 0;
    g.damagePlayer(1e6);
    g.respawn();
    return { atStart, checkpoint, afterRespawn: sprinkles().map((e) => e.id) };
  });
  expect(r.atStart.length).toBe(5);
  expect(r.checkpoint).toBe(true);
  expect(r.afterRespawn).toEqual(r.atStart.slice(2));
});

test('donuts drop from about 1 in 12 Moldy Dough kills', async ({ game: p }) => {
  await play(p);
  const n = await p.evaluate(() => {
    const g = window.game;
    let n = 0;
    for (let i = 0; i < 1200; i++) {
      g.pickups.clear();
      const e = g.enemies.spawn('moldyDough', [500, 0, 500]);
      g.enemies.damage(e, 999);
      if (g.pickups.live.some((x) => x.kind === 'donut')) n++;
    }
    g.pickups.clear();
    return n;
  });
  // 100 expected; this range fails by chance about once in 10,000 runs.
  expect(n).toBeGreaterThan(60);
  expect(n).toBeLessThan(145);
});
