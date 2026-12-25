// Step 25 part 3: cocoa spouts '|' and Level 8 "The Cookie Factory".
// The timer, the warning before every eruption, the damage (once per
// eruption, enemies too), jumping over a column, the checker's rules, and
// the look. Stepped by hand on Level 8, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, play, freezeSim, cell } from './helpers.js';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../src/config.js';
import { checkLevel, parseLevel } from '../src/levels/parseLevel.js';

const SP = CONFIG.hazards.spout;
const CYCLE = SP.quiet + SP.warning + SP.burst;
const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
function arena(edits) {
  const lines = ARENA.split('\n');
  const first = lines.findIndex((l) => l.startsWith('#'));
  for (const [r, c, ch] of edits) {
    const row = lines[first + r].split('');
    row[c] = ch;
    lines[first + r] = row.join('');
  }
  return lines.join('\n');
}
const problems = (text) => checkLevel(parseLevel(text, 'spouts.txt', PARSE_OPTIONS), CONFIG.levelLimits, NAV_OPTIONS);
const L8 = CONFIG.worlds.flatMap((w) => w.levels).indexOf('level8.txt');

test('the checker: spouts stay off belts\' neighbors and away from the start; Level 8 is in World 3', () => {
  expect(problems(arena([[5, 5, '|']]))).toEqual([]);
  expect(problems(arena([[5, 5, '|'], [5, 6, '>']])).join('\n')).toMatch(/cocoa spout can't be next to a conveyor belt/);
  const lv = parseLevel(arena([[5, 5, '|']]), 'spouts.txt', PARSE_OPTIONS);
  const { col, row } = lv.start;
  expect(problems(arena([[row, col + 1, '|']])).join('\n')).toMatch(/can't be right next to the start/);
  expect(CONFIG.worlds[2].levels).toEqual(['level7.txt', 'level8.txt']);
  expect(L8).toBe(7);
});

async function setUp(p) {
  await play(p);
  await freezeSim(p);
  await p.evaluate((L8) => {
    const g = window.game;
    g.run.screen = null;
    g.startLevel(L8);
    g.enemies.clear();
    g.run.health = 1000;
    g.run.armor = 0;
  }, L8);
}

test('every eruption comes after a 1 s warning, and neighbors don\'t erupt together', async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate((cycle) => {
    const g = window.game;
    const spouts = g.lvl.built.spouts;
    const log = spouts.map(() => []);
    const steps = Math.round((cycle * 60) * 2);
    for (let i = 0; i < steps; i++) {
      g.update(1 / 60);
      spouts.forEach((sp, k) => log[k].push(g.hazards.spoutState(sp).state));
    }
    // For each spout: the steps of warning right before each burst starts.
    const warnBefore = log.map((states) => {
      const out = [];
      for (let i = 1; i < states.length; i++) {
        if (states[i] === 'burst' && states[i - 1] !== 'burst') {
          let w = 0;
          for (let j = i - 1; j >= 0 && states[j] === 'warning'; j--) w++;
          if (i - w > 0) out.push(w); // (skip one that started warned before the log)
        }
      }
      return out;
    });
    const visible = spouts.map((sp) => ({ ring: sp.ring.isEnabled(), column: sp.column.isEnabled() }));
    // Neighbors (in the same row, 6 cells apart in the packing hall) differ in timing.
    const offsets = spouts.map((sp) => {
      const s = log[spouts.indexOf(sp)];
      return s.indexOf('burst');
    });
    return { count: spouts.length, warnBefore, offsets, visible };
  }, CYCLE);
  expect(r.count).toBe(16);
  for (const w of r.warnBefore.flat()) expect(w).toBeGreaterThanOrEqual(Math.floor(SP.warning * 60) - 1);
  expect(new Set(r.offsets).size).toBeGreaterThan(1);
});

test('a column hurts you 25 once per eruption, and enemies too; jumping over it is safe; beside it is safe', async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate(([cycle, at, beside]) => {
    const g = window.game;
    const sp = g.lvl.built.spouts.find((s) => s.col === at[0] && s.row === at[1]);
    // Wait until this spout is quiet with a full cycle to go.
    while (g.hazards.spoutState(sp).state !== 'quiet') g.update(1 / 60);
    while (g.hazards.spoutState(sp).state === 'quiet') g.update(1 / 60);
    while (g.hazards.spoutState(sp).state !== 'quiet') g.update(1 / 60);
    const stand = (pos) => {
      g.player.reset(pos, 0);
      g.player.state.velocity.fill(0);
    };
    const runOne = (pos) => {
      const h0 = g.run.health;
      // From quiet to the end of the next eruption, standing still.
      while (g.hazards.spoutState(sp).state === 'quiet') {
        stand(pos);
        g.update(1 / 60);
      }
      while (g.hazards.spoutState(sp).state !== 'quiet') {
        stand(pos);
        g.update(1 / 60);
      }
      return h0 - g.run.health;
    };
    const onIt = runOne(sp.pos);
    const nextTo = runOne(beside);
    // Above the column (your jump's top is 2.4 m): no damage.
    const above = runOne([sp.pos[0], sp.pos[1] + 2.1, sp.pos[2]]);
    // An enemy standing on it.
    const e = g.enemies.spawn('staleLoaf', [sp.pos[0], sp.pos[1], sp.pos[2]], { awake: false });
    const hp0 = e.health;
    runOne(beside);
    return { onIt, nextTo, above, enemy: hp0 - e.health };
  }, [CYCLE, [6, 3], [cell(6, 3)[0] + 2.2, 0, cell(6, 3)[2]]]);
  expect(r.onIt).toBe(SP.damage);
  expect(r.nextTo).toBe(0);
  expect(r.above).toBe(0);
  expect(r.enemy).toBe(SP.damage);
});

