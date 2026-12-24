// The level checker and ladders (Step 20-1), run in Node on small test maps:
// ladders only climb up to their top, the top always drops you back down (so a
// ledge you can only reach by a ladder isn't a trap), and jumping or dashing
// off a ladder partway up can reach a cell across a gap, up to the ladder's top
// + NAV_OPTIONS.ladderReach.
import { test, expect } from '@playwright/test';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../src/config.js';
import { checkLevel, parseLevel } from '../src/levels/parseLevel.js';
import { createNav } from '../src/levels/navigation.js';

/**
 * A 20 x 6 room. Row 3: a pillar at col 7 (height `pillar`, in height units:
 * 3 cells from the ladder, 4 from the counter, too far to jump from there),
 * floor at cols 8 and 9, a ladder at col 10 leaning east on a counter (cols 11-12,
 * height 3 = 6 m). The recipe sits on the counter, so the only way to it is the ladder.
 */
const map = (pillar) => {
  const heights = ['....................', '....................', '....................', `.......${pillar}...33.......`, '....................', '....................'];
  return [
    'name: Ladder Test',
    'par: 60, bonus 5',
    '',
    '####################',
    '#..................#',
    '#..................#',
    '#.........LR.......#',
    '#P.................#',
    '#E##################',
    '',
    'heights:',
    ...heights,
    '',
  ].join('\n');
};
const level = (pillar, opts = NAV_OPTIONS) => {
  const lv = parseLevel(map(pillar), 'ladderTest.txt', PARSE_OPTIONS);
  return { lv, nav: createNav(lv, opts) };
};

test('the reach number matches its formula', () => {
  const want = 0.15 + CONFIG.level.ladderJumpUp ** 2 / (2 * CONFIG.move.gravity) + CONFIG.move.dash.lift - 0.4;
  expect(NAV_OPTIONS.ladderReach).toBeCloseTo(want, 6);
  expect(NAV_OPTIONS.ladderReach).toBeCloseTo(1.43, 2); // 0.15 + 0.18 + 1.5 - 0.4
});

test('ladders: up to the top, and the top drops you back down, so a ladder-only ledge is no trap', () => {
  const { lv, nav } = level('.');
  const has = (moves, c, r) => moves.some(([x, y]) => x === c && y === r);
  expect(nav.ladderTop(10, 3)).toEqual([11, 3]);
  expect(has(nav.playerMoves(10, 3), 11, 3)).toBe(true); // climb up
  expect(has(nav.playerMoves(11, 3), 10, 3)).toBe(true); // drop back down
  // Enemies that climb get up too, and only up (the top is a drop back down for them as well).
  expect(has(nav.enemyMoves(10, 3, 'enemy', { ladders: true }), 11, 3)).toBe(true);
  expect(has(nav.enemyMoves(10, 3, 'enemy', {}), 11, 3)).toBe(false);
  // The whole map checks out: the recipe on the counter is reachable, and no traps.
  expect(checkLevel(lv, CONFIG.levelLimits, NAV_OPTIONS)).toEqual([]);
});

test('jumping off a ladder reaches across a gap up to its top height, not 2 m higher', () => {
  const reach = (pillar, opts) => {
    const { lv, nav } = level(pillar, opts);
    return nav.reachable(lv.start.col, lv.start.row, 'player').has(3 * lv.width + 7); // (layer 0: the spot row is the map row)
  };
  expect(reach('3')).toBe(true); // 6 m: the ladder's top height, across a 2-cell gap behind it
  expect(reach('4')).toBe(false); // 8 m: too high
  // Without the jump-off move, the 6 m pillar can't be reached at all (so the move is what counts).
  expect(reach('3', { ...NAV_OPTIONS, ladderReach: null })).toBe(false);
});
