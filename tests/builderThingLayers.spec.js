// Layers with no board (a follow-up to Step 16d): 'layer: things' blocks hold
// more things in the same cells, sitting on whatever is under them (icicles
// hang, Cream Puffs fly). The parser, the checker's rules, the Level Builder
// (Add layer, labels, palette, Delete, hover, Move up / down, undo, problems,
// the 3D view) and one in the game.
import { test, expect, openCustom, setCustomLevels } from './helpers.js';
import { checkLevel, parseLevel } from '../src/levels/parseLevel.js';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../src/config.js';

// A room with an icicle 'I' at row 3, column 3, a mixer 'X' at row 4, column 3,
// a 6 m counter (height 3) at row 5, column 5, and a 4 m shelf over row 1, columns 6-8.
// (Rows and columns from 0.)
const ROOM = `name: Thing Layers
par: 60, bonus 0

##########
#......s.#
#........#
#..I.....#
#..X.....#
#......P.#
#..R.....#
#####E####

heights:
.
.
.
.
.
.....3
.
.

layer: shelf

      ...
heights:

      222
`;
const withLayer = (grid, room = ROOM) => `${room}\nlayer: things\n${grid}\n`;
// Ammo under the icicle, a donut on the counter, a Cherry Bomb on the shelf.
const GOOD = withLayer('\n      *\n\n   a\n\n     d');
// (The shelf has no way up in this room, so leave out "can't be reached" and check only the layer rules.)

const parse = (text) => parseLevel(text, 'x', PARSE_OPTIONS);
const problems = (text) => checkLevel(parse(text), CONFIG.levelLimits, NAV_OPTIONS);
const layerProblems = (text) => problems(text).filter((t) => /(\(layer \d\)|shelves and layers)/.test(t) && !t.includes("can't be reached"));
const thing = (level, type) => level.things.find((t) => t.type === type && t.fromLayer);

