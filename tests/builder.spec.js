// Level Builder: map text survives load and save (shelf layers, layer looks,
// a switch on a shelf), in Node and through the real editor.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, expect, setCustomLevels } from './helpers.js';
import * as M from './maps/shelfMaps.js';
import { parseLevel } from '../src/levels/parseLevel.js';
import { PARSE_OPTIONS } from '../src/config.js';

const parsed = (text) => {
  const l = parseLevel(text, 'x', PARSE_OPTIONS);
  return { cells: l.cells, heights: l.heights, looks: l.looks, layers: l.layers, secrets: l.secrets, things: l.things.map((t) => [t.type, t.col, t.row, t.layer ?? 0]) };
};

test('map text round trip: every built-in level and the shelf test maps', () => {
  const here = (f) => fileURLToPath(new URL(f, import.meta.url));
  const out = JSON.parse(execFileSync(process.execPath, ['--no-warnings', '--import', here('./node/register.mjs'), here('./node/mapTextRoundTrip.mjs')], { encoding: 'utf8' }));
  const { resizedLooks, ...maps } = out;
  expect(Object.keys(maps).filter((k) => k.startsWith('level')).length).toBeGreaterThanOrEqual(6);
  for (const [k, r] of Object.entries(maps)) expect(r, k).toMatchObject({ sameLevel: true, stableText: true });
  expect(maps.C.layerLooks).toEqual([8]);
  expect(maps.D.switches).toEqual([{ col: 13, row: 3, layer: 1 }]);
  expect(maps['level3.txt'].switches).toEqual([{ col: 29, row: 25, layer: 0 }]);
  expect(resizedLooks).toEqual(['stove', 'stove', 'grease', 'grease', 'ice', 'ice', 'cold', 'cold']);
});

test('editing a shelf map in the builder keeps its layer, looks and switch', async ({ game: p }) => {
  await setCustomLevels(p, [
    { id: 'C', text: M.C },
    { id: 'D', text: M.D },
  ]);
  for (const [name, original] of [
    ['Shelf Hazards', M.C],
    ['Shelf Exit', M.D],
  ]) {
    await p.reload();
    await p.waitForFunction(() => window.game?.update);
    await p.click('#settingsBtn');
    await p.click('#builderBtn');
    await p.click(`#bMyList .b-row:has-text("${name}") button:has-text("Edit")`);
    await expect(p.locator('#bName')).toHaveValue(name);
    await p.fill('#bName', `${name} 2`);
    await p.dispatchEvent('#bName', 'input');
    await expect
      .poll(() => p.evaluate((n) => JSON.parse(localStorage.getItem('doughm.customLevels.v1')).some((x) => x.text.includes(`name: ${n}`)), `${name} 2`))
      .toBe(true);
    const saved = await p.evaluate((n) => JSON.parse(localStorage.getItem('doughm.customLevels.v1')).find((x) => x.text.includes(`name: ${n}`)).text, `${name} 2`);
    // Same level once parsed: map, heights, looks, shelf layers (with their looks), secrets and switches.
    expect(parsed(saved), name).toEqual(parsed(original));
    expect(saved).toContain('layer:');
    await expect(p.locator('#bProblems')).toHaveText('');
  }
});
