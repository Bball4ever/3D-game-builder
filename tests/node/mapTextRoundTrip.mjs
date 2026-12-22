// Map text -> builder model -> map text, for the shelf test maps and every
// built-in level. Prints one JSON line per map. Run by tests/builder.spec.js.
import fs from 'node:fs';
import { textToModel, modelToText, cloneModel, resizeModel } from '../../src/builder/mapText.js';
import { parseLevel } from '../../src/levels/parseLevel.js';
import { PARSE_OPTIONS } from '../../src/config.js';
import * as M from '../maps/shelfMaps.js';

const strip = (l) => JSON.stringify({ c: l.cells, h: l.heights, k: l.looks, L: l.layers, s: l.secrets, t: l.things.map((t) => [t.type, t.col, t.row, t.layer ?? 0]) });
const dir = new URL('../../src/levels/', import.meta.url);
const texts = { A: M.A, B: M.B, C: M.C, D: M.D };
for (const f of fs.readdirSync(dir).filter((f) => /^level\d+\.txt$/.test(f)).sort()) texts[f] = fs.readFileSync(new URL(f, dir), 'utf8');
const out = {};
for (const [k, text] of Object.entries(texts)) {
  const a = parseLevel(text, k, PARSE_OPTIONS);
  const t2 = modelToText(cloneModel(textToModel(text))).text;
  const b = parseLevel(t2, k, PARSE_OPTIONS);
  const t3 = modelToText(textToModel(t2)).text;
  out[k] = {
    sameLevel: strip(a) === strip(b),
    stableText: t2 === t3,
    layerLooks: (b.layers ?? []).map((l) => (l.looks ?? []).flat().filter(Boolean).length),
    switches: (b.secrets ?? []).filter((s) => s.switch).map((s) => s.switch),
  };
}
const resized = parseLevel(modelToText(resizeModel(textToModel(M.C), 22, 15)).text, 'C', PARSE_OPTIONS);
out.resizedLooks = resized.layers[0].looks.flat().filter(Boolean);
console.log(JSON.stringify(out));
