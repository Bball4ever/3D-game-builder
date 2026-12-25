// Step 23 part 3: the Enemy Workshop screen. Make, change and delete custom
// enemies (a base enemy with its own name, color and numbers). Its rows are
// built for the enemy on show and removed when it closes.
import { createEnemy, customEnemies, deleteEnemy, getCustomEnemy, updateEnemy } from '../game/customEnemies.js';
import { BASE_ENEMIES, COLORS, MAX_CUSTOM_ENEMIES, cfgKey, enemyNumbers } from '../game/enemyRecipe.js';
import { CONFIG } from '../config.js';
import { enemyInfo } from '../game/enemyInfo.js';

const baseName = (base) => (base === 'sprinkleSwarm' ? `Sprinkle Swarm (${CONFIG.sprinkle.groupSize})` : enemyInfo(cfgKey(base)).name);

const $ = (id) => document.getElementById(id);
const fmt = (n, v) => (n.whole ? String(Math.round(v)) : String(Number(v.toFixed(3))));
const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text });

export function createEnemyWorkshop() {
  const screen = $('enemyWorkshop');
  let showing = null; // the custom enemy on show (id)
  let onClose = () => {};
  const say = (t) => ($('ewMessage').textContent = t);

  $('ewBase').replaceChildren(...BASE_ENEMIES.map((id) => option(id, baseName(id))));
  $('ewColor').replaceChildren(...Object.keys(COLORS).map((c) => option(c, c[0].toUpperCase() + c.slice(1))));

  function renderList() {
    const list = customEnemies();
    if (!getCustomEnemy(showing)) showing = list[0]?.id ?? null;
    $('ewList').replaceChildren(
      ...list.map((g) => {
        const b = document.createElement('button');
        const dot = Object.assign(document.createElement('span'), { className: 'gw-dot' });
        dot.style.background = COLORS[g.color];
        b.append(dot, document.createTextNode(g.name));
        b.classList.toggle('on', g.id === showing);
        b.dataset.id = g.id;
        b.addEventListener('click', () => {
          showing = g.id;
          render();
        });
        return b;
      }),
    );
    $('ewNewBtn').disabled = list.length >= MAX_CUSTOM_ENEMIES;
  }
  function renderEditor() {
    const g = getCustomEnemy(showing);
    $('ewEditRow').hidden = !g;
    $('ewResetBtn').disabled = !g;
    const box = $('ewNumbers');
    if (!g) {
      const p = Object.assign(document.createElement('p'), { className: 'e-empty', textContent: 'Pick a base and press New enemy to make your first one.' });
      box.replaceChildren(p);
      return;
    }
    $('ewName').value = g.name;
    $('ewColor').value = g.color;
    $('ewSwatch').style.background = COLORS[g.color];
    $('ewBaseName').textContent = `Based on the ${baseName(g.base)}`;
    const rows = [];
    for (const n of enemyNumbers(g.base)) {
      const name = Object.assign(document.createElement('span'), { className: 'e-name', textContent: n.label });
      const slider = Object.assign(document.createElement('input'), { type: 'range', min: n.min, max: n.max, step: n.whole ? 1 : (n.max - n.min) / 200 || 0.01 });
      slider.dataset.key = n.key;
      slider.setAttribute('aria-label', n.label);
      slider.value = g.values[n.key] ?? n.normal;
      const val = Object.assign(document.createElement('span'), { className: 'e-val' });
      const show = (v) => {
        val.textContent = fmt(n, v);
        val.classList.toggle('changed', v !== n.normal);
      };
      show(g.values[n.key] ?? n.normal);
      const normal = Object.assign(document.createElement('span'), { className: 'e-normal', textContent: `normal ${fmt(n, n.normal)}` });
      const reset = Object.assign(document.createElement('button'), { textContent: '↺', title: 'Back to normal' });
      slider.addEventListener('input', () => show(Number(slider.value)));
      slider.addEventListener('change', () => {
        const v = updateEnemy(g.id, { values: { [n.key]: Number(slider.value) } }).values[n.key] ?? n.normal;
        slider.value = v;
        show(v);
      });
      reset.addEventListener('click', () => {
        updateEnemy(g.id, { values: { [n.key]: null } });
        slider.value = n.normal;
        show(n.normal);
      });
      rows.push(name, slider, val, normal, reset);
    }
    box.replaceChildren(...rows);
  }
  function render() {
    renderList();
    renderEditor();
  }

  $('ewNewBtn').addEventListener('click', () => {
    const base = $('ewBase').value;
    const g = createEnemy(base, { name: `My ${baseName(base)}`.replace(/ \(\d+\)$/, '').slice(0, 20), color: Object.keys(COLORS)[customEnemies().length % 10] });
    if (!g) return say(`You can keep up to ${MAX_CUSTOM_ENEMIES} custom enemies.`);
    showing = g.id;
    say(`Made ${g.name}.`);
    render();
  });
  $('ewName').addEventListener('change', () => {
    if (!showing) return;
    updateEnemy(showing, { name: $('ewName').value });
    render();
  });
  $('ewColor').addEventListener('change', () => {
    if (!showing) return;
    updateEnemy(showing, { color: $('ewColor').value });
    render();
  });
  $('ewDeleteBtn').addEventListener('click', () => {
    const g = getCustomEnemy(showing);
    if (!g) return;
    deleteEnemy(g.id);
    showing = null;
    say(`Deleted ${g.name}. (Levels you already placed it in keep their copy.)`);
    render();
  });
  $('ewResetBtn').addEventListener('click', () => {
    const g = getCustomEnemy(showing);
    if (!g) return;
    updateEnemy(g.id, { values: Object.fromEntries(Object.keys(g.values).map((k) => [k, null])) });
    renderEditor();
    say('Every number is back to normal.');
  });
  $('ewCloseBtn').addEventListener('click', () => close());

  function close() {
    if (screen.hidden) return;
    screen.hidden = true;
    $('ewNumbers').replaceChildren(); // free the rows
    $('ewList').replaceChildren();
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
