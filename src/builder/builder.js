// The Level Builder: a top-down grid editor (2D canvas, not the 3D game, so
// it stays quick on a Chromebook), plus the Level Builder menu with My Levels
// and Zane's Levels.
import { CONFIG } from '../config.js';
import { CUSTOM_LEVELS } from '../levels/index.js';
import { HEIGHT_NAMES, LAYER_LOOKS, LAYER_SYMBOLS, LOOK_PIECES, OBSTACLES, PIECES, SURFACES, SYMBOLS } from '../levels/parseLevel.js';
import { checkModel, layerLabel, levelFromText, parseModel } from './checks.js';
import { deleteLevel, getLevel, listLevels, newId, sameName, saveLevel } from './customLevels.js';
import { MapTextError, blankLayer, cloneModel, modelToText, resizeModel, safeFileName, secretsInMap, starterModel, textToModel } from './mapText.js';
import { PublishError, forgetKey, hasKey, listPublished, publish, saveKey, unpublish } from './publisher.js';
import { createPreview } from './preview3d.js';
import { TEMPLATES, stampTemplate, templateCorner, turnTemplate } from './templates.js';
import { HELP_TOPICS } from './help.js';
import { getBinding } from '../input/settings.js';
import { customGuns, getCustomGun } from '../game/customGuns.js';
import { enemyInfo } from '../game/enemyInfo.js';
import { MAX_LEVEL_GUNS } from '../game/gunRecipe.js';
import { COLORS, ENEMY_SYMBOLS, MAX_LEVEL_ENEMIES, cfgKey } from '../game/enemyRecipe.js';
import { customEnemies, getCustomEnemy } from '../game/customEnemies.js';

const $ = (id) => document.getElementById(id);
const B = CONFIG.builder;
const UNIT = CONFIG.level.heightUnit;

/** How each map symbol is drawn: a fill color and an optional letter. */
const LOOK = {
  '#': { fill: '#6b4f3a' },
  '.': { fill: null },
  ' ': { fill: '#0e1117' },
  P: { dot: '#3fbf5f', text: 'P' },
  E: { fill: '#2f7de1', text: 'E' },
  D: { fill: '#c58a4f', text: 'D' },
  R: { dot: '#f2c230', text: 'R' },
  C: { dot: '#7fd6ff', text: 'C' },
  m: { dot: '#7a9b4a', text: 'm' },
  s: { dot: '#c7873d', text: 's' },
  y: { dot: '#e8d27a', text: 'y' },
  l: { dot: '#a0763f', text: 'l' },
  z: { dot: '#ff6fb1', text: 'z' },
  u: { dot: '#f4efe4', text: 'u' },
  t: { dot: '#b5651d', text: 't' },
  W: { dot: '#e0a84a', text: 'W', textColor: '#5a3d00' },
  S: { dot: '#e9e2cf', text: 'S', textColor: '#5a3d00' },
  o: { dot: '#fff6c9', text: 'o', textColor: '#5a3d00' },
  r: { dot: '#9c5a2e', text: 'r' },
  p: { dot: '#ffb8d1', text: 'p', textColor: '#5a3d00' },
  v: { dot: '#d9282f', text: 'v' },
  x: { dot: '#e8b45f', text: 'x', textColor: '#5a3d00' },
  A: { dot: '#9e9ea8', text: 'A', textColor: '#1d1d22' }, // Step 25: Wind-up Mouse
  Z: { dot: '#f4f8ff', text: 'Z', textColor: '#1d3b5a' }, // Toy Snowman
  G: { dot: '#2b1a10', text: 'G', textColor: '#ff9a3c', big: true },
  d: { dot: '#ff8fc7', text: 'd' },
  a: { dot: '#9aa3b5', text: 'a' },
  '*': { dot: '#d7263d', text: '*' },
  // Keys (cookie cutters) and their locked doors, in the key's color.
  j: { dot: '#ec2a38', text: 'j' },
  n: { dot: '#337af8', text: 'n' },
  q: { dot: '#ffcc1f', text: 'q', textColor: '#5a3d00' },
  J: { fill: '#ec2a38', text: 'J' },
  N: { fill: '#337af8', text: 'N' },
  Q: { fill: '#ffcc1f', text: 'Q', textColor: '#5a3d00' },
  // Secret walls (a shade off from the walls) and the Secret Stash.
  '1': { fill: '#8f6e52', text: '1', textColor: '#ffe9c7' },
  '2': { fill: '#8f6e52', text: '2', textColor: '#ffe9c7' },
  '3': { fill: '#8f6e52', text: '3', textColor: '#ffe9c7' },
  '4': { fill: '#8f6e52', text: '4', textColor: '#ffe9c7' },
  '5': { fill: '#8f6e52', text: '5', textColor: '#ffe9c7' },
  '6': { fill: '#8f6e52', text: '6', textColor: '#ffe9c7' },
  '7': { fill: '#8f6e52', text: '7', textColor: '#ffe9c7' },
  '8': { fill: '#8f6e52', text: '8', textColor: '#ffe9c7' },
  '9': { fill: '#8f6e52', text: '9', textColor: '#ffe9c7' },
  $: { dot: '#ffd24a', text: '$', textColor: '#5a3d00' },
  '=': { box: '#f7e08a' },
  f: { box: '#f2ede2' },
  O: { box: '#b7bcc4' },
  H: { box: '#e0533d' },
  L: { ladder: true },
  '/': { ramp: true },
  B: { stairs: true },
  T: { box: '#e07b39', text: 'T' },
  X: { box: '#c9ccd2', text: 'X' },
  U: { box: '#7b8592', text: 'U' },
  K: { dot: '#4a2a1a', text: 'K', textColor: '#8fe0ff', big: true },
  V: { dot: '#bfe6ff', text: 'V' },
  // Step 25: snow and belts (arrows show the push).
  _: { fill: '#f4f8ff' },
  '|': { dot: '#8a4b26', text: '|' },
  '>': { fill: '#3a3f47', text: '→', textColor: '#f2c230' },
  '<': { fill: '#3a3f47', text: '←', textColor: '#f2c230' },
  '{': { fill: '#3a3f47', text: '↑', textColor: '#f2c230' },
  '}': { fill: '#3a3f47', text: '↓', textColor: '#f2c230' },
  I: { dot: '#e6f7ff', text: 'I', textColor: '#2a5d84' },
  // Custom enemies: drawn in their recipe's color (see lookOf), grey with no recipe.
  ...Object.fromEntries(ENEMY_SYMBOLS.map((sym) => [sym, { dot: '#9aa3ad', text: sym, textColor: '#111' }])),
};
const LOOK_TINT = { s: '#3b3f46', c: null, i: '#d7b48a', k: '#c8d4dc', f: '#e8eef2', h: '#b08458', b: '#cfa46a', w: '#8fd3ff', g: '#c9a23a', e: '#bfefff' };

/** A floor colour that gets darker the higher it is. */
function floorColor(h) {
  const t = Math.sqrt(Math.min(h, 9) / 9); // low heights still stand out
  const mix = (a, b) => Math.round(a + (b - a) * t);
  return `rgb(${mix(236, 120)},${mix(206, 92)},${mix(160, 60)})`;
}

const canRaise = (sym) => {
  const cell = SYMBOLS[sym].cell;
  return (SURFACES.includes(cell) || OBSTACLES.includes(cell) || cell === 'secret') && cell !== 'ramp' && cell !== 'stairs';
};
/** The palette piece for a map symbol (every secret digit is the Secret wall). */
const pieceOf = (sym) => (/[1-9]/.test(sym) ? { ...PIECES.find((p) => p.sym === '1'), name: `Secret wall ${sym}` } : PIECES.find((p) => p.sym === sym));
/** Pieces and looks that can go on a floating shelf ('Outside' is left out: Delete clears a shelf cell). */
const onShelf = (sym) => sym !== ' ' && LAYER_SYMBOLS.includes(sym);
const lookOnShelf = (sym) => sym === '.' || LAYER_LOOKS.includes(sym);
/** Pieces that can go on a layer with no board: things only (not the bosses or the exit, which sits in a wall line). */
const onThingLayer = (sym) => Boolean(SYMBOLS[sym]?.thing) && !SYMBOLS[sym].boss && sym !== 'E';
const MAX_SHELVES = CONFIG.levelLimits.maxLayers;
const SHELF_GAP = CONFIG.level.shelfGap; // height steps a shelf's top must be above what's under it