test('the look: a cup, a warning ring and steam, then the column; shared meshes; Level 8 loads cleanly', async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate(() => {
    const g = window.game;
    const sp = g.lvl.built.spouts[0];
    const seen = { warning: null, burst: null };
    for (let i = 0; i < 600 && (!seen.warning || !seen.burst); i++) {
      g.update(1 / 60);
      const s = g.hazards.spoutState(sp).state;
      if (s === 'warning' && !seen.warning) seen.warning = { ring: sp.ring.isEnabled(), steam: sp.steam.isEnabled(), column: sp.column.isEnabled() };
      if (s === 'burst' && !seen.burst) {
        g.update(1 / 60);
        seen.burst = { ring: sp.ring.isEnabled(), column: sp.column.isEnabled(), height: +sp.column.scaling.y.toFixed(2) };
      }
    }
    const columns = g.scene.meshes.filter((m) => m.name === 'spoutColumn');
    return { seen, sources: columns.filter((m) => !m.sourceMesh).length, instances: columns.filter((m) => m.sourceMesh).length };
  });
  expect(r.seen.warning).toEqual({ ring: true, steam: true, column: false });
  expect(r.seen.burst.ring).toBe(false);
  expect(r.seen.burst.column).toBe(true);
  expect(r.seen.burst.height).toBeGreaterThan(0);
  expect(r.sources).toBe(1);
  expect(r.instances).toBe(16);
});

test('Christmas props never sit next to a spout, vent, belt or snow (Levels 7 and 8)', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  for (const f of ['level7.txt', 'level8.txt']) {
    const index = CONFIG.worlds.flatMap((w) => w.levels).indexOf(f);
    const spots = await p.evaluate((index) => {
      const g = window.game;
      g.run.screen = null;
      g.startLevel(index);
      return g.lvl.built.decorations.map((d) => [d.col, d.row]);
    }, index);
    const lv = parseLevel(fs.readFileSync(new URL(`../src/levels/${f}`, import.meta.url), 'utf8'), f, PARSE_OPTIONS);
    const bad = new Set(lv.things.filter((t) => t.type === 'spout' || t.type === 'vent').map((t) => `${t.col},${t.row}`));
    lv.looks.forEach((row, r) => [...row].forEach((look, c) => (look === 'belt' || look === 'snow') && bad.add(`${c},${r}`)));
    expect(spots.length).toBeGreaterThan(5);
    for (const [col, row] of spots) {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) expect(bad.has(`${col + dc},${row + dr}`), `${f} ${col},${row}`).toBe(false);
    }
  }
});
