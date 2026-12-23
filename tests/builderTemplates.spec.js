// Level Builder templates: every one passes the level checker when stamped
// into a new level, in all 4 turns; the ghost, R, stamping, Undo, the next
// free secret number, the shelf part, and where they can't go.
import { test, expect } from './helpers.js';

async function newLevel(p) {
  await p.click('#settingsBtn');
  await p.click('#builderBtn');
  await p.click('#bNewBtn');
  await expect(p.locator('#builderEditor')).toBeVisible();
}

/** Where cell (row, col) of the grid is on the page. */
const cellXY = (p, row, col) =>
  p.evaluate(([r, c]) => {
    const v = window.game.builder.state.view;
    const b = document.getElementById('bCanvas').getBoundingClientRect();
    return [b.left + v.ox + (c + 0.5) * v.zoom, b.top + v.oy + (r + 0.5) * v.zoom];
  }, [row, col]);

async function clickCell(p, row, col) {
  const [x, y] = await cellXY(p, row, col);
  await p.mouse.click(x, y);
}

const snapshot = (p) => p.evaluate(() => JSON.stringify(window.game.builder.state.model));

test('every template passes the checker in all 4 turns', async ({ game: p }) => {
  const out = await p.evaluate(() => {
    const { TEMPLATES, stampTemplate, checkModel, starterModel } = window.game.builder.templates;
    const rows = [];
    for (const t of TEMPLATES) {
      for (let turns = 0; turns < 4; turns++) {
        const res = stampTemplate(starterModel(), t, 14, 20, turns);
        rows.push([t.id, turns, res.problem ?? checkModel(res.model).problems.map((x) => x.text).join(' | ')]);
      }
    }
    return { ids: TEMPLATES.map((t) => t.id), rows };
  });
  expect(out.ids).toEqual(['fridge', 'freezer', 'toasterRecipe', 'stairs', 'lockedDoor', 'secret', 'shelf', 'boss']);
  for (const [id, turns, problems] of out.rows) expect(problems, `${id}, turned ${turns * 90}°`).toBe('');
});