export function createBuilder({ onPlay = () => {}, onClose = () => {}, onOpenEdits = () => {}, onOpenGuns = () => {}, onOpenEnemies = () => {} } = {}) {
  const root = $('builder');
  const menuView = $('builderMenu');
  const editorView = $('builderEditor');
  const canvas = $('bCanvas');
  const ctx = canvas.getContext('2d');

  // --- Editor state --------------------------------------------------------
  let id = null; // the level's hidden id
  let model = null;
  let undoStack = [];
  let redoStack = [];
  let tab = 'pieces';
  const picked = { pieces: '#', heights: 3, looks: 's', templates: TEMPLATES[0].id };
  let turns = 0; // quarter turns clockwise for the template you stamp (R turns it)
  let version = 0; // counts changes, so the template ghost knows when to redo itself
  let ghost = null; // { key, res }: the level with the template stamped where the mouse is
  let deleting = false; // the Delete tool: clears cells back to plain floor
  let secretNum = 1; // which secret the Secret wall piece paints
  let placingSwitch = false; // the next click places the switch for secretNum
  const view = { zoom: B.cellPixels, ox: 0, oy: 0 };
  let result = { level: null, problems: [], enemies: 0 };
  let checkTimer = null;
  let hover = null; // { row, col }
  let stroke = null; // { erase, before, changed, last }
  let panning = null;
  let spaceDown = false;
  let flash = null; // { row, col, layer, until } after clicking a problem
  let layer = 0; // which layer you're editing: 0 is the floor, k is floating shelf k
  let removing = false; // asking "Remove Shelf k?"
  /** The grids (map, heights, looks) of a layer: the floor, or floating shelf k. */
  const gridOf = (k) => (k === 0 ? model : model.layers[k - 1]);
  const G = () => gridOf(layer);
  /**
   * The shelf (counting shelves only, from 1; 0 for the floor) that a cell on
   * layer k is on in the game: a shelf is its own; a thing on a layer with no
   * board sits on the highest shelf below it there, or on the floor.
   */
  const spotLayer = (k, r, c) => {
    const shelfNo = (j) => model.layers.slice(0, j).filter((l) => l.kind !== 'things').length;
    if (k > 0 && !thingsLayer(k)) return shelfNo(k);
    for (let j = k - 1; j >= 1; j--) if (!thingsLayer(j) && model.layers[j - 1].map[r][c] !== ' ') return shelfNo(j);
    return 0;
  };
  /** Is layer k a layer with no board ('layer: things')? */
  const thingsLayer = (k = layer) => k > 0 && model.layers[k - 1]?.kind === 'things';
  const label = (k = layer) => layerLabel(model, k);

  // --- Menu ----------------------------------------------------------------
  function openMenu() {
    stopPreview();
    root.hidden = false;
    editorView.hidden = true;
    menuView.hidden = false;
    $('bMenuMessage').textContent = '';
    renderMenu();
  }

  function close() {
    stopPreview();
    closeHelp();
    stopChecks();
    root.hidden = true;
    onClose();
  }

  function button(text, onClick, cls = '') {
    const b = document.createElement('button');
    b.textContent = text;
    if (cls) b.className = cls;
    b.addEventListener('click', onClick);
    return b;
  }

  function row(name, info, ...buttons) {
    const r = document.createElement('div');
    r.className = 'b-row';
    const n = document.createElement('span');
    n.className = 'b-name';
    n.textContent = name;
    const i = document.createElement('span');
    i.className = 'b-info';
    i.textContent = info;
    r.append(n, i, ...buttons);
    return r;
  }

  function empty(text) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = text;
    return p;
  }

  function sizeOf(text) {
    try {
      const m = textToModel(text);
      return `${m.width}×${m.height}`;
    } catch {
      return '';
    }
  }

  /** 'edited 5 min ago', 'edited Dec 3'. */
  function edited(t) {
    if (!t) return '';
    const mins = Math.round((Date.now() - t) / 60000);
    if (mins < 1) return 'edited just now';
    if (mins < 60) return `edited ${mins} min ago`;
    if (mins < 60 * 24) return `edited ${Math.round(mins / 60)} h ago`;
    return `edited ${new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }

  function renderMenu() {
    const mine = listLevels().map((l) => {
      const level = levelFromText(l.text, safeFileName(l.name));
      const play = button('Play', () => level && onPlay(level, { source: 'mine', id: l.id }), 'primary');
      if (!level) {
        play.disabled = true;
        play.title = 'Fix its problems in the editor first';
      }
      const del = button('Delete', () => {
        // "Are you sure?" in place of the buttons.
        r.replaceChildren(
          ...[`Delete "${l.name}"? This can't be undone.`].map((t) => Object.assign(document.createElement('span'), { className: 'b-name', textContent: t })),
          button('Cancel', renderMenu),
          button('Yes, delete', () => {
            deleteLevel(l.id);
            renderMenu();
          }, 'danger'),
        );
      });
      const r = row(l.name, `${sizeOf(l.text)} · ${edited(l.updated)}${level ? '' : ' · has problems'}`, play, button('Edit', () => openEditor(l.id)), del);
      r.dataset.id = l.id;
      return r;
    });
    $('bMyList').replaceChildren(...(mine.length ? mine : [empty('No levels yet. Click New Level to make one.')]));
    const zane = CUSTOM_LEVELS.map((z) => {
      const level = z.level;
      const play = button('Play', () => level && onPlay(level, { source: 'zane', id: z.file }), 'primary');
      play.disabled = !level;
      const size = sizeOf(z.text);
      const copy = button('Copy to My Levels', () => {
        const newOne = newId();
        saveLevel(newOne, z.text);
        openEditor(newOne);
      });
      copy.disabled = !size; // can't be read into the editor at all
      const extra = [];
      if (hasKey()) {
        const un = button('Unpublish', () => {
          // "Are you sure?" in place of the buttons.
          r.replaceChildren(
            ...[`Unpublish "${z.name}"? It's removed from Zane's Levels for everyone.`].map((t) => Object.assign(document.createElement('span'), { className: 'b-name', textContent: t })),
            button('Cancel', renderMenu),
            button('Yes, unpublish', () => doUnpublish(z, r), 'danger'),
          );
        });
        extra.push(un);
      }
      const info = z.error ? `Broken, can't be played: ${z.error}` : gone.has(z.file) ? 'Unpublished. Gone after the site updates.' : size;
      const r = row(z.name, info, play, copy, ...extra);
      r.dataset.file = z.file;
      if (z.error) r.classList.add('broken');
      return r;
    });
    $('bZaneList').replaceChildren(...(zane.length ? zane : [empty('None yet. Published levels show up here for everyone.')]));
  }

  // --- Unpublish (Zane's Levels) ---------------------------------------------
  const gone = new Set(); // unpublished this visit, still in the list until the site updates
  function menuMessage(text) {
    $('bMenuMessage').textContent = text;
  }
  async function doUnpublish(z, r) {
    r.querySelectorAll('button').forEach((b) => (b.disabled = true));
    menuMessage(`Unpublishing "${z.name}"...`);
    try {
      const removed = await unpublish(z.file, z.name);
      gone.add(z.file);
      menuMessage(removed ? `Removed "${z.name}". It disappears for everyone after the site updates (a few minutes).` : `"${z.name}" was already removed. It disappears after the site updates.`);
    } catch (e) {
      if (!(e instanceof PublishError)) throw e;
      menuMessage(`Couldn't unpublish: ${e.message}`);
    }
    renderMenu();
  }

  $('bNewBtn').addEventListener('click', () => {
    const fresh = newId();
    const m = starterModel();
    m.name = uniqueName('My Level');
    saveLevel(fresh, modelToText(m).text);
    openEditor(fresh);
  });
  $('bMenuBackBtn').addEventListener('click', close);

  /** 'My Level', or 'My Level 2', 3... if that name is taken. */
  function uniqueName(base) {
    const names = new Set(listLevels().map((l) => l.name.toLowerCase()));
    if (!names.has(base.toLowerCase())) return base;
    for (let n = 2; ; n++) if (!names.has(`${base} ${n}`.toLowerCase())) return `${base} ${n}`;
  }

  // --- Editor --------------------------------------------------------------
  function openEditor(levelId) {
    const saved = getLevel(levelId);
    if (!saved) return openMenu();
    try {
      model = textToModel(saved.text);
    } catch {
      model = starterModel();
    }
    id = levelId;
    undoStack = [];
    redoStack = [];
    layer = 0;
    removing = false;
    root.hidden = false;
    menuView.hidden = true;
    editorView.hidden = false;
    message('');
    syncFields();
    renderLayers();
    renderPalette();
    startPreview();
    fit();
    runChecks();
  }

  function syncFields() {
    $('bName').value = model.name;
    $('bPar').value = model.par;
    updateDoorFields();
    $('bBonus').value = model.bonus;
    $('bTheme').value = model.theme ?? 'kitchen';
    renderGunField();
    $('bWidth').value = model.width;
    $('bHeight').value = model.height;
    $('bWidth').min = $('bHeight').min = B.minSize;
    $('bWidth').max = $('bHeight').max = B.maxSize;
    nameWarning();
    updateUndoButtons();
  }

  function nameWarning() {
    const same = sameName(id, model.name);
    const warn = $('bNameWarn');
    warn.hidden = same.length === 0;
    warn.textContent = same.length ? `You already have a level called "${model.name.trim()}". Both are kept.` : '';
  }

  function message(text) {
    $('bMessage').textContent = text;
  }

  /** Save to the browser and re-check soon. Called after every change. */
  function changed() {
    version++;
    save();
    if (layer > model.layers.length) {
      layer = model.layers.length; // (undo can take a shelf away)
      renderPalette();
    }
    renderLayers();
    updateDoorFields();
    updateSecrets();
    nameWarning();
    updateUndoButtons();
    scheduleChecks();
    draw();
  }

  let saveFailed = false; // the last save didn't fit in the browser's storage
  function save() {
    if (!id || !model) return;
    saveFailed = !saveLevel(id, modelToText(model).text);
    if (saveFailed) message("Couldn't save: the browser's storage is full.");
  }

  function remember() {
    undoStack.push(cloneModel(model));
    if (undoStack.length > B.undoDepth) undoStack.shift();
    redoStack = [];
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(cloneModel(model));
    model = undoStack.pop();
    syncFields();
    changed();
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(cloneModel(model));
    model = redoStack.pop();
    syncFields();
    changed();
  }

  function updateUndoButtons() {
    $('bUndoBtn').disabled = undoStack.length === 0;
    $('bRedoBtn').disabled = redoStack.length === 0;
  }

  // Name, par and bonus.
  $('bName').addEventListener('focus', () => remember());
  $('bName').addEventListener('input', () => {
    model.name = $('bName').value;
    changed();
  });
  for (const [field, key, min, max] of [['bPar', 'par', 1, 3600], ['bBonus', 'bonus', 0, 100]]) {
    $(field).addEventListener('change', () => {
      const v = Math.round(Number($(field).value));
      if (!Number.isFinite(v)) {
        $(field).value = model[key];
        return;
      }
      remember();
      model[key] = Math.min(max, Math.max(min, v));
      $(field).value = model[key];
      changed();
    });
  }

  // Theme: how the level looks (kitchen or freezer).
  $('bTheme').addEventListener('change', () => {
    remember();
    model.theme = $('bTheme').value;
    changed();
  });

  // Custom guns (Step 23 part 2): up to 4 of your Gun Workshop's guns, each
  // written into the level as a 'gun:' line (a copy: later changes in the
  // workshop don't change the level until you add the gun again).
  function renderGunField() {
    model.guns ??= [];
    const chips = model.guns.map((g, i) => {
      const b = document.createElement('button');
      b.className = 'b-chip';
      b.textContent = `${g.name} ×`;
      b.title = `${g.name} (a custom ${CONFIG.guns[g.base]?.name ?? g.base}). Click to take it out of the level.`;
      b.addEventListener('click', () => {
        remember();
        model.guns.splice(i, 1);
        changed();
        renderGunField();
      });
      return b;
    });
    $('bGunChips').replaceChildren(...chips);
    const sel = $('bAddGun');
    const full = model.guns.length >= MAX_LEVEL_GUNS;
    const mine = customGuns();
    const first = Object.assign(document.createElement('option'), {
      value: '',
      textContent: full ? `(${MAX_LEVEL_GUNS} at most)` : mine.length ? 'Add one…' : '(make one in the Gun Workshop)',
    });
    sel.replaceChildren(first, ...mine.map((g) => Object.assign(document.createElement('option'), { value: g.id, textContent: g.name })));
    sel.disabled = full || !mine.length;
  }
  $('bAddGun').addEventListener('change', () => {
    const g = getCustomGun($('bAddGun').value);
    if (!g || (model.guns ?? []).length >= MAX_LEVEL_GUNS) return renderGunField();
    remember();
    model.guns = [...(model.guns ?? []).filter((x) => x.name !== g.name), { name: g.name, base: g.base, color: g.color, values: { ...g.values } }];
    changed();
    renderGunField();
  });

  // Door timing: only shown once the level has a door. The main game's
  // numbers unless you change them; then the level file gets a 'doors:' line.
  const DOORS = CONFIG.doors;
  function updateDoorFields() {
    const has = [model, ...model.layers].some((g) => g.map.some((row) => row.includes('D')));
    $('bDoorFields').hidden = !has;
    if (document.activeElement?.id === 'bDoorOpen' || document.activeElement?.id === 'bDoorClose') return;
    $('bDoorOpen').value = model.doors?.open ?? DOORS.openDistance;
    $('bDoorClose').value = model.doors?.close ?? DOORS.closeDelay;
  }
  $('bDoorOpen').min = DOORS.minOpenDistance;
  $('bDoorOpen').max = DOORS.maxOpenDistance;
  $('bDoorClose').min = DOORS.minCloseDelay;
  $('bDoorClose').max = DOORS.maxCloseDelay;
  for (const id of ['bDoorOpen', 'bDoorClose']) {
    $(id).addEventListener('change', () => {
      const clamp = (v, lo, hi, def) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 2) / 2)) : def);
      const open = clamp(Number($('bDoorOpen').value), DOORS.minOpenDistance, DOORS.maxOpenDistance, model.doors?.open ?? DOORS.openDistance);
      const close = clamp(Number($('bDoorClose').value), DOORS.minCloseDelay, DOORS.maxCloseDelay, model.doors?.close ?? DOORS.closeDelay);
      remember();
      model.doors = open === DOORS.openDistance && close === DOORS.closeDelay ? null : { open, close };
      $('bDoorOpen').value = open;
      $('bDoorClose').value = close;
      changed();
    });
  }

  // Secrets: which digit the Secret wall paints, how each one opens, and its switch.
  $('bSecretNum').replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => Object.assign(document.createElement('option'), { value: n, textContent: n })));
  function updateSecrets() {
    const inMap = secretsInMap(model);
    $('bSecrets').hidden = !(inMap.length || (tab === 'pieces' && ['1', '$'].includes(picked.pieces) && !deleting));
    const n = inMap.length;
    $('bSecretCount').textContent = n ? `This level has ${n} secret${n > 1 ? 's' : ''} (${inMap.join(', ')}).` : 'No secrets yet: paint a Secret wall.';
    $('bSecretNum').value = secretNum;
    const sw = model.secrets[secretNum]?.switch ?? null;
    $('bSwitchBtn').classList.toggle('on', placingSwitch);
    $('bSwitchBtn').textContent = placingSwitch ? 'Click a floor cell…' : sw ? 'Move switch' : 'Place switch';
    $('bSwitchRemoveBtn').hidden = !sw || placingSwitch;
    $('bSwitchAt').textContent = sw ? `Secret ${secretNum}'s switch: ${sw.layer ? `Shelf ${sw.layer}, ` : ''}column ${sw.col + 1}, row ${sw.row + 1}.` : `Secret ${secretNum} has no switch (optional).`;
  }
  $('bSecretNum').addEventListener('change', () => {
    secretNum = Number($('bSecretNum').value);
    placingSwitch = false;
    updateSecrets();
  });
  $('bSwitchRemoveBtn').addEventListener('click', () => {
    if (!model.secrets[secretNum]?.switch) return;
    remember();
    model.secrets[secretNum] = { switch: null };
    message(`Secret ${secretNum}'s switch is gone; it still opens the other ways.`);
    changed();
  });
  $('bSwitchBtn').addEventListener('click', () => {
    placingSwitch = !placingSwitch;
    if (placingSwitch) message(thingsLayer() ? `A switch goes on the floor or a shelf, not on ${label()} (it has no board).` : `Click the floor cell for secret ${secretNum}'s switch${layer ? ` (on Shelf ${layer})` : ''}.`);
    if (thingsLayer()) placingSwitch = false;
    updateSecrets();
  });
  function placeSwitch({ col, row }) {
    placingSwitch = false;
    const g = G();
    if (row < 0 || col < 0 || row >= model.height || col >= model.width || SYMBOLS[g.map[row][col]].cell !== 'floor' || SYMBOLS[g.map[row][col]].thing) {
      message(layer ? `A switch goes on a plain shelf floor cell on Shelf ${layer}.` : 'A switch goes on a plain floor cell.');
      updateSecrets();
      return;
    }
    remember();
    model.secrets[secretNum] = { switch: { col, row, ...(layer && { layer }) } };
    message(`Secret ${secretNum}'s switch is at ${layer ? `Shelf ${layer}, ` : ''}column ${col + 1}, row ${row + 1}.`);
    changed();
  }

  $('bResizeBtn').addEventListener('click', () => {
    const w = Math.round(Number($('bWidth').value));
    const h = Math.round(Number($('bHeight').value));
    if (!(w >= B.minSize && w <= B.maxSize && h >= B.minSize && h <= B.maxSize)) {
      message(`Sizes go from ${B.minSize} to ${B.maxSize} cells.`);
      $('bWidth').value = model.width;
      $('bHeight').value = model.height;
      return;
    }
    if (w === model.width && h === model.height) return;
    remember();
    const had = new Set(model.map.flat());
    model = resizeModel(model, w, h);
    const now = new Set(model.map.flat());
    const lost = [['P', 'start'], ['E', 'exit'], ['R', 'recipe'], ['G', 'boss'], ['K', 'boss']].filter(([k]) => had.has(k) && !now.has(k)).map(([, n]) => n);
    message(`Resized to ${w}×${h}.${lost.length ? ` That cut off the ${lost.join(', ')}; put ${lost.length > 1 ? 'them' : 'it'} back in.` : ''}`);
    syncFields();
    fit();
    changed();
  });

  // --- Palette ---------------------------------------------------------------
  for (const t of document.querySelectorAll('[data-btab]')) {
    t.addEventListener('click', () => {
      tab = t.dataset.btab;
      renderPalette();
    });
  }

  function swatch(sym, kind) {
    const s = document.createElement('span');
    s.className = 'b-swatch';
    if (kind === 'heights') {
      s.style.background = floorColor(sym);
      s.textContent = String(sym);
    } else if (kind === 'templates') {
      const t = TEMPLATES.find((x) => x.id === sym);
      const shown = [...t.map.join('')].find((ch) => 'RGTDJ1BIa'.includes(ch)) ?? '#';
      const l = LOOK[shown];
      s.style.background = l.fill ?? l.dot ?? l.box ?? (l.stairs ? '#8e5c3a' : '#6b4f3a');
      s.textContent = '▦';
      s.style.color = '#fff';
    } else if (kind === 'looks') {
      s.style.background = LOOK_TINT[sym] ?? floorColor(3);
      s.textContent = sym === '.' ? '' : sym;
    } else {
      const l = String(sym).startsWith('ce:') ? { dot: COLORS[getCustomEnemy(sym.slice(3))?.color] ?? '#9aa3ad', text: '·', textColor: '#111' } : lookOf(sym);
      s.style.background = l.fill ?? l.dot ?? l.box ?? (l.ladder ? '#b27a44' : l.ramp ? '#d9a35b' : l.stairs ? '#8e5c3a' : floorColor(0));
      s.textContent = l.text ?? (sym === ' ' ? '' : sym === '.' ? '' : sym);
      if (l.textColor) s.style.color = l.textColor;
      if (sym === '#' || sym === ' ' || sym === 'E') s.style.color = '#fff';
    }
    return s;
  }

  function item(sym, name, kind) {
    const b = document.createElement('button');
    b.className = 'b-item';
    b.dataset.sym = String(sym);
    b.classList.toggle('active', !deleting && picked[kind] === sym);
    const label = document.createElement('span');
    label.textContent = name;
    b.append(swatch(sym, kind), label);
    b.addEventListener('click', () => {
      picked[kind] = sym;
      deleting = false; // picking anything turns the Delete tool off
      renderPalette();
    });
    return b;
  }

  function renderPalette() {
    // A layer with no board has only pieces: no heights or looks. Templates
    // are stamped on the floor (a shelf part goes on its shelf by itself).
    const off = (t) => Boolean(model && ((thingsLayer() && t !== 'pieces') || (layer && t === 'templates')));
    if (off(tab)) tab = 'pieces';
    for (const t of document.querySelectorAll('[data-btab]')) {
      t.classList.toggle('active', t.dataset.btab === tab);
      t.disabled = off(t.dataset.btab);
      t.title = t.dataset.btab === 'templates' && t.disabled ? 'Templates go on the Floor: pick Floor in the bar over the grid.' : '';
    }
    const list = [];
    let tip = '';
    if (tab === 'pieces') {
      let group = null;
      for (const p of PIECES) {
        if (p.group === 'Custom enemies') continue; // (listed below: your saved ones)
        if (layer && !(thingsLayer() ? onThingLayer(p.sym) : onShelf(p.sym))) continue;
        if (p.group !== group) {
          group = p.group;
          list.push(Object.assign(document.createElement('div'), { className: 'b-group', textContent: group }));
        }
        list.push(item(p.sym, p.name, 'pieces'));
        if (p.sym === picked.pieces) tip = `${p.name}: ${p.tip}`;
      }
      // Custom enemies: the ones already in this level, then your Enemy Workshop's.
      // Placing one writes its line into the level with the next free symbol.
      const inLevel = ENEMY_SYMBOLS.filter((sym) => model?.enemies?.[sym]);
      const mine = customEnemies().filter((ce) => !inLevel.some((sym) => sameEnemy(model.enemies[sym], ce)));
      list.push(Object.assign(document.createElement('div'), { className: 'b-group', textContent: 'Custom enemies' }));
      for (const sym of inLevel) {
        const r = model.enemies[sym];
        list.push(item(sym, `${r.name} (${sym})`, 'pieces'));
        if (picked.pieces === sym) tip = `${r.name}: a custom ${enemyInfo(cfgKey(r.base)).name} (symbol ${sym}).`;
      }
      for (const ce of mine) {
        list.push(item(`ce:${ce.id}`, ce.name, 'pieces'));
        if (picked.pieces === `ce:${ce.id}`) tip = `${ce.name}: a custom ${enemyInfo(cfgKey(ce.base)).name} from your Enemy Workshop. Placing it adds it to this level (up to ${MAX_LEVEL_ENEMIES}).`;
      }
      if (!inLevel.length && !mine.length) list.push(Object.assign(document.createElement('div'), { className: 'hint', textContent: 'Make some in the Enemy Workshop (Level Builder menu).' }));
    } else if (tab === 'heights') {
      for (let h = 0; h <= 9; h++) {
        const name = `${h} = ${h * UNIT} m${HEIGHT_NAMES[h] ? `, ${HEIGHT_NAMES[h]}` : ''}`;
        list.push(item(h, name, 'heights'));
      }
      tip = layer
        ? `Shelf heights: how high each shelf's top is (each step is ${UNIT} m). A shelf needs to be at least ${SHELF_GAP} steps above what's under it, so you can walk under it. Ramps and stairs get their height from their ends.`
        : `Paint floor heights: each step is ${UNIT} m. You can jump about 1 step; use ladders, ramps, stairs or toaster pads to go higher. Walls, ramps and stairs can't be raised.`;
    } else if (tab === 'templates') {
      for (const t of TEMPLATES) {
        list.push(item(t.id, t.name, 'templates'));
        if (t.id === picked.templates) tip = `${t.name}: ${t.tip}`;
      }
      tip += ` Click the grid to stamp it there; it replaces what's under it. R or Turn turns it (${turns * 90}°). Undo takes the whole stamp away.`;
    } else {
      for (const p of LOOK_PIECES) {
        if (layer && !lookOnShelf(p.sym)) continue;
        list.push(item(p.sym, p.name, 'looks'));
        if (p.sym === picked.looks) tip = `${p.name}: ${p.tip}`;
      }
    }
    $('bPaletteList').replaceChildren(...list);
    $('bTurnRow').hidden = tab !== 'templates' || deleting;
    $('bTurnAngle').textContent = `${turns * 90}°`;
    $('bDeleteTool').classList.toggle('on', deleting);
    $('bDeleteTool').setAttribute('aria-pressed', String(deleting));
    if (model) updateSecrets();
    const del = thingsLayer()
      ? `Delete: click or drag to take things off ${label()}. Right click does the same.`
      : layer
      ? `Delete: click or drag to take shelf cells away (no shelf there). Right click does the same. To clear just an item and keep the shelf, paint Floor over it.`
      : 'Delete: click or drag to clear cells back to plain floor (piece, height and look). Pick anything in the palette to stop.';
    $('bTip').textContent = deleting ? del : tip;
  }

  $('bDeleteTool').addEventListener('click', () => {
    deleting = true;
    renderPalette();
  });

  // --- Painting --------------------------------------------------------------
  /** A map symbol's look on the grid (a custom enemy in its recipe's color). */
  function lookOf(sym) {
    const r = ENEMY_SYMBOLS.includes(sym) ? model?.enemies?.[sym] : null;
    return r ? { ...LOOK[sym], dot: COLORS[r.color] } : LOOK[sym];
  }

  /**
   * The symbol the picked piece paints: a secret's digit, or for one of your
   * saved custom enemies, the symbol it has in this level (it's added, with
   * the next free symbol, the first time). Null when the level has all 8.
   */
  function resolvePiece() {
    const pick = picked.pieces;
    if (pick === '1') return String(secretNum);
    if (!String(pick).startsWith('ce:')) return pick;
    const ce = getCustomEnemy(pick.slice(3));
    if (!ce) return null;
    model.enemies ??= {};
    const have = ENEMY_SYMBOLS.find((sym) => sameEnemy(model.enemies[sym], ce));
    if (have) return have;
    const used = new Set([model, ...model.layers].flatMap((g) => g.map.flat()));
    // A free symbol: not on the map (an unused leftover recipe can be replaced).
    const free = ENEMY_SYMBOLS.find((sym) => !used.has(sym));
    if (!free) {
      message(`A level can have ${MAX_LEVEL_ENEMIES} kinds of custom enemy at most.`);
      return null;
    }
    model.enemies[free] = { name: ce.name, base: ce.base, color: ce.color, values: { ...ce.values } };
    picked.pieces = free; // from now on, paint that symbol
    queueMicrotask(renderPalette);
    return free;
  }
  const sameEnemy = (a, b) => !!a && !!b && a.name === b.name && a.base === b.base && a.color === b.color && JSON.stringify(a.values) === JSON.stringify(b.values);

  /** Paint one cell with the current tool. Returns true if anything changed. */
  function paint(r, c, erase) {
    if (r < 0 || c < 0 || r >= model.height || c >= model.width) return false;
    if (thingsLayer()) return paintThings(r, c, erase);
    if (layer) return paintShelf(r, c, erase);
    const before = `${model.map[r][c]}${model.heights[r][c]}${model.looks[r][c]}`;
    if (deleting && !erase) {
      model.map[r][c] = '.';
      model.heights[r][c] = 0;
      model.looks[r][c] = '.';
    } else if (tab === 'pieces') {
      const sym = erase ? '.' : resolvePiece();
      if (!sym) return false;
      if (/[1-9]/.test(sym)) model.secrets[sym] ??= { switch: null };
      moveOnly(sym, r, c, 0);
      model.map[r][c] = sym;
      if (!canRaise(sym)) model.heights[r][c] = 0;
      const cell = SYMBOLS[sym].cell;
      const lookOk = ['floor', 'mixer', 'cooker'].includes(cell) || (cell === 'door' && model.looks[r][c] === 'w'); // a fridge door
      if ('wg'.includes(model.looks[r][c]) && !lookOk) model.looks[r][c] = '.';
    } else if (tab === 'heights') {
      const h = erase ? 0 : picked.heights;
      if (h > 0 && !canRaise(model.map[r][c])) {
        message(`${pieceOf(model.map[r][c]).name} cells can't be raised.`);
        return false;
      }
      model.heights[r][c] = h;
    } else {
      model.looks[r][c] = erase ? '.' : picked.looks;
    }
    return before !== `${model.map[r][c]}${model.heights[r][c]}${model.looks[r][c]}`;
  }

  /** One start, exit, recipe and boss in the whole level: placing another moves it (from any layer). */
  function moveOnly(sym, r, c, k) {
    if (!'PERG'.includes(sym)) return;
    for (let j = 0; j <= model.layers.length; j++) {
      const g = gridOf(j);
      for (let rr = 0; rr < model.height; rr++) {
        for (let cc = 0; cc < model.width; cc++) {
          if (g.map[rr][cc] === sym && (rr !== r || cc !== c || j !== k)) g.map[rr][cc] = sym === 'E' && j === 0 ? '#' : thingsLayer(j) ? ' ' : '.';
        }
      }
    }
  }

  /** The lowest top a shelf at (r, c) on the current layer can have and still leave room to walk under it. */
  function lowestShelf(r, c) {
    let under = model.heights[r][c];
    for (let j = 1; j < layer; j++) if (!thingsLayer(j) && gridOf(j).map[r][c] !== ' ') under = Math.max(under, gridOf(j).heights[r][c]);
    return Math.min(9, under + SHELF_GAP);
  }

  /**
   * Paint one cell of the floating shelf you're editing. Delete and right
   * click take the shelf cell away (no shelf there); to clear an item and
   * keep the shelf, paint Floor over it.
   */
  function paintShelf(r, c, erase) {
    const g = G();
    const before = `${g.map[r][c]}${g.heights[r][c]}${g.looks[r][c]}`;
    if (deleting || erase) {
      g.map[r][c] = ' ';
      g.heights[r][c] = 0;
      g.looks[r][c] = '.';
    } else if (tab === 'pieces') {
      const sym = resolvePiece();
      if (!sym) return false;
      if (!onShelf(sym)) {
        message(`${pieceOf(sym).name} can't go on a floating shelf.`);
        return false;
      }
      if (/[1-9]/.test(sym)) model.secrets[sym] ??= { switch: null };
      moveOnly(sym, r, c, layer);
      const wasShelf = g.map[r][c] !== ' ';
      g.map[r][c] = sym;
      if (!canRaise(sym)) g.heights[r][c] = 0;
      else if (!wasShelf || g.heights[r][c] === 0) g.heights[r][c] = lowestShelf(r, c); // a new shelf cell
      const cell = SYMBOLS[sym].cell;
      const lookOk = cell === 'floor' || cell === 'mixer' || cell === 'cooker' || (cell === 'door' && g.looks[r][c] === 'w');
      if ('wge'.includes(g.looks[r][c]) && !lookOk) g.looks[r][c] = '.';
    } else if (g.map[r][c] === ' ') {
      message(`There's no shelf here on Shelf ${layer}: paint a piece first.`);
      return false;
    } else if (tab === 'heights') {
      if (!canRaise(g.map[r][c])) {
        message(`${pieceOf(g.map[r][c]).name} cells get their height from their ends.`);
        return false;
      }
      if (picked.heights === 0) {
        message('A shelf needs a height above 0. To take it away, use Delete or right click.');
        return false;
      }
      g.heights[r][c] = picked.heights;
    } else {
      if (!lookOnShelf(picked.looks)) return false;
      g.looks[r][c] = picked.looks;
    }
    return before !== `${g.map[r][c]}${g.heights[r][c]}${g.looks[r][c]}`;
  }

  /**
   * Paint one cell of a layer with no board: only things go on it, and they
   * sit on whatever is under them. Delete and right click take a thing off.
   */
  function paintThings(r, c, erase) {
    const g = G();
    const before = g.map[r][c];
    if (deleting || erase) g.map[r][c] = ' ';
    else if (tab === 'pieces') {
      const sym = resolvePiece();
      if (!sym) return false;
      if (!onThingLayer(sym)) {
        message(sym === 'E'
          ? "The exit sits in a wall line, and a layer has no walls: put it on the floor or a shelf."
          : `${pieceOf(sym).name} can't go on a layer with no board: only things (enemies, pickups, keys, icicles...) can. Put it on the floor or a shelf.`);
        return false;
      }
      moveOnly(sym, r, c, layer);
      g.map[r][c] = sym;
    }
    return before !== g.map[r][c];
  }

  // --- Templates --------------------------------------------------------------
  const templating = () => tab === 'templates' && !deleting && layer === 0 && !placingSwitch;
  const pickedTemplate = () => TEMPLATES.find((t) => t.id === picked.templates);

  /** The level with the picked template stamped at the mouse (cached until something changes). */
  function ghostAt(at) {
    const key = `${picked.templates}|${turns}|${at.row},${at.col}|${version}`;
    if (ghost?.key !== key) ghost = { key, res: stampTemplate(model, pickedTemplate(), at.row, at.col, turns) };
    return ghost.res;
  }

  /** Stamp the picked template centered on a cell: one step for Undo. */
  function stampAt(at) {
    const t = pickedTemplate();
    const res = stampTemplate(model, t, at.row, at.col, turns);
    if (res.problem) {
      message(res.problem);
      return;
    }
    remember();
    model = res.model;
    const added = res.shelf && res.shelf > (undoStack.at(-1).layers?.length ?? 0) ? ` It added ${label(res.shelf)} for its shelf.` : '';
    message(`Stamped ${t.name}.${res.secret ? ` It's secret ${res.secret}.` : ''}${added}`);
    changed();
  }

  function turn() {
    turns = (turns + 1) % 4;
    renderPalette();
    draw();
  }
  $('bTurnBtn').addEventListener('click', turn);

  // --- Help -------------------------------------------------------------------
  let helpTopic = HELP_TOPICS[0].id;
  function showHelpTopic(topicId) {
    helpTopic = topicId;
    const t = HELP_TOPICS.find((x) => x.id === topicId);
    $('bHelpTitle').textContent = t.title;
    $('bHelpPage').innerHTML = t.html;
    $('bHelpPage').scrollTop = 0;
    for (const b of $('bHelpTopics').children) b.classList.toggle('active', b.dataset.topic === topicId);
  }
  $('bHelpTopics').replaceChildren(
    ...HELP_TOPICS.map((t) => {
      const b = document.createElement('button');
      b.dataset.topic = t.id;
      b.textContent = t.title;
      b.addEventListener('click', () => showHelpTopic(t.id));
      return b;
    }),
  );
  function openHelp() {
    $('bHelpBox').hidden = false;
    showHelpTopic(helpTopic);
    $('bHelpTopics').querySelector('.active')?.focus();
  }
  const closeHelp = () => {
    $('bHelpBox').hidden = true;
  };
  $('bHelpBtn').addEventListener('click', openHelp);
  $('bEditsBtn').addEventListener('click', () => onOpenEdits());
  $('bGunWorkshopBtn').addEventListener('click', () => onOpenGuns());
  $('bEnemyWorkshopBtn').addEventListener('click', () => onOpenEnemies());
  $('bHelpClose').addEventListener('click', closeHelp);
  $('bHelpBox').addEventListener('pointerdown', (e) => {
    if (e.target === $('bHelpBox')) closeHelp(); // a click outside the page closes it too
  });

  // --- Layers: the floor and up to MAX_SHELVES shelves and layers -------------
  function setLayer(k) {
    if (k === layer) return;
    layer = k;
    removing = false;
    placingSwitch = false;
    renderLayers();
    renderPalette();
    showHover();
    updatePreview();
    draw();
  }

  function renderLayers() {
    if (!model) return;
    const bar = $('bLayers');
    const parts = [];
    for (let k = 0; k <= model.layers.length; k++) {
      const b = button(label(k), () => setLayer(k), 'b-layer');
      b.dataset.layer = String(k);
      if (k) b.dataset.kind = model.layers[k - 1].kind ?? 'shelf';
      b.classList.toggle('active', k === layer);
      b.setAttribute('aria-pressed', String(k === layer));
      parts.push(b);
    }
    const full = model.layers.length >= MAX_SHELVES;
    const adder = (kind, text, id, tip) => {
      const add = button(text, () => {
        if (model.layers.length >= MAX_SHELVES) return;
        remember();
        model.layers.push(blankLayer(model, kind));
        layer = model.layers.length;
        message(kind === 'things'
          ? `${label()} added: no board, just more room in each cell. Things you paint on it sit on whatever is under them (icicles hang, Cream Puffs fly).`
          : `${label()} added. Paint pieces on it to make shelves; the floor shows faded underneath.`);
        renderPalette();
        changed();
        updatePreview();
      }, 'b-layer-add');
      add.id = id;
      add.hidden = full;
      add.title = tip;
      return add;
    };
    parts.push(
      adder('shelf', '+ Add shelf', 'bAddShelfBtn', 'Add a floating shelf above the others: a board you can stand on and walk under'),
      adder('things', '+ Add layer', 'bAddLayerBtn', 'Add a layer with no board: more things in the same cells, like ammo under an icicle'),
    );
    if (full) parts.push(Object.assign(document.createElement('span'), { className: 'b-layer-full', textContent: `Up to ${MAX_SHELVES} shelves and layers.` }));
    if (layer > 0 && !removing) {
      const up = button('Move up', () => moveLayer(layer, 1), 'b-layer-move');
      up.id = 'bMoveUpBtn';
      up.disabled = layer >= model.layers.length;
      up.title = `Swap ${label()} with the one above it`;
      const down = button('Move down', () => moveLayer(layer, -1), 'b-layer-move');
      down.id = 'bMoveDownBtn';
      down.disabled = layer <= 1;
      down.title = `Swap ${label()} with the one below it (the floor stays at the bottom)`;
      parts.push(up, down);
    }
    if (layer > 0 && !removing) {
      const rm = button(thingsLayer() ? 'Remove layer' : 'Remove shelf', () => {
        removing = true;
        renderLayers();
      }, 'b-layer-remove');
      rm.id = 'bRemoveShelfBtn';
      parts.push(rm);
    }
    if (layer > 0 && removing) {
      const ask = Object.assign(document.createElement('span'), { className: 'b-layer-ask', textContent: `Remove ${label()} and everything on it?` });
      const yes = button('Yes, remove', () => removeShelf(layer), 'danger');
      yes.id = 'bRemoveShelfYes';
      const no = button('Cancel', () => {
        removing = false;
        renderLayers();
      });
      no.id = 'bRemoveShelfNo';
      parts.push(ask, yes, no);
    }
    bar.replaceChildren(...parts);
  }

  /**
   * Swap layer k with the one above (dir 1) or below (dir -1). Switches on
   * them move with them, and you keep editing the one you moved.
   */
  function moveLayer(k, dir) {
    const j = k + dir;
    if (k < 1 || j < 1 || j > model.layers.length) return;
    remember();
    [model.layers[k - 1], model.layers[j - 1]] = [model.layers[j - 1], model.layers[k - 1]];
    for (const s of Object.values(model.secrets)) {
      if (s.switch?.layer === k) s.switch.layer = j;
      else if (s.switch?.layer === j) s.switch.layer = k;
    }
    layer = j;
    message(`Moved it ${dir > 0 ? 'up' : 'down'}: it's ${label()} now.`);
    renderPalette();
    changed();
    updatePreview();
  }

  /** Take layer k away; the ones above move down a slot, and their switches with them. */
  function removeShelf(k) {
    const was = label(k);
    remember();
    model.layers.splice(k - 1, 1);
    for (const s of Object.values(model.secrets)) {
      if (!s.switch?.layer) continue;
      if (s.switch.layer === k) s.switch = null;
      else if (s.switch.layer > k) s.switch.layer--;
    }
    removing = false;
    layer = k - 1;
    message(`${was} is gone.`);
    renderPalette();
    changed();
    updatePreview();
  }

  function cellAt(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - view.ox) / view.zoom;
    const y = (e.clientY - rect.top - view.oy) / view.zoom;
    return { col: Math.floor(x), row: Math.floor(y) };
  }

  /** Paint every cell on the line from a to b, so fast drags don't skip cells. */
  function paintLine(a, b, erase) {
    let changedAny = false;
    const n = Math.max(Math.abs(b.col - a.col), Math.abs(b.row - a.row), 1);
    for (let i = 0; i <= n; i++) {
      const col = Math.round(a.col + ((b.col - a.col) * i) / n);
      const row = Math.round(a.row + ((b.row - a.row) * i) / n);
      if (paint(row, col, erase)) changedAny = true;
    }
    return changedAny;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 1 || (e.button === 0 && spaceDown)) {
      panning = { x: e.clientX, y: e.clientY, ox: view.ox, oy: view.oy };
      e.preventDefault();
      return;
    }
    if (e.button !== 0 && e.button !== 2) return;
    message('');
    const at = cellAt(e);
    if (placingSwitch && e.button === 0) {
      placeSwitch(at);
      return;
    }
    if (templating()) {
      if (e.button === 0) stampAt(at);
      return;
    }
    stroke = { erase: e.button === 2, before: cloneModel(model), changed: false, last: at };
    if (paintLine(at, at, stroke.erase)) stroke.changed = true;
    draw();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (panning) {
      view.ox = panning.ox + e.clientX - panning.x;
      view.oy = panning.oy + e.clientY - panning.y;
      draw();
      return;
    }
    const at = cellAt(e);
    if (stroke) {
      if (paintLine(stroke.last, at, stroke.erase)) stroke.changed = true;
      stroke.last = at;
    }
    if (!hover || hover.row !== at.row || hover.col !== at.col || stroke) {
      hover = at;
      showHover();
      draw();
    }
  });
  const endStroke = () => {
    panning = null;
    if (!stroke) return;
    if (stroke.changed) {
      undoStack.push(stroke.before);
      if (undoStack.length > B.undoDepth) undoStack.shift();
      redoStack = [];
      changed();
    }
    stroke = null;
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  canvas.addEventListener('pointerleave', () => {
    hover = null;
    showHover();
    draw();
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const z = Math.min(B.maxZoom, Math.max(B.minZoom, view.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      view.ox = mx - ((mx - view.ox) * z) / view.zoom;
      view.oy = my - ((my - view.oy) * z) / view.zoom;
      view.zoom = z;
      draw();
    },
    { passive: false },
  );

  const typing = () => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);

  // --- Main Menu ----------------------------------------------------------------
  // Every change is saved as you make it, so leaving only asks when something
  // isn't saved: the last save failed, or pasted map text hasn't been loaded.
  function unsaved() {
    if (editorView.hidden) return null;
    if (saveFailed) return "Your last change couldn't be saved: the browser's storage is full.";
    if (!$('bPasteBox').hidden && $('bPasteText').value.trim()) return "The map text you pasted hasn't been loaded.";
    return null;
  }
  function leaveToMain() {
    $('bLeaveBox').hidden = true;
    if (!editorView.hidden && !saveFailed) save();
    close();
  }
  function toMainMenu() {
    const why = unsaved();
    if (!why) return leaveToMain();
    $('bLeaveText').textContent = `${why} Leave anyway?`;
    $('bLeaveBox').hidden = false;
  }
  $('bMainMenuBtn').addEventListener('click', toMainMenu);
  $('bLeaveYes').addEventListener('click', leaveToMain);
  $('bLeaveNo').addEventListener('click', () => ($('bLeaveBox').hidden = true));
  window.addEventListener('keydown', (e) => {
    if (root.hidden || typing() || e.code !== getBinding('mainMenu') || !$('bLeaveBox').hidden || !$('editsScreen').hidden || !$('gunWorkshop').hidden || !$('enemyWorkshop').hidden) return;
    e.preventDefault();
    toMainMenu();
  });

  window.addEventListener('keydown', (e) => {
    if (root.hidden || editorView.hidden || !$('bPasteBox').hidden || !$('bPublishBox').hidden) return;
    if (!$('bHelpBox').hidden) {
      if (e.code === 'Escape') {
        closeHelp();
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }
    if (e.code === 'Space' && !typing()) {
      spaceDown = true;
      e.preventDefault();
    }
    if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing() && tab === 'templates') {
      turn();
      e.preventDefault();
    }
    if ((e.ctrlKey || e.metaKey) && !typing()) {
      if (e.code === 'KeyZ' && !e.shiftKey) {
        undo();
        e.preventDefault();
      } else if (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey)) {
        redo();
        e.preventDefault();
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') spaceDown = false;
  });
  window.addEventListener('resize', () => {
    if (!root.hidden && !editorView.hidden) draw();
  });

  $('bUndoBtn').addEventListener('click', undo);
  $('bRedoBtn').addEventListener('click', redo);

  /** How one layer's cell reads in the hover line: 'Floor, height 3 (6 m), stove look'. */
  function describe(g, r, c) {
    const piece = pieceOf(g.map[r][c]);
    const h = g.heights[r][c];
    const look = LOOK_PIECES.find((p) => p.sym === g.looks[r][c]);
    return `${piece.name}${h ? `, height ${h} (${h * UNIT} m)` : ''}${look && look.sym !== '.' ? `, ${look.name.toLowerCase()} look` : ''}`;
  }

  function showHover() {
    const el = $('bHover');
    if (preview) {
      const ok = hover && hover.row >= 0 && hover.col >= 0 && hover.row < model.height && hover.col < model.width;
      preview.hover(ok ? hover.row : null, hover?.col ?? -1, ok ? spotLayer(layer, hover.row, hover.col) : 0);
    }
    if (!hover || hover.row < 0 || hover.col < 0 || hover.row >= model.height || hover.col >= model.width) {
      el.textContent = `${model.width}×${model.height} cells${layer ? ` · editing ${label()}` : ''}`;
      return;
    }
    const { row: r, col: c } = hover;
    // Everything stacked in this cell: the floor, then each shelf over it.
    const shelves = model.layers.map((l, i) => [i + 1, l]).filter(([k, l]) => l.map[r][c] !== ' ' || k === layer);
    if (!shelves.length) {
      el.textContent = `Row ${r + 1}, column ${c + 1}: ${describe(model, r, c)}`;
      return;
    }
    const what = (k, l) => {
      if (l.kind === 'things') return l.map[r][c] === ' ' ? 'nothing' : pieceOf(l.map[r][c]).name;
      return l.map[r][c] === ' ' ? 'no shelf' : describe(l, r, c);
    };
    const stack = [`Floor: ${describe(model, r, c)}`, ...shelves.map(([k, l]) => `${label(k)}: ${what(k, l)}`)];
    el.textContent = `Row ${r + 1}, column ${c + 1} · ${stack.join(' · ')}`;
  }

  // --- Drawing ---------------------------------------------------------------
  function fit() {
    resizeCanvas();
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    view.zoom = Math.min(B.maxZoom, Math.max(B.minZoom, Math.floor(Math.min((w - 24) / model.width, (h - 24) / model.height))));
    view.ox = Math.round((w - model.width * view.zoom) / 2);
    view.oy = Math.round((h - model.height * view.zoom) / 2);
    showHover();
    draw();
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    if (!model || root.hidden || editorView.hidden) return;
    resizeCanvas();
    const z = view.zoom;
    ctx.fillStyle = '#0e1117';
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    // Only the cells on screen.
    const c0 = Math.max(0, Math.floor(-view.ox / z));
    const r0 = Math.max(0, Math.floor(-view.oy / z));
    const c1 = Math.min(model.width - 1, Math.ceil((canvas.clientWidth - view.ox) / z));
    const r1 = Math.min(model.height - 1, Math.ceil((canvas.clientHeight - view.oy) / z));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const g = G();
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const x = view.ox + c * z;
        const y = view.oy + r * z;
        if (layer === 0) {
          drawCell(model, r, c, x, y, z);
        } else {
          // On a shelf: the floor faded underneath, the shelf's own cells on top.
          drawCell(model, r, c, x, y, z);
          ctx.fillStyle = `rgba(14,17,23,${B.shelfFade})`;
          ctx.fillRect(x, y, z, z);
          if (g.map[r][c] !== ' ' && thingsLayer()) {
            drawCell(g, r, c, x, y, z, { overlay: true }); // (just the thing: no board under it)
          } else if (g.map[r][c] !== ' ') {
            drawCell(g, r, c, x, y, z);
            ctx.strokeStyle = B.shelfEdge;
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, z - 1, z - 1);
          }
        }
        // A dotted corner where another layer with no board has a thing in this cell.
        if (model.layers.some((l, i) => i + 1 !== layer && l.kind === 'things' && l.map[r][c] !== ' ')) {
          ctx.fillStyle = B.layerMark;
          for (const [dx, dy] of [[0.12, 0.12], [0.3, 0.12], [0.12, 0.3]]) {
            ctx.beginPath();
            ctx.arc(x + z - dx * z, y + z - dy * z, Math.max(1, z * 0.06), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // A corner stripe where a shelf above this layer covers the cell.
        if (model.layers.some((l, i) => i + 1 > layer && l.kind !== 'things' && l.map[r][c] !== ' ')) {
          ctx.fillStyle = B.shelfMark;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + z * 0.34, y);
          ctx.lineTo(x, y + z * 0.34);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    // Grid lines when zoomed in enough to see them.
    if (z >= 10) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = c0; c <= c1 + 1; c++) {
        ctx.moveTo(view.ox + c * z + 0.5, view.oy + r0 * z);
        ctx.lineTo(view.ox + c * z + 0.5, view.oy + (r1 + 1) * z);
      }
      for (let r = r0; r <= r1 + 1; r++) {
        ctx.moveTo(view.ox + c0 * z, view.oy + r * z + 0.5);
        ctx.lineTo(view.ox + (c1 + 1) * z, view.oy + r * z + 0.5);
      }
      ctx.stroke();
    }
    // Secret switches: a bottle cap with its secret's number.
    for (const [n, s] of Object.entries(model.secrets ?? {})) {
      if (!s.switch || !secretsInMap(model).includes(Number(n)) || (s.switch.layer ?? 0) !== layer) continue;
      const x = view.ox + (s.switch.col + 0.5) * z;
      const y = view.oy + (s.switch.row + 0.5) * z;
      ctx.fillStyle = '#c9ccd2';
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, z * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2a1d00';
      ctx.font = `bold ${Math.max(8, z * 0.45)}px sans-serif`;
      ctx.fillText(n, x, y + 1);
    }
    // Problems: a red outline and a pulsing ring on each problem cell.
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
    for (const p of result.problems) {
      if (p.row === null || p.col === null || (p.layer ?? 0) !== layer) continue;
      const x = view.ox + p.col * z;
      const y = view.oy + p.row * z;
      ctx.strokeStyle = '#ff3b30';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, z - 2, z - 2);
      ctx.strokeStyle = `rgba(255,59,48,${0.25 + 0.5 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + z / 2, y + z / 2, z * (0.8 + 0.4 * pulse), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (flash && performance.now() < flash.until && (flash.layer ?? 0) === layer) {
      ctx.strokeStyle = '#ffd479';
      ctx.lineWidth = 3;
      ctx.strokeRect(view.ox + flash.col * z - 3, view.oy + flash.row * z - 3, z + 6, z + 6);
    }
    if (hover && templating() && hover.row >= 0 && hover.col >= 0 && hover.row < model.height && hover.col < model.width) drawGhost(hover, z);
    if (hover && hover.row >= 0 && hover.col >= 0 && hover.row < model.height && hover.col < model.width) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(view.ox + hover.col * z + 1, view.oy + hover.row * z + 1, z - 2, z - 2);
    }
  }

  /**
   * The template you're about to stamp, see-through over the grid where it
   * would go, with a dashed outline: green when it fits, red when it doesn't.
   */
  function drawGhost(at, z) {
    const res = ghostAt(at);
    const s = res.turned ?? turnTemplate(pickedTemplate(), turns);
    const top = res.corner ?? templateCorner(s, at.row, at.col);
    ctx.save();
    for (let r = 0; r < s.height; r++) {
      for (let c = 0; c < s.width; c++) {
        const R = top.row + r;
        const C = top.col + c;
        const inside = R >= 0 && C >= 0 && R < model.height && C < model.width;
        const used = s.map[r][c] !== '~' || (s.shelf && s.shelf.map[r][c] !== '~');
        if (!inside || !used) continue;
        const x = view.ox + C * z;
        const y = view.oy + R * z;
        if (res.model) {
          ctx.globalAlpha = B.ghostAlpha;
          drawCell(res.model, R, C, x, y, z);
          const shelf = res.shelf && res.model.layers[res.shelf - 1];
          if (shelf && s.shelf.map[r][c] !== '~' && shelf.map[R][C] !== ' ') {
            drawCell(shelf, R, C, x, y, z);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = B.shelfEdge;
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, z - 1, z - 1);
          }
        } else {
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#ff3b30';
          ctx.fillRect(x, y, z, z);
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = res.model ? B.ghostEdge : '#ff3b30';
    ctx.lineWidth = 2;
    ctx.strokeRect(view.ox + top.col * z + 1, view.oy + top.row * z + 1, s.width * z - 2, s.height * z - 2);
    ctx.restore();
  }

  /** Draw one cell of a layer's grids `g` (the floor, or a floating shelf). */
  function drawCell(g, r, c, x, y, z, { overlay = false } = {}) {
    const sym = g.map[r][c];
    const h = g.heights[r][c];
    const lk = lookOf(sym);
    const look = g.looks[r][c];
    // Base: floor shade by height (walls and outside have their own colour).
    // (A thing on a layer with no board is drawn over what's under it.)
    if (!overlay) {
      ctx.fillStyle = lk.fill ?? floorColor(h);
      ctx.fillRect(x, y, z, z);
    }
    if (look !== '.' && LOOK_TINT[look] && sym !== ' ') {
      ctx.fillStyle = LOOK_TINT[look];
      ctx.globalAlpha = look === 'w' || look === 'g' || look === 'e' ? 0.55 : 0.4;
      ctx.fillRect(x, y, z, z);
      ctx.globalAlpha = 1;
    }
    if (look === 's' && sym !== '#' && z >= 10) {
      // Stove: four burner rings.
      ctx.strokeStyle = '#ff6a3d';
      ctx.lineWidth = 1;
      for (const [dx, dy] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) {
        ctx.beginPath();
        ctx.arc(x + dx * z, y + dy * z, z * 0.13, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (lk.box) {
      ctx.fillStyle = lk.box;
      ctx.fillRect(x + z * 0.15, y + z * 0.15, z * 0.7, z * 0.7);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + z * 0.15 + 0.5, y + z * 0.15 + 0.5, z * 0.7 - 1, z * 0.7 - 1);
    }
    if (lk.dot) {
      ctx.fillStyle = lk.dot;
      ctx.beginPath();
      ctx.arc(x + z / 2, y + z / 2, z * (lk.big ? 0.48 : 0.36), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (lk.ladder) {
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = Math.max(1, z * 0.1);
      ctx.beginPath();
      ctx.moveTo(x + z * 0.28, y + z * 0.1);
      ctx.lineTo(x + z * 0.28, y + z * 0.9);
      ctx.moveTo(x + z * 0.72, y + z * 0.1);
      ctx.lineTo(x + z * 0.72, y + z * 0.9);
      for (const t of [0.3, 0.5, 0.7]) {
        ctx.moveTo(x + z * 0.28, y + z * t);
        ctx.lineTo(x + z * 0.72, y + z * t);
      }
      ctx.stroke();
    }
    if (lk.ramp) {
      ctx.fillStyle = '#d9a35b';
      ctx.fillRect(x, y, z, z);
      ctx.strokeStyle = 'rgba(90,55,20,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const t of [0.25, 0.5, 0.75, 1]) {
        ctx.moveTo(x, y + z * t);
        ctx.lineTo(x + z * t, y);
      }
      ctx.stroke();
    }
    if (lk.stairs) {
      ctx.fillStyle = '#9b6a44';
      ctx.fillRect(x, y, z, z);
      ctx.strokeStyle = 'rgba(40,20,5,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const t of [0.25, 0.5, 0.75]) {
        ctx.moveTo(x, y + z * t);
        ctx.lineTo(x + z, y + z * t);
      }
      ctx.stroke();
    }
    if (lk.text && z >= 9) {
      ctx.fillStyle = lk.textColor ?? (lk.fill ? '#fff' : '#111');
      ctx.font = `bold ${Math.round(z * 0.55)}px system-ui, sans-serif`;
      ctx.fillText(lk.text, x + z / 2, y + z / 2 + 1);
    }
    if (h > 0 && z >= 14) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `${Math.round(z * 0.36)}px system-ui, sans-serif`;
      ctx.fillText(String(h), x + z * 0.8, y + z * 0.22);
    }
  }

  // Keep the problem rings pulsing while there are problems on the grid.
  let pulseTimer = null;
  function setPulse(on) {
    if (on && !pulseTimer) pulseTimer = setInterval(draw, 100);
    if (!on && pulseTimer) {
      clearInterval(pulseTimer);
      pulseTimer = null;
    }
  }

  // --- Checks ----------------------------------------------------------------
  let checks = 0; // how many times the checks have run, for the 3D view
  function scheduleChecks() {
    clearTimeout(checkTimer);
    $('bStatus').textContent = 'Checking…';
    $('bStatus').className = 'b-status';
    checkTimer = setTimeout(runChecks, B.checkDelay * 1000);
  }

  function stopChecks() {
    clearTimeout(checkTimer);
    setPulse(false);
  }

  function runChecks() {
    clearTimeout(checkTimer);
    result = checkModel(model);
    checks++;
    const status = $('bStatus');
    const n = result.problems.length;
    if (n === 0) {
      status.textContent = `Level OK · ${result.enemies} ${result.enemies === 1 ? 'enemy' : 'enemies'}`;
      status.className = 'b-status ok';
    } else {
      status.textContent = `${n} ${n === 1 ? 'problem' : 'problems'} to fix before you can play`;
      status.className = 'b-status bad';
    }
    $('bProblems').replaceChildren(
      ...result.problems.map((p) => {
        const b = button(p.text, () => p.row !== null && jumpTo(p.row, p.col, p.layer ?? 0), 'b-problem');
        if (p.row !== null) b.dataset.cell = `${p.row},${p.col}`;
        if (p.layer) b.dataset.layer = String(p.layer);
        return b;
      }),
      ...result.warnings.map((w) => Object.assign(document.createElement('p'), { className: 'b-warning', textContent: `⚠ ${w}` })),
    );
    const test = $('bTestBtn');
    test.disabled = n > 0;
    test.textContent = n > 0 ? 'Test Play (fix problems first)' : 'Test Play';
    updatePublishButton();
    updatePreview();
    setPulse(result.problems.some((p) => p.row !== null) && !root.hidden);
    draw();
    return result;
  }

  /** Center the view on a cell (on its layer) and flash it. */
  function jumpTo(row, col, k = 0) {
    setLayer(Math.min(k, model.layers.length));
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    view.zoom = Math.max(view.zoom, 18);
    view.ox = Math.round(w / 2 - (col + 0.5) * view.zoom);
    view.oy = Math.round(h / 2 - (row + 0.5) * view.zoom);
    flash = { row, col, layer, until: performance.now() + 1500 };
    setTimeout(draw, 1600);
    draw();
  }

  // --- Test Play -------------------------------------------------------------
  $('bTestBtn').addEventListener('click', () => {
    save();
    const r = runChecks();
    if (r.problems.length || !r.level) {
      message('Fix the problems in the list first.');
      return;
    }
    stopChecks();
    stopPreview(); // free its memory while you play
    onPlay(r.level, { source: 'mine', id });
  });

  $('bBackBtn').addEventListener('click', () => {
    save();
    stopChecks();
    openMenu();
  });

  // --- Live 3D view -----------------------------------------------------------
  // Made when the editor opens and disposed when you leave it (Back, closing
  // the builder, Test Play) or hide it, so it only uses memory while you see it.
  const VIEW_KEY = 'doughm.builder3d.v1';
  let preview = null;
  let previewKey = null; // the map text it was last built from
  const show3d = () => {
    try {
      return localStorage.getItem(VIEW_KEY) !== 'hidden';
    } catch {
      return true;
    }
  };
  function startPreview() {
    const on = show3d();
    $('b3dWrap').hidden = !on;
    $('b3dBtn').textContent = on ? 'Hide 3D' : 'Show 3D';
    if (!on || preview) return;
    try {
      preview = createPreview($('b3dWrap'));
    } catch (e) {
      console.warn('3D view unavailable', e);
      preview = null;
    }
    previewKey = null;
  }
  function stopPreview() {
    preview?.dispose();
    preview = null;
    previewKey = null;
  }
  function updatePreview() {
    if (!preview || !result) return;
    // (The checks number too: a view drawn from the last check before an edit
    // gets drawn again once the new check is done.)
    const key = `${modelToText(model, { legend: false }).text}|${layer}|${checks}`;
    if (key === previewKey) return;
    let ok = false;
    if (result.level) {
      // Rows of all-outside at the top aren't in the level text.
      let offset = 0;
      while (offset < model.height - 1 && model.map[offset].every((ch) => ch === ' ')) offset++;
      // While you edit a shelf, the shelves above it are left out so you can see
      // it (on the floor, everything shows).
      let level = result.level;
      if (layer > 0 && layer < model.layers.length) {
        const lower = cloneModel(model);
        lower.layers = lower.layers.slice(0, layer);
        for (const sc of Object.values(lower.secrets)) if ((sc.switch?.layer ?? 0) > layer) sc.switch = null;
        level = parseModel(lower) ?? result.level;
      }
      ok = preview.setLevel(level, offset);
    }
    $('b3dNote').hidden = ok;
    if (ok) previewKey = key;
  }
  $('b3dBtn').addEventListener('click', () => {
    try {
      localStorage.setItem(VIEW_KEY, show3d() ? 'hidden' : 'shown');
    } catch {
      // not saved; still toggles below
    }
    if (show3d()) {
      startPreview();
      updatePreview();
    } else {
      stopPreview();
      startPreview(); // just updates the button and hides the pane
    }
    draw();
    showHover();
  });

  // --- Publish ---------------------------------------------------------------
  // Only shown with a Publisher Key saved, and only once the level passes
  // the checks (same rule as Test Play).
  function updatePublishButton() {
    const pub = $('bPublishBtn');
    pub.hidden = !hasKey();
    const bad = !result || !result.level || result.problems.length > 0;
    pub.disabled = bad;
    pub.textContent = bad ? 'Publish (fix problems first)' : 'Publish';
  }

  const pubBox = {
    show(text, buttons = [], rename = false) {
      $('bPublishBox').hidden = false;
      $('bPublishText').textContent = text;
      for (const b of ['bPublishRename', 'bPublishReplace', 'bPublishGo']) $(b).hidden = !buttons.includes(b);
      $('bPublishCancel').textContent = buttons.length || rename ? 'Cancel' : 'Close';
      $('bPublishCancel').disabled = false;
      $('bRenameRow').hidden = !rename;
      if (rename) {
        $('bRenameInput').value = model.name;
        $('bRenameInput').focus();
        $('bRenameInput').select();
      }
    },
    busy(text) {
      this.show(text);
      $('bPublishCancel').disabled = true;
    },
    hide() {
      $('bPublishBox').hidden = true;
    },
  };
  let clash = null; // { file, sha } of the level file this one would replace

  /** Look on GitHub for a level with this file name, then publish or ask. */
  async function startPublish() {
    save();
    const r = runChecks();
    if (r.problems.length || !r.level) {
      message('Fix the problems in the list first.');
      return;
    }
    const name = model.name.trim();
    const file = safeFileName(name);
    pubBox.busy(`Checking Zane's Levels on GitHub for ${file}...`);
    let files;
    try {
      files = await listPublished();
    } catch (e) {
      return failed(e);
    }
    clash = files.find((f) => f.file === file) ?? null;
    if (clash) {
      pubBox.show(`There's already a level saved as ${file} in Zane's Levels. Replace it with "${name}", or rename yours?`, ['bPublishRename', 'bPublishReplace']);
      return;
    }
    await sendIt(null);
  }

  async function sendIt(sha) {
    const name = model.name.trim();
    const file = safeFileName(name);
    pubBox.busy(`Publishing "${name}" as ${file}...`);
    try {
      await publish(file, modelToText(model).text, name, sha);
    } catch (e) {
      return failed(e);
    }
    pubBox.show(`Published "${name}"! It shows up in Zane's Levels for everyone in a few minutes, after the site updates.`);
    message(`Published as ${file}.`);
  }

  function failed(e) {
    if (!(e instanceof PublishError)) {
      pubBox.hide();
      throw e;
    }
    pubBox.show(`Couldn't publish: ${e.message} Nothing was changed.`);
  }

  $('bPublishBtn').addEventListener('click', () => startPublish());
  $('bPublishCancel').addEventListener('click', () => pubBox.hide());
  $('bPublishReplace').addEventListener('click', () => sendIt(clash?.sha ?? null));
  $('bPublishRename').addEventListener('click', () => {
    pubBox.show('Pick a new name for your level. It\'s renamed in My Levels too.', ['bPublishGo'], true);
  });
  $('bPublishGo').addEventListener('click', () => {
    const name = $('bRenameInput').value.trim();
    if (!name) {
      $('bPublishText').textContent = 'Type a name first.';
      return;
    }
    if (name !== model.name) {
      remember();
      model.name = name;
      syncFields();
      changed();
    }
    startPublish();
  });
  $('bRenameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('bPublishGo').click();
  });

  // --- Publisher Key (in Settings) ------------------------------------------
  function showKeyState() {
    $('keyEntry').hidden = hasKey();
    $('keySaved').hidden = !hasKey();
    $('publisherKey').value = '';
  }
  $('saveKeyBtn').addEventListener('click', async () => {
    const btn = $('saveKeyBtn');
    btn.disabled = true;
    $('keyMessage').textContent = 'Checking the key with GitHub...';
    try {
      await saveKey($('publisherKey').value);
      $('keyMessage').textContent = 'The Level Builder now has Publish and Unpublish buttons.';
      showKeyState();
    } catch (e) {
      if (!(e instanceof PublishError)) throw e;
      $('keyMessage').textContent = `Not saved: ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });
  $('publisherKey').addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing here never controls the game
    if (e.key === 'Enter') $('saveKeyBtn').click();
  });
  $('forgetKeyBtn').addEventListener('click', () => {
    forgetKey();
    showKeyState();
    $('keyMessage').textContent = 'Key forgotten. It\'s no longer saved in this browser.';
  });
  $('settingsBtn').addEventListener('click', () => {
    $('keyMessage').textContent = '';
    showKeyState();
  });
  showKeyState();

  // --- Sharing ---------------------------------------------------------------
  /** Replace the level with one read from text (paste or file). Returns an error message or null. */
  function loadText(text) {
    let m;
    try {
      m = textToModel(text);
    } catch (e) {
      if (e instanceof MapTextError) return e.message;
      throw e;
    }
    remember();
    model = m;
    syncFields();
    fit();
    changed();
    return null;
  }

  $('bCopyBtn').addEventListener('click', async () => {
    const text = modelToText(model).text;
    try {
      await navigator.clipboard.writeText(text);
      message('Map text copied. Paste it anywhere to share the level.');
    } catch {
      // Older browsers: copy through a hidden text box.
      const t = document.createElement('textarea');
      t.value = text;
      document.body.append(t);
      t.select();
      const ok = document.execCommand?.('copy');
      t.remove();
      message(ok ? 'Map text copied.' : "Couldn't copy. Use Download instead.");
    }
  });

  $('bPasteBtn').addEventListener('click', () => {
    $('bPasteText').value = '';
    $('bPasteError').textContent = '';
    $('bPasteBox').hidden = false;
    $('bPasteText').focus();
  });
  $('bPasteCancel').addEventListener('click', () => {
    $('bPasteBox').hidden = true;
  });
  $('bPasteLoad').addEventListener('click', () => {
    const err = loadText($('bPasteText').value);
    if (err) {
      $('bPasteError').textContent = `Couldn't read that: ${err} Your level wasn't changed.`;
      return;
    }
    $('bPasteBox').hidden = true;
    message('Level pasted in. Undo brings back the old one.');
  });

  $('bDownloadBtn').addEventListener('click', () => {
    const blob = new Blob([modelToText(model).text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFileName(model.name);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message(`Downloaded ${a.download}.`);
  });

  $('bLoadBtn').addEventListener('click', () => {
    $('bFile').value = '';
    $('bFile').click();
  });
  $('bFile').addEventListener('change', async () => {
    const file = $('bFile').files?.[0];
    if (!file) return;
    const err = loadText(await file.text());
    message(err ? `Couldn't load ${file.name}: ${err} Your level wasn't changed.` : `Loaded ${file.name}. Undo brings back the old one.`);
  });

  return {
    openMenu,
    openEditor,
    /** After the Gun Workshop closes: list your custom guns again. */
    refreshGuns() {
      if (model) renderGunField();
    },
    /** After the Enemy Workshop closes: list your custom enemies again. */
    refreshEnemies() {
      if (model) renderPalette();
    },
    close,
    isOpen: () => !root.hidden,
    /** For tests: the editor's level and check results. */
    get state() {
      return { id, model, result, view, tab, picked, turns, deleting, layer, undo: undoStack.length, redo: redoStack.length };
    },
    /** For tests: the templates and what's needed to check one stamped into a new level. */
    templates: { TEMPLATES, stampTemplate, turnTemplate, checkModel, starterModel, blankLayer },
    /** For tests: the live 3D view (null while it's hidden or you're not in the editor). */
    get preview() {
      return preview;
    },
  };
}