test('the parser: old blocks are shelves, things sit on what is under them', () => {
  // Plain 'layer:' and 'layer: shelf' read the same.
  const old = parse(ROOM.replace('layer: shelf', 'layer:'));
  const now = parse(ROOM);
  expect(old.blocks).toEqual([{ kind: 'shelf', shelf: 1 }]);
  expect(JSON.stringify({ ...old, where: 0, whereThing: 0 })).toBe(JSON.stringify({ ...now, where: 0, whereThing: 0 }));

  const level = parse(GOOD);
  expect(level.blocks).toEqual([{ kind: 'shelf', shelf: 1 }, { kind: 'things' }]);
  expect(level.layers.length).toBe(1); // (a layer with no board adds no cells)
  // The ammo shares the icicle's cell on the floor; the donut is on the counter; the bomb on the shelf.
  expect(thing(level, 'ammo')).toMatchObject({ col: 3, row: 3, vrow: 3, fromLayer: 2 });
  expect(thing(level, 'ammo').layer).toBeUndefined();
  expect(level.things.filter((t) => t.col === 3 && t.row === 3).map((t) => t.type).sort()).toEqual(['ammo', 'icicle']);
  expect(thing(level, 'donut')).toMatchObject({ col: 5, row: 5, vrow: 5 });
  expect(level.heights[5][5]).toBe(6);
  expect(thing(level, 'bomb')).toMatchObject({ col: 6, row: 1, layer: 1, vrow: level.height + 1 });
  expect(layerProblems(GOOD)).toEqual([]);

  // A layer below the shelf (in the file order) puts its things on the floor under it.
  const below = parse(ROOM.replace('\nlayer: shelf', '\nlayer: things\n\n      *\n\nlayer: shelf'));
  expect(below.blocks).toEqual([{ kind: 'things' }, { kind: 'shelf', shelf: 1 }]);
  expect(thing(below, 'bomb')).toMatchObject({ col: 6, row: 1, vrow: 1 });

  // What a layer can't hold.
  expect(() => parse(withLayer('\n#'))).toThrow(/only holds things .*not '#'/);
  expect(() => parse(withLayer('\nE'))).toThrow(/the exit 'E' sits in a wall line, and a layer has no walls/);
  expect(() => parse(withLayer('\nG'))).toThrow(/a boss .* can't go on a layer/);
  expect(() => parse(`${withLayer('\n a')}heights:\n\n 2\n`)).toThrow(/no heights or looks grid/);
  expect(() => parse(ROOM.replace('layer: shelf', 'layer: board'))).toThrow(/write 'layer: shelf' .* or 'layer: things'/);
});

test('the checker: floating, sharing a spot, and the shared limit', () => {
  // Inside a wall (row 0), outside... and sitting on a mixer.
  // (The layer's grid starts on line 31: row 0.)
  expect(layerProblems(withLayer('a'))).toEqual(['x, line 31, column 1 (layer 2): an ammo would be inside a wall under it. Move it over floor.']);
  expect(layerProblems(withLayer('\n\n\n\n   d'))).toEqual(["x, line 35, column 4 (layer 2): a donut can't sit on a mixer: it would be inside it."]);
  // Icicles and Cream Puffs hang or fly: over a mixer is fine, in a wall isn't.
  expect(layerProblems(withLayer('\n\n\n\n   u'))).toEqual([]);
  expect(layerProblems(withLayer('\n\n\n\n   I'))).toEqual([]);
  expect(layerProblems(withLayer('u'))).toEqual(['x, line 31, column 1 (layer 2): a cream puff would be inside a wall under it. Move it over floor.']);
  // Two things in one spot, with the reason.
  // (Over the shelf the ammo would sit on the shelf; on a layer below the shelf it shares the Crumb Spitter's spot.)
  expect(layerProblems(withLayer('\n       a'))).toEqual([]);
  expect(layerProblems(ROOM.replace('\nlayer: shelf', '\nlayer: things\n\n       a\n\nlayer: shelf'))).toEqual(["x, line 25, column 8 (layer 1): an ammo and a crumb spitter can't share this spot: they'd sit in the same spot. Move one to another cell."]);
  expect(layerProblems(withLayer('\n\n\n   I'))).toEqual(["x, line 34, column 4 (layer 2): an icicle and an icicle can't share this spot: only one icicle can hang there. Move one to another cell."]);
  expect(layerProblems(`${withLayer('\n\n   u')}\nlayer: things\n\n\n   u\n`)).toEqual([expect.stringMatching(/a cream puff and a cream puff can't share this spot: they'd start in the same spot/)]);
  // An icicle on a layer under a shelf is flagged like one on the floor.
  expect(problems(ROOM.replace('\nlayer: shelf', '\nlayer: things\n\n      I\n\nlayer: shelf'))).toContainEqual(expect.stringContaining("an icicle hangs from the ceiling, so it can't be under a floating shelf"));
  // Shelves and layers share the limit of 3.
  expect(CONFIG.levelLimits.maxLayers).toBe(3);
  const n = (k) => `${ROOM}${'\nlayer: things\n'.repeat(k)}`;
  expect(layerProblems(n(2))).toEqual([]);
  expect(layerProblems(n(3))).toEqual(["x: 4 shelves and layers ('layer:' blocks); the limit is 3 per level."]);
});

const state = (p) => p.evaluate(() => {
  const s = window.game.builder.state;
  return { layer: s.layer, kinds: s.model.layers.map((l) => l.kind), layers: s.model.layers.map((l) => l.map.map((r) => r.join(''))), secrets: s.model.secrets, tab: s.tab };
});
const savedText = (p, id) => p.evaluate((id) => JSON.parse(localStorage.getItem('doughm.customLevels.v1')).find((l) => l.id === id).text, id);
async function at(p, row, col) {
  return p.evaluate(([row, col]) => {
    const { view } = window.game.builder.state;
    const rect = document.getElementById('bCanvas').getBoundingClientRect();
    return { x: rect.left + view.ox + (col + 0.5) * view.zoom, y: rect.top + view.oy + (row + 0.5) * view.zoom };
  }, [row, col]);
}
async function clickCell(p, row, col, button = 'left') {
  const { x, y } = await at(p, row, col);
  await p.mouse.click(x, y, { button });
  await p.waitForTimeout(50);
}
async function edit(p, levels, name) {
  await setCustomLevels(p, levels);
  await p.click('#settingsBtn');
  await p.click('#builderBtn');
  await p.click(`#bMyList .b-row:has-text("${name}") button:has-text("Edit")`);
  await expect(p.locator('#builderEditor')).toBeVisible();
  await p.waitForTimeout(300);
}
const layerBtn = (p, k) => p.locator(`#bLayers [data-layer="${k}"]`);
const pick = (p, sym) => p.click(`#bPaletteList .b-item[data-sym="${sym}"]`);

test('the builder: add a layer, paint and delete things, hover, save', async ({ game: p }) => {
  await edit(p, [{ id: 'R', text: ROOM }], 'Thing Layers');
  await expect(p.locator('#bAddShelfBtn')).toBeVisible();
  await p.click('#bAddLayerBtn');
  await expect(p.locator('#bLayers [data-layer]')).toHaveText(['Floor', 'Shelf 1', 'Layer 2']);
  expect(await layerBtn(p, 2).getAttribute('data-kind')).toBe('things');
  let s = await state(p);
  expect([s.layer, s.kinds]).toEqual([2, ['shelf', 'things']]);

  // Only things in the palette: no walls, floor, ladders, bosses or the exit; no heights or looks tabs.
  for (const sym of ['#', '.', 'L', 'X', 'G', 'E']) await expect(p.locator(`#bPaletteList .b-item[data-sym="${sym}"]`)).toHaveCount(0);
  for (const sym of ['a', 'd', 'I', 'u', 'm', 'j', 'C']) await expect(p.locator(`#bPaletteList .b-item[data-sym="${sym}"]`)).toHaveCount(1);
  await expect(p.locator('[data-btab="heights"]')).toBeDisabled();
  await expect(p.locator('[data-btab="looks"]')).toBeDisabled();

  // Ammo under the icicle and a donut on the counter; Delete and right click take things off.
  await pick(p, 'a');
  await clickCell(p, 3, 3);
  await clickCell(p, 2, 2);
  await pick(p, 'd');
  await clickCell(p, 5, 5);
  await clickCell(p, 6, 6);
  await clickCell(p, 6, 6, 'right');
  await p.click('#bDeleteTool');
  await clickCell(p, 2, 2);
  s = await state(p);
  expect(s.layers[1][3]).toBe('   a      ');
  expect(s.layers[1][5]).toBe('     d    ');
  expect(s.layers[1].join('').replace(/ /g, '')).toBe('ad');

  // The hover list names both kinds.
  const { x, y } = await at(p, 3, 3);
  await p.mouse.move(x, y);
  await expect(p.locator('#bHover')).toHaveText('Row 4, column 4 · Floor: Icicle · Layer 2: Ammo');
  await p.screenshot({ path: 'test-results/builder-thing-layer.png' });
  await layerBtn(p, 0).click();
  await p.mouse.move(x + 1, y);
  await expect(p.locator('#bHover')).toHaveText('Row 4, column 4 · Floor: Icicle · Layer 2: Ammo');
  await p.screenshot({ path: 'test-results/builder-thing-layer-floor-view.png' });

  // Saved as 'layer: shelf' and 'layer: things', and it reads back the same.
  await p.waitForTimeout(400);
  const text = await savedText(p, 'R');
  expect(text).toContain('\nlayer: shelf\n');
  expect(text).toMatch(/\nlayer: things\n\n\n\n {3}a\n\n {5}d\n?$/);
  const level = parse(text);
  expect(level.things.filter((t) => t.fromLayer).map((t) => [t.type, t.col, t.row])).toEqual([['ammo', 3, 3], ['donut', 5, 5]]);
  await p.evaluate(() => window.game.builder.openEditor('R'));
  await p.waitForTimeout(300);
  expect((await state(p)).kinds).toEqual(['shelf', 'things']);

  // The limit: after a third block, no more add buttons.
  await p.click('#bAddShelfBtn');
  await expect(p.locator('#bLayers [data-layer]')).toHaveText(['Floor', 'Shelf 1', 'Layer 2', 'Shelf 3']);
  await expect(p.locator('#bAddShelfBtn')).toBeHidden();
  await expect(p.locator('#bAddLayerBtn')).toBeHidden();
  await expect(p.locator('.b-layer-full')).toHaveText('Up to 3 shelves and layers.');
});

test('the builder: move up and down, undo, switches follow, problems, the 3D view, the exit refused', async ({ game: p }) => {
  // Layer 2 has a Cherry Bomb over the shelf; a switch for a secret on the floor is on Shelf 1.
  const room = ROOM.replace('##########\n#......s.#\n#........#', '##########\n#......s.#\n#...#1#..#').replace('par: 60, bonus 0', 'par: 60, bonus 0\nsecret 1: switch 9,2,1');
  const text = withLayer('\n      *', room.replace('      ...\nheights:', '      ...\n        .\nheights:').replace('      222\n', '      222\n        2\n'));
  await edit(p, [{ id: 'M', text }], 'Thing Layers');
  const bombHeight = () => p.evaluate(() => window.game.builder.preview.markerSpots.find((m) => m.kind === 'bomb')?.at[1]);
  // On Layer 2 the bomb sits on the shelf, 4 m up.
  await layerBtn(p, 2).click();
  await expect.poll(bombHeight).toBeGreaterThan(4);
  await expect(p.locator('#bMoveUpBtn')).toBeDisabled();
  await expect(p.locator('#bMoveDownBtn')).toBeEnabled();

  // Move Layer 2 down: it's Layer 1 now, under Shelf 2, and the bomb is on the floor.
  await p.click('#bMoveDownBtn');
  await expect(p.locator('#bLayers [data-layer]')).toHaveText(['Floor', 'Layer 1', 'Shelf 2']);
  let s = await state(p);
  expect([s.layer, s.kinds, s.secrets['1'].switch]).toEqual([1, ['things', 'shelf'], { col: 8, row: 1, layer: 2 }]);
  await expect(p.locator('#bMoveDownBtn')).toBeDisabled();
  await expect(p.locator('#bMoveUpBtn')).toBeEnabled();
  await layerBtn(p, 0).click();
  await expect.poll(bombHeight).toBeLessThan(2); // (on the floor: the marker is about 3 m tall)
  await p.waitForTimeout(400);
  const moved = await savedText(p, 'M');
  expect(moved).toContain('secret 1: switch 9,2,2');
  expect(moved.indexOf('layer: things')).toBeLessThan(moved.indexOf('layer: shelf'));
  const level = parse(moved);
  expect(level.secrets[0].switch).toMatchObject({ col: 8, row: 1, layer: 1 }); // (still on the shelf)
  expect(thing(level, 'bomb').vrow).toBe(1);
  // The switch is still on the shelf, now Shelf 2. (This room has no way up to it, so the checker says so, on Shelf 2.)
  await expect(p.locator('#bProblems .b-problem', { hasText: 'switch' })).toHaveText([/^Shelf 2, row 2, column 9: Secret 1's switch/]);

  // Undo puts the order back.
  await p.click('#bUndoBtn');
  s = await state(p);
  expect([s.kinds, s.secrets['1'].switch.layer]).toEqual([['shelf', 'things'], 1]);
  await expect(p.locator('#bLayers [data-layer]')).toHaveText(['Floor', 'Shelf 1', 'Layer 2']);

  // The exit can't go on a layer.
  await layerBtn(p, 2).click();
  await p.evaluate(() => { window.game.builder.state.picked.pieces = 'E'; });
  await clickCell(p, 2, 2);
  expect((await state(p)).layers[1][2].trim()).toBe('');
  await expect(p.locator('#bMessage')).toContainText('The exit sits in a wall line');

  // A problem on a layer names it and takes you there.
  await layerBtn(p, 2).click();
  await pick(p, 'd');
  await clickCell(p, 4, 3); // over the mixer
  await layerBtn(p, 0).click();
  const problem = p.locator('#bProblems .b-problem', { hasText: "can't sit on a mixer" });
  await expect(problem).toHaveText(["Layer 2, row 5, column 4: A donut can't sit on a mixer: it would be inside it."]);
  await problem.click();
  expect((await state(p)).layer).toBe(2);
  await p.screenshot({ path: 'test-results/builder-thing-layer-problem.png' });
});

test('in the game: a Cherry Bomb on a layer under an icicle is picked up, and the icicle still drops', async ({ game: p }) => {
  const text = withLayer('\n\n\n   *').replace('Thing Layers', 'Bomb Under Icicle');
  expect(layerProblems(text)).toEqual([]);
  await setCustomLevels(p, [{ id: 'K', text }]);
  await openCustom(p, 'Bomb Under Icicle');
  const r = await p.evaluate(() => {
    const g = window.game;
    g.engine.stopRenderLoop();
    g.enemies.clear();
    g.run.health = 1e6;
    const bombs = () => g.pickups.live.filter((x) => x.kind === 'bomb');
    const before = { icicles: g.lvl.built.icicles.length, bombOnFloor: bombs().map((x) => +x.pos[1].toFixed(1)) };
    g.player.reset([3.5 * 2, 0, -3.5 * 2], 0);
    for (let i = 0; i < 240; i++) g.update(1 / 60);
    return { before, left: bombs().length, hurt: 1e6 - g.run.health > 0 };
  });
  expect(r.before.icicles).toBe(1);
  expect(r.before.bombOnFloor).toHaveLength(1);
  expect(r.before.bombOnFloor[0]).toBeLessThan(0.6); // on the floor (it bobs a little)
  expect(r.left).toBe(0); // picked up
  expect(r.hurt).toBe(true);
});
