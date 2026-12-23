// Level Builder shelves (Step 16d part 3): the layer bar, editing a floating
// shelf over a faded floor, Delete and right click on a shelf, the hover
// stack, add / undo / remove, the 3-shelf limit, switches on shelves,
// problems on shelves, and the 3D view.
import { readFileSync } from 'node:fs';
import { test, expect, setCustomLevels } from './helpers.js';
import { checkLevel, parseLevel } from '../src/levels/parseLevel.js';
import { CONFIG, NAV_OPTIONS, PARSE_OPTIONS } from '../src/config.js';

// A small room with a 4×2 shelf (height 2: 4 m) over the floor at rows 1-2, columns 1-4
// (counted from 0; a 'layer:' block's first line is row 0).
const ROOM = `name: Shelf Edit
par: 60, bonus 0

##########
#........#
#........#
#...P....#
#........#
#........#
#..R.....#
#####E####

layer:

 ....
 ....
heights:

 2222
 2222
`;

// The same room with a second shelf over the first (height 4: 8 m) and a donut on Shelf 1.
const TWO = ROOM.replace(' ....\n ....\nheights:', ' .d..\n ....\nheights:').replace('Shelf Edit', 'Two Shelves') + `
layer:

 ....
heights:

 4444
`;

// A shelf too low to walk under (height 1: 2 m over the floor).
const LOW = ROOM.replace(' 2222\n 2222\n', ' 1222\n 2222\n').replace('Shelf Edit', 'Low Shelf');

const state = (p) => p.evaluate(() => {
  const s = window.game.builder.state;
  return { layer: s.layer, layers: s.model.layers.map((l) => ({ map: l.map.map((r) => r.join('')), heights: l.heights.map((r) => r.join('')) })), secrets: s.model.secrets };
});
const savedText = (p, id) => p.evaluate((id) => JSON.parse(localStorage.getItem('doughm.customLevels.v1')).find((l) => l.id === id).text, id);

