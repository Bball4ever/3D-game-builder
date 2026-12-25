// Checks every level map in src/levels: run with `npm run check-levels`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../src/config.js';
import { ENEMY_TYPES, FLYING_TYPES, bossPlatform, checkLevel, parseLevel } from '../src/levels/parseLevel.js';
import { createNav } from '../src/levels/navigation.js';

const dir = new URL('../src/levels/', import.meta.url).pathname;
// The main levels, then Zane's Levels in custom/.
const files = [
  ...readdirSync(dir).filter((f) => f.endsWith('.txt')).sort(),
  ...(existsSync(join(dir, 'custom')) ? readdirSync(join(dir, 'custom')).filter((f) => f.endsWith('.txt')).sort().map((f) => `custom/${f}`) : []),
];
let failed = false;

for (const file of files) {
  try {
    // The Sandbox's test kitchen (sandbox.txt) may have a 'boss spot:' line; no other map can.
    const level = parseLevel(readFileSync(join(dir, file), 'utf8'), file, { ...PARSE_OPTIONS, allowBossSpot: file === 'sandbox.txt' });
    const problems = checkLevel(level, CONFIG.levelLimits, NAV_OPTIONS);
    const layers = level.layers ?? [];
    const allCells = [...level.cells.flat(), ...layers.flatMap((l) => l.cells.flat())];
    const count = (type) => level.things.filter((t) => t.type === type).length + allCells.filter((c) => c === type).length;
    const swarmSize = CONFIG.sprinkle.groupSize;
    const n = (type, one, many = `${one}s`) => `${count(type)} ${count(type) === 1 ? one : many}`;
    // Each Sprinkle Swarm is groupSize enemies, and each Fortune Cookie its shards.
    const enemies = level.things.filter((t) => ENEMY_TYPES.includes(t.type)).length + count('sprinkleSwarm') * (swarmSize - 1) + count('fortuneCookie') * (CONFIG.fortuneCookie.shards - 1);
    if (problems.length) {
      failed = true;
      console.log(`✗ ${file} (${level.name})`);
      for (const p of problems) console.log(`    ${p}`);
    } else {
      console.log(
        `✓ ${file} (${level.name}): ${level.width}×${level.height} cells, ` +
          `${count('moldyDough')} Moldy Dough, ${n('crumbSpitter', 'Crumb Spitter')}, ${n('yeastBomb', 'Yeast Bomb')}, ` +
          `${n('staleLoaf', 'Stale Loaf', 'Stale Loaves')}, ${n('sprinkleSwarm', 'Sprinkle Swarm')} (${count('sprinkleSwarm') * swarmSize} sprinkles), ` +
          `${n('creamPuff', 'Cream Puff')}, ${n('pretzelRoller', 'Pretzel Roller')}, ${n('waffleGuard', 'Waffle Guard')}, ${n('sourdoughStarter', 'Sourdough Starter')}, ${n('popcornKernel', 'Popcorn Kernel')}, ${n('cinnamonSwirl', 'Cinnamon Swirl')}, ${n('iceCreamScoop', 'Ice Cream Scoop')}, ${n('jellyBouncer', 'Jelly Bouncer')}, ${n('fortuneCookie', 'Fortune Cookie')}, ${n('windupMouse', 'Wind-up Mouse', 'Wind-up Mice')}, ${n('toySnowman', 'Toy Snowman', 'Toy Snowmen')} (${enemies} enemies), ` +
          `${count('checkpoint')} checkpoints, ${count('donut')} donuts, ${count('ammo')} ammo, ${count('bomb')} Cherry Bombs, ${n('door', 'door')} ` +
          `(${level.doors.filter((d) => d.lock).length} locked), ${n('key', 'key')}, ` +
          `${level.secrets.length} secret${level.secrets.length === 1 ? '' : 's'}${level.secrets.some((s) => s.switch) ? ` (${level.secrets.filter((s) => s.switch).map((s) => s.n).join(', ')} with a switch)` : ''}`,
      );
      // Info: raised spots and climbing.
      const tallest = Math.max(...level.heights.flat());
      const nav = createNav(level, NAV_OPTIONS);
      const you = nav.reachable(level.start.col, level.start.row, 'player');
      const theirs = new Set();
      // Flying enemies don't walk, so they don't count here. The rest climb
      // ladders and ride toaster pads if their type's `climbs` says so.
      for (const t of level.things.filter((x) => ENEMY_TYPES.includes(x.type) && !FLYING_TYPES.includes(x.type))) {
        for (const k of nav.reachable(t.col, t.row, 'enemy', CONFIG[t.type]?.climbs ?? {})) theirs.add(k);
      }
      const safe = [...you].filter((k) => !theirs.has(k)).length;
      const climbers = ['ladder', 'toaster'].map((c) => `${allCells.filter((x) => x === c).length} ${c}`);
      const runs = level.runs.map((r) => `${r.kind} ${r.cells.length} cells ${r.h1 - r.h0} m up (${Math.round(r.angle)}°)`);
      const looks = {};
      level.looks.forEach((r, row) => r.forEach((l, col) => {
        if (level.heights[row][col] > 0 && !['ramp', 'stairs'].includes(level.cells[row][col]) && !['cold', 'grease', 'ice'].includes(l)) looks[l ?? 'counter'] = (looks[l ?? 'counter'] ?? 0) + 1;
      }));
      console.log(
        `    tallest floor ${tallest} m, ${climbers.join(', ')}; ` +
          `enemies can't get to ${safe} of the ${you.size} cells you can reach; no traps`,
      );
      console.log(`    ramps and stairs: ${runs.join('; ') || 'none'}`);
      // A note only (never a failure, so it can't stop a deploy).
      if (enemies > CONFIG.builder.enemyWarning) console.log(`    note: ${enemies} enemies might run slow on a Chromebook (over ${CONFIG.builder.enemyWarning})`);
      // Hazards: burners on stove tops, ovens on stove sides over lower floor.
      const lookCount = (name) => level.looks.flat().filter((l) => l === name).length;
      let burners = 0;
      let ovens = 0;
      level.cells.forEach((r, row) => r.forEach((cell, col) => {
        if (level.looks[row][col] !== 'stove' || level.heights[row][col] === 0 || cell === 'wall') return;
        burners++;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = level.cells[row + dr]?.[col + dc];
          if (n && n !== 'wall' && n !== 'void' && level.heights[row + dr][col + dc] < level.heights[row][col] - 1) ovens++;
        }
      }));
      console.log(
        `    hazards: ${burners} burners, ${ovens} ovens, ${lookCount('cold')} fridge floor cells, ${lookCount('grease')} grease, ` +
          `${count('mixer')} mixers, ${count('cooker')} pressure cookers, ${lookCount('ice')} ice, ${n('vent', 'frost vent')}, ${n('icicle', 'icicle')}, ${lookCount('snow')} snow, ${n('spout', 'cocoa spout')}, ${(level.belts ?? []).length} belt cells; ` +
          `${level.theme} theme; par ${level.par.seconds} s for ${level.par.bonus} coins`,
      );
      const boss = level.things.find((t) => t.type === 'boss');
      if (boss) {
        const pf = bossPlatform(level, boss.col, boss.row);
        console.log(
          `    boss: ${(boss.boss === 'fruitcake' ? CONFIG.fruitcake : CONFIG.boss).name} at column ${boss.col + 1}, row ${boss.row + 1}; its platform is ` +
            `${pf.maxCol - pf.minCol + 1}×${pf.maxRow - pf.minRow + 1} cells (${pf.cells.size}) at ${pf.height} m, with the recipe on it`,
        );
      }
      console.log(`    raised cells: ${Object.entries(looks).map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}`);
      if (layers.length) {
        const shelfCells = layers.map((l) => l.cells.flat().filter((c) => c !== 'void').length);
        const flatCell = (c) => !['void', 'ramp', 'stairs'].includes(c);
        const shelfHeights = [...new Set(layers.flatMap((l) => l.cells.flatMap((r, row) => r.map((c, col) => (flatCell(c) ? l.heights[row][col] : null)))).filter((h) => h !== null))].sort((a, b) => a - b);
        const onShelves = level.things.filter((t) => t.layer).map((t) => t.type);
        // Pieces built into the shelves (walls, doors, ramps, hazards...) and their looks.
        const tally = (list) => Object.entries(list.reduce((o, x) => ({ ...o, [x]: (o[x] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${k}`);
        const pieces = tally(layers.flatMap((l) => l.cells.flat()).filter((c) => !['void', 'floor'].includes(c)));
        const looks = tally(layers.flatMap((l) => (l.looks ?? []).flat()).filter(Boolean));
        console.log(
          `    floating shelves: ${layers.length} layer${layers.length > 1 ? 's' : ''}, ${shelfCells.join(' + ')} cells at ${shelfHeights.join(', ')} m; ` +
            `on them: ${onShelves.length ? onShelves.join(', ') : 'nothing'}` +
            (pieces.length ? `; built in: ${pieces.join(', ')}` : '') +
            (looks.length ? `; looks: ${looks.join(', ')}` : ''),
        );
      }
    }
  } catch (err) {
    failed = true;
    console.log(`✗ ${file}\n    ${err.message}`);
  }
}
process.exit(failed ? 1 : 0);
