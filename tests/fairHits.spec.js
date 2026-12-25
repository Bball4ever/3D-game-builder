// Step 28 (audit B, FIX 2): melee enemies only hit you when you're close to
// their height with nothing (a counter, a floating shelf) between you.
import { test, expect, play, freezeSim, setCustomLevels, openCustom } from './helpers.js';
import { level, room } from './maps/shelfMaps.js';

const sp = (n) => ' '.repeat(n);
// 20x14 room. A counter 6 m tall at cols 8-11, rows 3-6, with stairs up to it on
// row 5 (cols 4-7, the way up and down). A floating shelf 4 m up at cols 13-16, rows 8-10.
const MAP = level({
  name: 'Fair Hits',
  map: room({ '4,5': 'B', '5,5': 'B', '6,5': 'B', '7,5': 'B' }),
  heights: Array.from({ length: 14 }, (_, r) => (r >= 3 && r <= 6 ? '........3333........' : '....................')),
  layers: [{ grid: ['', '', '', '', '', '', '', '', sp(13) + '....', sp(13) + '....', sp(13) + '....'], heights: ['', '', '', '', '', '', '', '', sp(13) + '2222', sp(13) + '2222', sp(13) + '2222'] }],
});
const at = (c, r, y = 0) => [(c + 0.5) * 2, y, -(r + 0.5) * 2];

async function setup(p) {
  await setCustomLevels(p, [{ id: 'fair', text: MAP }]);
  await openCustom(p, 'Fair Hits');
  await freezeSim(p);
}
/**
 * Put the player at `player` and a woken Moldy Dough at `dough`, then step
 * `seconds`. Returns the damage taken while the dough was still above `aboveY`
 * (or in all, with no aboveY), and where the dough ended up.
 */
const fight = (p, { player, dough, seconds, aboveY = null, yaw = 0 }) =>
  p.evaluate(
    ({ player, dough, seconds, aboveY, yaw }) => {
      const g = window.game;
      g.run.screen = null;
      g.enemies.clear();
      g.player.reset(player, yaw);
      g.run.health = 1e6;
      const e = g.enemies.spawn('moldyDough', dough, {});
      e.awake = true;
      let hurt = 0;
      let hurtAbove = 0;
      let minY = e.pos[1];
      for (let i = 0; i < seconds * 60; i++) {
        g.player.reset(player, yaw); // (stand still: a real player might, at a counter's foot)
        const before = g.run.health;
        g.update(1 / 60);
        const lost = before - g.run.health;
        hurt += lost;
        if (aboveY !== null && e.pos[1] > aboveY) hurtAbove += lost;
        minY = Math.min(minY, e.pos[1]);
        if (e.dead) break;
      }
      return { hurt, hurtAbove, minY, end: [...e.pos] };
    },
    { player, dough, seconds, aboveY, yaw },
  );

test('a dough on a counter edge can\'t bite you on the floor below, and comes down to you instead', async ({ game: p }) => {
  await setup(p);
  // You stand against the counter's west face (x up to about 15.6); the dough starts on top, by that edge.
  const r = await fight(p, { player: [14.5, 0, at(0, 4)[2]], dough: at(8, 4, 6.6), seconds: 12, aboveY: 5 });
  console.log('counter', JSON.stringify(r));
  expect(r.hurtAbove).toBe(0);
  // It still comes for you: down off the counter (by its path), then a real bite on the floor.
  expect(r.minY).toBeLessThan(1);
  expect(r.hurt).toBeGreaterThan(0);
});

test('a dough can\'t bite you through a floating shelf', async ({ game: p }) => {
  await setup(p);
  const r = await fight(p, { player: at(14, 9), dough: at(14, 9, 4.4 + 0.6), seconds: 3, aboveY: 3 });
  console.log('shelf', JSON.stringify(r));
  expect(r.hurtAbove).toBe(0);
});

test('a dough still bites you when you\'re on the same level', async ({ game: p }) => {
  await setup(p);
  const r = await fight(p, { player: at(3, 9), dough: at(5, 9, 0.6), seconds: 3 });
  console.log('same', JSON.stringify(r));
  expect(r.hurt).toBeGreaterThan(0);
});