/** Screen point of a grid cell's middle (or its corner, with dx/dy from 0 to 1). */
async function at(p, row, col, dx = 0.5, dy = 0.5) {
  return p.evaluate(([row, col, dx, dy]) => {
    const { view } = window.game.builder.state;
    const rect = document.getElementById('bCanvas').getBoundingClientRect();
    return { x: rect.left + view.ox + (col + dx) * view.zoom, y: rect.top + view.oy + (row + dy) * view.zoom };
  }, [row, col, dx, dy]);
}
/** The grid canvas color at a cell (its middle, or a spot in it). */
async function pixel(p, row, col, dx = 0.5, dy = 0.5) {
  return p.evaluate(([row, col, dx, dy]) => {
    const { view } = window.game.builder.state;
    const c = document.getElementById('bCanvas');
    const dpr = window.devicePixelRatio || 1;
    const d = c.getContext('2d').getImageData(Math.round((view.ox + (col + dx) * view.zoom) * dpr), Math.round((view.oy + (row + dy) * view.zoom) * dpr), 1, 1).data;
    return [d[0], d[1], d[2]];
  }, [row, col, dx, dy]);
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
const bright = ([r, g, b]) => r + g + b;

test('editing a shelf: faded floor, corner marks, hover stack, painting, Delete and right click', async ({ game: p }) => {
  await edit(p, [{ id: 'R', text: ROOM }], 'Shelf Edit');
  await expect(p.locator('#bLayers [data-layer]')).toHaveText(['Floor', 'Shelf 1']);
  await expect(layerBtn(p, 0)).toHaveClass(/active/);

  // On the floor: a corner stripe where the shelf is above, none elsewhere.
  expect(await pixel(p, 2, 2, 0.08, 0.08)).toEqual([127, 214, 255]);
  expect(await pixel(p, 5, 6, 0.08, 0.08)).not.toEqual([127, 214, 255]);
  const floorPlain = await pixel(p, 5, 6);
  const { x, y } = await at(p, 2, 3);
  await p.mouse.move(x, y);
  await expect(p.locator('#bHover')).toHaveText('Row 3, column 4 · Floor: Floor · Shelf 1: Floor, height 2 (4 m)');
  await p.screenshot({ path: 'test-results/builder-shelf-floor-view.png' });

  // On Shelf 1: the floor fades, the shelf cells don't.
  await layerBtn(p, 1).click();
  expect((await state(p)).layer).toBe(1);
  await expect(p.locator('#bRemoveShelfBtn')).toBeVisible();
  const floorFaded = await pixel(p, 5, 6);
  expect(bright(floorFaded)).toBeLessThan(bright(floorPlain) * 0.6);
  expect(bright(await pixel(p, 2, 3))).toBeGreaterThan(bright(floorFaded) * 1.5);
  // Only pieces that can go on a shelf: no boss, no Outside.
  await expect(p.locator('#bPaletteList .b-item[data-sym="G"]')).toHaveCount(0);
  await expect(p.locator('#bPaletteList .b-item[data-sym=" "]')).toHaveCount(0);
  await expect(p.locator('#bPaletteList .b-item[data-sym="d"]')).toHaveCount(1);
  await p.screenshot({ path: 'test-results/builder-shelf-edit-view.png' });

  // A donut on the shelf keeps its height; painting Floor over it clears just the donut.
  await pick(p, 'd');
  await clickCell(p, 2, 4);
  let s = await state(p);
  expect(s.layers[0].map[2]).toBe(' ...d     ');
  expect(s.layers[0].heights[2]).toBe('0222200000');
  await pick(p, '.');
  await clickCell(p, 2, 4);
  s = await state(p);
  expect(s.layers[0].map[2]).toBe(' ....     ');
  expect(s.layers[0].heights[2]).toBe('0222200000');

  // Right click takes a shelf cell away completely; so does the Delete tool.
  await clickCell(p, 2, 1, 'right');
  await p.click('#bDeleteTool');
  await clickCell(p, 1, 4);
  s = await state(p);
  expect(s.layers[0].map[2]).toBe('  ...     ');
  expect(s.layers[0].heights[2]).toBe('0022200000');
  expect(s.layers[0].map[1]).toBe(' ...      ');
  expect(s.layers[0].heights[1]).toBe('0222000000');

  // Painting where there's no shelf makes a new shelf cell at the lowest height with room under it.
  await pick(p, '.');
  await clickCell(p, 5, 6);
  s = await state(p);
  expect(s.layers[0].map[5].slice(6, 7)).toBe('.');
  expect(s.layers[0].heights[5].slice(6, 7)).toBe(String(CONFIG.level.shelfGap));

  // Saved: the same in the level text.
  await p.waitForTimeout(400);
  const level = parseLevel(await savedText(p, 'R'), 'x', PARSE_OPTIONS);
  expect(level.layers[0].cells[2].slice(0, 6)).toEqual(['void', 'void', 'floor', 'floor', 'floor', 'void']);
  expect(level.layers[0].cells[1][4]).toBe('void');
  expect(level.layers[0].heights[2][4]).toBe(4);
  expect(level.layers[0].heights[5][6]).toBe(CONFIG.level.shelfGap * CONFIG.level.heightUnit);
  expect(level.things.filter((t) => t.type === 'donut')).toEqual([]);
});

test('shelves: add, undo and redo, the 3-shelf limit, a switch on a shelf, remove', async ({ game: p }) => {
  await edit(p, [{ id: 'R', text: ROOM }], 'Shelf Edit');
  // Add Shelf 2: it opens on it, empty. A cell over Shelf 1 starts 2 steps above it.
  await p.click('#bAddShelfBtn');
  expect((await state(p)).layer).toBe(2);
  await expect(p.locator('#bLayers [data-layer]')).toHaveText(['Floor', 'Shelf 1', 'Shelf 2']);
  await pick(p, '.');
  await clickCell(p, 2, 2);
  let s = await state(p);
  expect(s.layers[1].map[2].slice(2, 3)).toBe('.');
  expect(s.layers[1].heights[2].slice(2, 3)).toBe('4');
  // Undo the paint, then the new shelf; redo both.
  await p.click('#bUndoBtn');
  expect((await state(p)).layers[1].map[2].trim()).toBe('');
  await p.click('#bUndoBtn');
  s = await state(p);
  expect([s.layers.length, s.layer]).toEqual([1, 1]);
  await p.click('#bRedoBtn');
  await p.click('#bRedoBtn');
  s = await state(p);
  expect(s.layers.length).toBe(2);
  expect(s.layers[1].heights[2].slice(2, 3)).toBe('4');

  // A third shelf, then no more.
  await p.click('#bAddShelfBtn');
  await expect(p.locator('#bLayers [data-layer]')).toHaveCount(4);
  await expect(p.locator('#bAddShelfBtn')).toBeDisabled();

  // A switch on Shelf 1 for a secret wall on the floor.
  await layerBtn(p, 0).click();
  await pick(p, '1');
  await clickCell(p, 7, 2);
  await layerBtn(p, 1).click();
  await p.click('#bSwitchBtn');
  await clickCell(p, 2, 3);
  expect((await state(p)).secrets['1'].switch).toEqual({ col: 3, row: 2, layer: 1 });
  await p.waitForTimeout(400);
  expect(await savedText(p, 'R')).toContain('secret 1: switch 4,3,1');

  // Remove Shelf 2 (asks first; Cancel keeps it), then Shelf 1 with its switch.
  await layerBtn(p, 2).click();
  await p.click('#bRemoveShelfBtn');
  await expect(p.locator('.b-layer-ask')).toHaveText('Remove Shelf 2 and everything on it?');
  await p.click('#bRemoveShelfNo');
  expect((await state(p)).layers.length).toBe(3);
  await p.click('#bRemoveShelfBtn');
  await p.click('#bRemoveShelfYes');
  s = await state(p);
  expect([s.layers.length, s.layer, s.secrets['1'].switch]).toEqual([2, 1, { col: 3, row: 2, layer: 1 }]);
  await p.click('#bRemoveShelfBtn');
  await p.click('#bRemoveShelfYes');
  s = await state(p);
  expect([s.layers.length, s.layer, s.secrets['1'].switch]).toEqual([1, 0, null]);
  await expect(p.locator('#bAddShelfBtn')).toBeEnabled();
});

test('the checker allows 3 shelves and flags a 4th', () => {
  const shelves = (n) => ROOM.split('\nlayer:')[0] + Array.from({ length: n }, (_, i) => `\nlayer:\n\n ....\nheights:\n\n ${String(2 * (i + 1)).repeat(4)}\n`).join('');
  const problems = (n) => checkLevel(parseLevel(shelves(n), 'x', PARSE_OPTIONS), CONFIG.levelLimits, NAV_OPTIONS).filter((t) => t.includes('shelf layers'));
  expect(CONFIG.levelLimits.maxShelves).toBe(3);
  expect(problems(3)).toEqual([]);
  expect(problems(4)).toEqual(["x: 4 floating shelf layers ('layer:' blocks); the limit is 3 per level."]);
});

test('a problem on a shelf names it and takes you there; the 3D view shows shelves', async ({ game: p }) => {
  const level3 = readFileSync(new URL('../src/levels/level3.txt', import.meta.url), 'utf8');
  await edit(p, [{ id: 'L', text: LOW }, { id: 'T', text: TWO }, { id: 'L3', text: level3.replace(/^name:.*$/m, 'name: Level Three Copy') }], 'Low Shelf');
  const problem = p.locator('#bProblems .b-problem', { hasText: 'Shelf 1, row 2, column 2:' });
  await expect(problem).toHaveCount(1);
  expect(await problem.getAttribute('data-layer')).toBe('1');
  expect((await state(p)).layer).toBe(0);
  await problem.click();
  expect((await state(p)).layer).toBe(1);

  // Two shelves: the donut on Shelf 1 shows at its height (4 m), not on the floor.
  await p.evaluate(() => window.game.builder.openEditor('T'));
  await p.waitForTimeout(800);
  const view = () => p.evaluate(() => {
    const v = window.game.builder.preview;
    return { shelves: v.shelvesShown, donut: v.markerSpots.find((m) => m.kind === 'donut')?.at[1] };
  });
  await expect.poll(view).toMatchObject({ shelves: 2 });
  const { donut } = await view();
  expect(donut).toBeGreaterThan(4);
  expect(donut).toBeLessThan(6);
  // Editing Shelf 1 hides Shelf 2; back on the floor, both show.
  await layerBtn(p, 1).click();
  await expect.poll(view).toMatchObject({ shelves: 1 });
  await layerBtn(p, 0).click();
  await expect.poll(view).toMatchObject({ shelves: 2 });

  // Level 3's shelf in the builder, and in the 3D view.
  await p.evaluate(() => window.game.builder.openEditor('L3'));
  await p.waitForTimeout(1500);
  await layerBtn(p, 1).click();
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'test-results/builder-level3-shelf.png' });
});
