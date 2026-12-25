// Step 23 part 2: the Gun Workshop screen. Make, change and delete custom guns
// (a base gun with its own name, color and numbers). Its rows are built for the
// gun on show and removed when it closes.
import { CONFIG } from '../config.js';
import { createGun, customGuns, deleteGun, getCustomGun, updateGun } from '../game/customGuns.js';
import { BASE_GUNS, COLORS, MAX_CUSTOM_GUNS, gunNumbers } from '../game/gunRecipe.js';

const $ = (id) => document.getElementById(id);
const fmt = (n, v) => (n.whole ? String(Math.round(v)) : String(Number(v.toFixed(3))));
const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text });

export function createGunWorkshop() {
  const screen = $('gunWorkshop');
  let showing = null; // the custom gun on show (id)
  let onClose = () => {};
  const say = (t) => ($('gwMessage').textContent = t);

  $('gwBase').replaceChildren(...BASE_GUNS().map((id) => option(id, CONFIG.guns[id].name)));
  $('gwColor').replaceChildren(...Object.keys(COLORS).map((c) => option(c, c[0].toUpperCase() + c.slice(1))));

  function renderList() {
    const guns = customGuns();
    if (!getCustomGun(showing)) showing = guns[0]?.id ?? null;
    $('gwList').replaceChildren(
      ...guns.map((g) => {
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
    $('gwNewBtn').disabled = guns.length >= MAX_CUSTOM_GUNS;
  }
  function renderEditor() {
    const g = getCustomGun(showing);
    $('gwEditRow').hidden = !g;
    $('gwResetBtn').disabled = !g;
    const box = $('gwNumbers');
    if (!g) {
      const p = Object.assign(document.createElement('p'), { className: 'e-empty', textContent: 'Pick a base and press New gun to make your first one.' });
      box.replaceChildren(p);
      return;
    }
    $('gwName').value = g.name;
    $('gwColor').value = g.color;
    $('gwSwatch').style.background = COLORS[g.color];
    $('gwBaseName').textContent = `Based on the ${CONFIG.guns[g.base].name}`;
    const rows = [];
    for (const n of gunNumbers(g.base)) {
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
        const v = updateGun(g.id, { values: { [n.key]: Number(slider.value) } }).values[n.key] ?? n.normal;
        slider.value = v;
        show(v);
      });
      reset.addEventListener('click', () => {
        updateGun(g.id, { values: { [n.key]: null } });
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

  $('gwNewBtn').addEventListener('click', () => {
    const base = $('gwBase').value;
    const g = createGun(base, { name: `My ${CONFIG.guns[base].name}`.slice(0, 20), color: Object.keys(COLORS)[customGuns().length % 10] });
    if (!g) return say(`You can keep up to ${MAX_CUSTOM_GUNS} custom guns.`);
    showing = g.id;
    say(`Made ${g.name}.`);
    render();
  });
  $('gwName').addEventListener('change', () => {
    if (!showing) return;
    updateGun(showing, { name: $('gwName').value });
    render();
  });
  $('gwColor').addEventListener('change', () => {
    if (!showing) return;
    updateGun(showing, { color: $('gwColor').value });
    render();
  });
  $('gwDeleteBtn').addEventListener('click', () => {
    const g = getCustomGun(showing);
    if (!g) return;
    deleteGun(g.id);
    showing = null;
    say(`Deleted ${g.name}. (Levels you already added it to keep their copy.)`);
    render();
  });
  $('gwResetBtn').addEventListener('click', () => {
    const g = getCustomGun(showing);
    if (!g) return;
    updateGun(g.id, { values: Object.fromEntries(Object.keys(g.values).map((k) => [k, null])) });
    renderEditor();
    say('Every number is back to normal.');
  });
  $('gwCloseBtn').addEventListener('click', () => close());

  function close() {
    if (screen.hidden) return;
    screen.hidden = true;
    $('gwNumbers').replaceChildren(); // free the rows
    $('gwList').replaceChildren();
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