test('secrets, shelves, one recipe, and where a template can\'t go', async ({ game: p }) => {
  const r = await p.evaluate(() => {
    const { TEMPLATES, stampTemplate, starterModel, blankLayer } = window.game.builder.templates;
    const t = (id) => TEMPLATES.find((x) => x.id === id);
    const out = {};
    // Two secret rooms: 1, then 2, each with its own switch.
    let a = stampTemplate(starterModel(), t('secret'), 8, 10, 0);
    let b = stampTemplate(a.model, t('secret'), 8, 28, 0);
    out.secrets = [a.secret, b.secret, Object.keys(b.model.secrets), b.model.secrets['2'].switch];
    // The recipe moves: there's still only one.
    const c = stampTemplate(starterModel(), t('boss'), 12, 20, 0);
    out.recipes = c.model.map.flat().filter((ch) => ch === 'R').length;
    out.bossRecipeRow = c.model.map.findIndex((row) => row.includes('R'));
    // The floating shelf adds a shelf when there's none...
    const d = stampTemplate(starterModel(), t('shelf'), 10, 20, 0);
    out.shelf = [d.shelf, d.model.layers.length, d.model.layers[0].kind, d.model.layers[0].map[10][20], d.model.layers[0].heights[10][20]];
    // ...goes on the first shelf when there is one (above a layer with no board)...
    const m = starterModel();
    m.layers.push(blankLayer(m, 'things'), blankLayer(m, 'shelf'));
    out.onShelf = stampTemplate(m, t('shelf'), 10, 20, 0).shelf;
    // ...and is refused when 3 layers have no shelf.
    const full = starterModel();
    full.layers.push(blankLayer(full, 'things'), blankLayer(full, 'things'), blankLayer(full, 'things'));
    out.full = stampTemplate(full, t('shelf'), 10, 20, 0).problem;
    // Off the grid.
    out.off = stampTemplate(starterModel(), t('boss'), 1, 1, 0).problem;
    // 9 secrets already.
    let nine = starterModel();
    for (let i = 0; i < 9; i++) nine = stampTemplate(nine, t('secret'), 4 + 6 * Math.floor(i / 5), 4 + 7 * (i % 5), 0).model;
    out.tenth = stampTemplate(nine, t('secret'), 22, 20, 0).problem;
    return out;
  });
  expect(r.secrets).toEqual(['1', '2', ['1', '2'], { row: 10, col: 26 }]);
  expect(r.recipes).toBe(1);
  expect(r.bossRecipeRow).toBe(12);
  expect(r.shelf).toEqual([1, 1, 'shelf', '.', 2]);
  expect(r.onShelf).toBe(2);
  expect(r.full).toMatch(/needs a shelf/);
  expect(r.off).toMatch(/doesn't fit there/);
  expect(r.tenth).toMatch(/9 secrets/);
});

test('ghost, R to turn, click to stamp, one Undo for the whole stamp', async ({ game: p }) => {
  await newLevel(p);
  await p.click('[data-btab=templates]');
  await expect(p.locator('#bPaletteList .b-item')).toHaveCount(8);
  await expect(p.locator('#bTurnRow')).toBeVisible();
  await p.click('#bPaletteList [data-sym=fridge]');
  await expect(p.locator('#bTip')).toContainText('Walk-in fridge room');

  // Hovering shows the ghost and changes nothing.
  const before = await snapshot(p);
  const [x, y] = await cellXY(p, 12, 12);
  await p.mouse.move(x, y);
  const ghost = await p.evaluate(([x, y]) => {
    const cv = document.getElementById('bCanvas');
    const r = cv.getBoundingClientRect();
    const s = cv.width / r.width;
    return [...cv.getContext('2d').getImageData((x - r.left) * s, (y - r.top) * s, 1, 1).data];
  }, [x, y]);
  expect(await snapshot(p)).toBe(before);
  expect(ghost.slice(0, 3)).not.toEqual([236, 206, 160]); // not plain floor: the ghost's fridge floor

  // R turns it a quarter turn.
  await p.keyboard.press('KeyR');
  await expect.poll(() => p.evaluate(() => window.game.builder.state.turns)).toBe(1);
  await expect(p.locator('#bTurnAngle')).toHaveText('90°');
  await p.click('#bTurnBtn');
  await p.click('#bTurnBtn');
  await p.click('#bTurnBtn');
  await expect(p.locator('#bTurnAngle')).toHaveText('0°');

  // Click stamps it: walls, the door, the fridge looks.
  await clickCell(p, 12, 12);
  const m = await p.evaluate(() => {
    const { model, undo } = window.game.builder.state;
    return { door: model.map[14][12], wall: model.map[9][9], floor: model.looks[11][11], doorLook: model.looks[14][12], ammo: model.map[11][12], undo };
  });
  expect(m).toEqual({ door: 'D', wall: '#', floor: 'w', doorLook: 'w', ammo: 'a', undo: 1 });
  await expect(p.locator('#bMessage')).toHaveText('Stamped Walk-in fridge room.');
  await expect(p.locator('#bStatus')).toContainText('Level OK');

  // One Undo takes the whole stamp away.
  await p.click('#bUndoBtn');
  expect(await snapshot(p)).toBe(before);

  // Off the grid: refused, nothing changes.
  await clickCell(p, 1, 1);
  await expect(p.locator('#bMessage')).toContainText("doesn't fit there");
  expect(await snapshot(p)).toBe(before);

  // A secret room in the editor: secret 1 with its switch.
  await p.click('#bPaletteList [data-sym=secret]');
  await clickCell(p, 8, 10);
  await expect(p.locator('#bMessage')).toHaveText("Stamped Secret room. It's secret 1.");
  expect(await p.evaluate(() => window.game.builder.state.model.secrets['1'])).toEqual({ switch: { row: 10, col: 8 } });

  // The floating shelf adds Shelf 1 for its shelf part.
  await p.click('#bPaletteList [data-sym=shelf]');
  await clickCell(p, 20, 20);
  await expect(p.locator('#bMessage')).toContainText('It added Shelf 1 for its shelf.');
  await expect(p.locator('#bLayers button', { hasText: 'Shelf 1' })).toBeVisible();
  await expect(p.locator('#bStatus')).toContainText('Level OK');
});

test('templates go on the floor only, and the Delete tool still deletes', async ({ game: p }) => {
  await newLevel(p);
  await p.click('#bAddShelfBtn');
  await expect(p.locator('[data-btab=templates]')).toBeDisabled();
  await p.click('#bLayers button:has-text("Floor")');
  await expect(p.locator('[data-btab=templates]')).toBeEnabled();
  await p.click('[data-btab=templates]');
  await p.click('#bPaletteList [data-sym=boss]');
  await clickCell(p, 12, 20);
  expect(await p.evaluate(() => window.game.builder.state.model.map[10][19])).toBe('G');
  // With Delete on, a click deletes instead of stamping.
  await p.click('#bDeleteTool');
  await expect(p.locator('#bTurnRow')).toBeHidden();
  await clickCell(p, 10, 19);
  expect(await p.evaluate(() => window.game.builder.state.model.map[10][19])).toBe('.');
});
