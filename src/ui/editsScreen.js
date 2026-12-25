// Step 23 part 1b: the Edit Numbers screen. Opened from the Sandbox menu and
// the Level Builder menu; it edits the saved sets in game/edits.js. Its rows
// are built for the thing on show and removed when it closes.
import { CONFIG } from '../config.js';
import { enemyInfo } from '../game/enemyInfo.js';
import * as edits from '../game/edits.js';

const $ = (id) => document.getElementById(id);
const GROUPS = [
  ['guns', 'Guns'],
  ['enemies', 'Enemies'],
  ['bosses', 'Bosses'],
  ['hazards', 'Hazards'],
  ['doors', 'Doors'],
];
const HAZARD_NAMES = { burner: 'Stove burners', oven: 'Ovens', fridge: 'Walk-in fridge', mixer: 'Mixer', grease: 'Grease', ice: 'Ice', vent: 'Frost vent', icicle: 'Icicle', cooker: 'Pressure cooker' };

function thingName(group, thing) {
  if (group === 'guns') return CONFIG.guns[thing]?.name ?? thing;
  if (group === 'enemies') return enemyInfo(thing).name;
  if (group === 'bosses') return CONFIG[thing].name;
  if (group === 'hazards') return HAZARD_NAMES[thing] ?? thing;
  return 'Doors';
}
const fmt = (e, v) => (e.whole ? String(Math.round(v)) : String(Number(v.toFixed(2))));

export function createEditsScreen() {
  const screen = $('editsScreen');
  let editing = null; // the set being edited (id)
  let group = 'guns';
  let thing = null;
  let onClose = () => {};

  const say = (t) => ($('eMessage').textContent = t);
  const things = (g) => [...new Set(edits.editEntries().filter((e) => e.group === g).map((e) => e.thing))];
  const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text });
  const button = (text, on, click) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.classList.toggle('on', on);
    b.addEventListener('click', click);
    return b;
  };

  function renderSets() {
    const sets = edits.editSets();
    if (!edits.getSet(editing)) editing = edits.activeSet()?.id ?? sets[0]?.id ?? null;
    $('eSet').replaceChildren(...(sets.length ? sets.map((s) => option(s.id, s.name)) : [option('', 'No sets yet')]));
    $('eSet').value = editing ?? '';
    $('eActive').replaceChildren(option('', 'None (normal numbers)'), ...sets.map((s) => option(s.id, s.name)));
    $('eActive').value = edits.activeSet()?.id ?? '';
    $('eName').value = edits.getSet(editing)?.name ?? '';
    for (const id of ['eSet', 'eName', 'eCopyBtn', 'eDeleteBtn', 'eResetThingBtn', 'eResetAllBtn']) $(id).disabled = !editing;
    $('eNewBtn').disabled = sets.length >= edits.MAX_SETS;
  }
  function renderTabs() {
    $('eGroups').replaceChildren(
      ...GROUPS.map(([g, name]) =>
        button(name, g === group, () => {
          group = g;
          thing = null;
          render();
        }),
      ),
    );
    const list = things(group);
    if (!list.includes(thing)) thing = list[0];
    $('eThings').replaceChildren(
      ...list.map((t) =>
        button(thingName(group, t), t === thing, () => {
          thing = t;
          render();
        }),
      ),
    );
  }
  function renderList() {
    const box = $('eList');
    if (!editing) {
      const p = document.createElement('p');
      p.className = 'e-empty';
      p.textContent = 'Press New to make a set of edits. Then pick it as Active to use it in the Sandbox and your custom levels.';
      box.replaceChildren(p);
      return;
    }
    const rows = [];
    for (const e of edits.editEntries().filter((x) => x.group === group && x.thing === thing)) {
      const name = Object.assign(document.createElement('span'), { className: 'e-name', textContent: e.label });
      const slider = Object.assign(document.createElement('input'), { type: 'range', min: e.min, max: e.max, step: e.whole ? 1 : (e.max - e.min) / 200 || 0.01 });
      slider.dataset.id = e.id;
      slider.setAttribute('aria-label', e.label);
      slider.value = edits.valueIn(editing, e.id);
      const val = Object.assign(document.createElement('span'), { className: 'e-val' });
      val.dataset.id = e.id;
      const normal = Object.assign(document.createElement('span'), { className: 'e-normal', textContent: `normal ${fmt(e, e.normal)}` });
      const reset = Object.assign(document.createElement('button'), { textContent: '↺', title: 'Back to normal' });
      reset.dataset.id = e.id;
      slider.addEventListener('input', () => {
        val.textContent = fmt(e, Number(slider.value));
      });
      slider.addEventListener('change', () => {
        edits.setValue(editing, e.id, Number(slider.value));
        refreshValues(); // (pairs and cycles may move other numbers)
      });
      reset.addEventListener('click', () => {
        edits.resetValue(editing, e.id);
        refreshValues();
      });
      rows.push(name, slider, val, normal, reset);
    }
    box.replaceChildren(...rows);
    refreshValues();
  }
  /** Every row's value (and slider) from the set: edited ones stand out. */
  function refreshValues() {
    for (const el of $('eList').querySelectorAll('.e-val')) {
      const e = edits.entryFor(el.dataset.id);
      const v = edits.valueIn(editing, e.id);
      el.textContent = fmt(e, v);
      el.classList.toggle('changed', v !== e.normal);
    }
    for (const el of $('eList').querySelectorAll('input[type=range]')) el.value = edits.valueIn(editing, el.dataset.id);
  }
  function render() {
    renderSets();
    renderTabs();
    renderList();
  }

  $('eSet').addEventListener('change', (e) => {
    editing = e.target.value || null;
    render();
  });
  $('eName').addEventListener('change', (e) => {
    if (!editing) return;
    edits.renameSet(editing, e.target.value);
    renderSets();
  });
  $('eNewBtn').addEventListener('click', () => {
    const set = edits.createSet();
    if (!set) return say(`You can keep up to ${edits.MAX_SETS} sets.`);
    editing = set.id;
    say(`Made ${set.name}. Pick it as Active to use it.`);
    render();
  });
  $('eCopyBtn').addEventListener('click', () => {
    const set = edits.copySet(editing);
    if (!set) return say(`You can keep up to ${edits.MAX_SETS} sets.`);
    editing = set.id;
    render();
  });
  $('eDeleteBtn').addEventListener('click', () => {
    const set = edits.getSet(editing);
    if (!set) return;
    edits.deleteSet(set.id);
    editing = null;
    say(`Deleted ${set.name}.`);
    render();
  });
  $('eActive').addEventListener('change', (e) => {
    edits.setActive(e.target.value || null);
    say(e.target.value ? `${edits.activeSet().name} is active in the Sandbox and your custom levels.` : 'No set is active: normal numbers everywhere.');
  });
  $('eResetThingBtn').addEventListener('click', () => {
    edits.resetSet(editing, thing);
    refreshValues();
  });
  $('eResetAllBtn').addEventListener('click', () => {
    edits.resetSet(editing);
    refreshValues();
    say('Every edit in this set is back to normal.');
  });
  $('eCloseBtn').addEventListener('click', () => close());

  function close() {
    if (screen.hidden) return;
    screen.hidden = true;
    $('eList').replaceChildren(); // free the rows
    $('eThings').replaceChildren();
    onClose();
  }

  return {
    /** Show the screen; `done` runs when it closes. */
    open(done = () => {}) {
      onClose = done;
      say('');
      screen.hidden = false;
      render();
    },
    close,
    get isOpen() {
      return !screen.hidden;
    },
  };
}
