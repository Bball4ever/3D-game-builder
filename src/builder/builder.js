// The Level Builder: a top-down grid editor (2D canvas, not the 3D game, so
// it stays quick on a Chromebook), plus the Level Builder menu with My Levels
// and Zane's Levels.
import { CONFIG } from '../config.js';
import { CUSTOM_LEVELS } from '../levels/index.js';
import { HEIGHT_NAMES, LOOK_PIECES, OBSTACLES, PIECES, SURFACES, SYMBOLS } from '../levels/parseLevel.js';
import { checkModel, levelFromText } from './checks.js';
import { deleteLevel, getLevel, listLevels, newId, sameName, saveLevel } from './customLevels.js';
import { MapTextError, cloneModel, modelToText, resizeModel, safeFileName, secretsInMap, starterModel, textToModel } from './mapText.js';
import { PublishError, forgetKey, hasKey, listPublished, publish, saveKey, unpublish } from './publisher.js';
import { createPreview } from './preview3d.js';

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
  I: { dot: '#e6f7ff', text: 'I', textColor: '#2a5d84' },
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

export function createBuilder({ onPlay = () => {}, onClose = () => {} } = {}) {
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
  const picked = { pieces: '#', heights: 3, looks: 's' };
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
  let flash = null; // { row, col, until } after clicking a problem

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
    root.hidden = false;
    menuView.hidden = true;
    editorView.hidden = false;
    message('');
    syncFields();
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
    save();
    updateDoorFields();
    updateSecrets();
    nameWarning();
    updateUndoButtons();
    scheduleChecks();
    draw();
  }

  function save() {
    if (id && model && !saveLevel(id, modelToText(model).text)) message("Couldn't save: the browser's storage is full.");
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

  // Door timing: only shown once the level has a door. The main game's
  // numbers unless you change them; then the level file gets a 'doors:' line.
  const DOORS = CONFIG.doors;
  function updateDoorFields() {
    const has = model.map.some((row) => row.includes('D'));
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
    const s = model.secrets[secretNum] ?? { ways: ['walk'], switch: null };
    for (const box of document.querySelectorAll('#bSecrets [data-way]')) box.checked = s.ways.includes(box.dataset.way);
    const useSwitch = s.ways.includes('switch');
    $('bSwitchBtn').hidden = !useSwitch;
    $('bSwitchBtn').classList.toggle('on', placingSwitch);
    $('bSwitchBtn').textContent = placingSwitch ? 'Click a floor cell…' : s.switch ? 'Move switch' : 'Place switch';
    $('bSwitchAt').textContent = !useSwitch ? '' : s.switch ? `Secret ${secretNum}'s switch: column ${s.switch.col + 1}, row ${s.switch.row + 1}.` : `Secret ${secretNum} needs its switch placed.`;
  }
  $('bSecretNum').addEventListener('change', () => {
    secretNum = Number($('bSecretNum').value);
    placingSwitch = false;
    updateSecrets();
  });
  for (const box of document.querySelectorAll('#bSecrets [data-way]')) {
    box.addEventListener('change', () => {
      const s = model.secrets[secretNum] ?? { ways: ['walk'], switch: null };
      const ways = new Set(s.ways);
      if (box.checked) ways.add(box.dataset.way);
      else ways.delete(box.dataset.way);
      if (!ways.size) {
        message('A secret needs at least one way to open.');
        box.checked = true;
        return;
      }
      remember();
      model.secrets[secretNum] = { ways: [...ways], switch: ways.has('switch') ? s.switch : null };
      if (!ways.has('switch')) placingSwitch = false;
      changed();
    });
  }
  $('bSwitchBtn').addEventListener('click', () => {
    placingSwitch = !placingSwitch;
    if (placingSwitch) message(`Click the floor cell for secret ${secretNum}'s switch.`);
    updateSecrets();
  });
  function placeSwitch({ col, row }) {
    placingSwitch = false;
    if (row < 0 || col < 0 || row >= model.height || col >= model.width || SYMBOLS[model.map[row][col]].cell !== 'floor' || SYMBOLS[model.map[row][col]].thing) {
      message('A switch goes on a plain floor cell.');
      updateSecrets();
      return;
    }
    remember();
    const s = model.secrets[secretNum] ?? { ways: ['switch'], switch: null };
    model.secrets[secretNum] = { ways: [...new Set([...s.ways, 'switch'])], switch: { col, row } };
    message(`Secret ${secretNum}'s switch is at column ${col + 1}, row ${row + 1}.`);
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
    } else if (kind === 'looks') {
      s.style.background = LOOK_TINT[sym] ?? floorColor(3);
      s.textContent = sym === '.' ? '' : sym;
    } else {
      const l = LOOK[sym];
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
    for (const t of document.querySelectorAll('[data-btab]')) t.classList.toggle('active', t.dataset.btab === tab);
    const list = [];
    let tip = '';
    if (tab === 'pieces') {
      let group = null;
      for (const p of PIECES) {
        if (p.group !== group) {
          group = p.group;
          list.push(Object.assign(document.createElement('div'), { className: 'b-group', textContent: group }));
        }
        list.push(item(p.sym, p.name, 'pieces'));
        if (p.sym === picked.pieces) tip = `${p.name}: ${p.tip}`;
      }
    } else if (tab === 'heights') {
      for (let h = 0; h <= 9; h++) {
        const name = `${h} = ${h * UNIT} m${HEIGHT_NAMES[h] ? `, ${HEIGHT_NAMES[h]}` : ''}`;
        list.push(item(h, name, 'heights'));
      }
      tip = `Paint floor heights: each step is ${UNIT} m. You can jump about 1 step; use ladders, ramps, stairs or toaster pads to go higher. Walls, ramps and stairs can't be raised.`;
    } else {
      for (const p of LOOK_PIECES) {
        list.push(item(p.sym, p.name, 'looks'));
        if (p.sym === picked.looks) tip = `${p.name}: ${p.tip}`;
      }
    }
    $('bPaletteList').replaceChildren(...list);
    $('bDeleteTool').classList.toggle('on', deleting);
    $('bDeleteTool').setAttribute('aria-pressed', String(deleting));
    if (model) updateSecrets();
    $('bTip').textContent = deleting ? 'Delete: click or drag to clear cells back to plain floor (piece, height and look). Pick anything in the palette to stop.' : tip;
  }

  $('bDeleteTool').addEventListener('click', () => {
    deleting = true;
    renderPalette();
  });

  // --- Painting --------------------------------------------------------------
  /** Paint one cell with the current tool. Returns true if anything changed. */
  function paint(r, c, erase) {
    if (r < 0 || c < 0 || r >= model.height || c >= model.width) return false;
    const before = `${model.map[r][c]}${model.heights[r][c]}${model.looks[r][c]}`;
    if (deleting && !erase) {
      model.map[r][c] = '.';
      model.heights[r][c] = 0;
      model.looks[r][c] = '.';
    } else if (tab === 'pieces') {
      const sym = erase ? '.' : picked.pieces === '1' ? String(secretNum) : picked.pieces;
      if (/[1-9]/.test(sym)) model.secrets[sym] ??= { ways: ['walk'], switch: null };
      // One start, exit, recipe and boss: placing another moves it.
      if ('PERG'.includes(sym)) {
        for (let rr = 0; rr < model.height; rr++) {
          for (let cc = 0; cc < model.width; cc++) {
            if (model.map[rr][cc] === sym && (rr !== r || cc !== c)) model.map[rr][cc] = sym === 'E' ? '#' : '.';
          }
        }
      }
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
  window.addEventListener('keydown', (e) => {
    if (root.hidden || editorView.hidden || !$('bPasteBox').hidden || !$('bPublishBox').hidden) return;
    if (e.code === 'Space' && !typing()) {
      spaceDown = true;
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

  function showHover() {
    const el = $('bHover');
    if (preview) preview.hover(hover && hover.row >= 0 && hover.col >= 0 ? hover.row : null, hover?.col ?? -1);
    if (!hover || hover.row < 0 || hover.col < 0 || hover.row >= model.height || hover.col >= model.width) {
      el.textContent = `${model.width}×${model.height} cells`;
      return;
    }
    const { row: r, col: c } = hover;
    const piece = pieceOf(model.map[r][c]);
    const h = model.heights[r][c];
    const look = LOOK_PIECES.find((p) => p.sym === model.looks[r][c]);
    el.textContent =
      `Row ${r + 1}, column ${c + 1}: ${piece.name}` +
      (h ? `, height ${h} (${h * UNIT} m)` : '') +
      (look.sym !== '.' ? `, ${look.name.toLowerCase()} look` : '');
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
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) drawCell(r, c, view.ox + c * z, view.oy + r * z, z);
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
      if (!s.switch || !s.ways.includes('switch') || !secretsInMap(model).includes(Number(n))) continue;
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
      if (p.row === null || p.col === null) continue;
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
    if (flash && performance.now() < flash.until) {
      ctx.strokeStyle = '#ffd479';
      ctx.lineWidth = 3;
      ctx.strokeRect(view.ox + flash.col * z - 3, view.oy + flash.row * z - 3, z + 6, z + 6);
    }
    if (hover && hover.row >= 0 && hover.col >= 0 && hover.row < model.height && hover.col < model.width) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(view.ox + hover.col * z + 1, view.oy + hover.row * z + 1, z - 2, z - 2);
    }
  }

  function drawCell(r, c, x, y, z) {
    const sym = model.map[r][c];
    const h = model.heights[r][c];
    const lk = LOOK[sym];
    const look = model.looks[r][c];
    // Base: floor shade by height (walls and outside have their own colour).
    ctx.fillStyle = lk.fill ?? floorColor(h);
    ctx.fillRect(x, y, z, z);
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
        const b = button(p.text, () => p.row !== null && jumpTo(p.row, p.col), 'b-problem');
        if (p.row !== null) b.dataset.cell = `${p.row},${p.col}`;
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

  /** Center the view on a cell and flash it. */
  function jumpTo(row, col) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    view.zoom = Math.max(view.zoom, 18);
    view.ox = Math.round(w / 2 - (col + 0.5) * view.zoom);
    view.oy = Math.round(h / 2 - (row + 0.5) * view.zoom);
    flash = { row, col, until: performance.now() + 1500 };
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
    const key = modelToText(model, { legend: false }).text;
    if (key === previewKey) return;
    let ok = false;
    if (result.level) {
      // Rows of all-outside at the top aren't in the level text.
      let offset = 0;
      while (offset < model.height - 1 && model.map[offset].every((ch) => ch === ' ')) offset++;
      ok = preview.setLevel(result.level, offset);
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
    close,
    isOpen: () => !root.hidden,
    /** For tests: the editor's level and check results. */
    get state() {
      return { id, model, result, view, tab, picked, deleting, undo: undoStack.length, redo: redoStack.length };
    },
    /** For tests: the live 3D view (null while it's hidden or you're not in the editor). */
    get preview() {
      return preview;
    },
  };
}
