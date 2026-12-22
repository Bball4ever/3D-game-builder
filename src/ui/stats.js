// Show stats: health bars over enemies you've hit (name, health / max, attack)
// and floating damage numbers. Both are pooled HTML overlays placed on screen
// each frame, so nothing new is made mid-fight.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CONFIG } from '../config.js';

const S = CONFIG.stats;

/**
 * `scene`, `camera`, `canvas`: for placing things on screen. `layer`: the HUD
 * element the bars and numbers go in. `sees(from, to)`: a clear line between two points.
 */
export function createStatsOverlay({ scene, camera, canvas, layer, sees }) {
  const bars = [];
  for (let i = 0; i < S.maxBars; i++) {
    const el = document.createElement('div');
    el.className = 'stat-bar';
    el.innerHTML = '<div class="sb-name"></div><div class="sb-track"><div class="sb-fill"></div><div class="sb-text"></div></div><div class="sb-attack"></div>';
    el.hidden = true;
    layer.append(el);
    bars.push({ el, name: el.children[0], fill: el.children[1].children[0], text: el.children[1].children[1], attack: el.children[2], shown: {} });
  }
  const numbers = [];
  for (let i = 0; i < S.maxNumbers; i++) {
    const el = document.createElement('div');
    el.className = 'stat-num';
    el.hidden = true;
    layer.append(el);
    numbers.push({ el, pos: [0, 0, 0], age: Infinity, born: 0 });
  }
  let serial = 0;
  let frame = 0;
  // Damage waiting to be shown: one entry per target and kind (yours or a hazard's).
  const pending = new Map();
  const tmp = new Vector3();
  const identity = Matrix.Identity();
  const viewProj = new Matrix(); // the camera's view and projection, worked out fresh each frame

  // The camera's position and facing this frame (set in update), to skip things behind you.
  let camPos = null;
  let camFwd = null;

  /** Where a world point lands on screen, in CSS pixels, or null when it's behind you. */
  function toScreen(p) {
    if (camPos && (p[0] - camPos.x) * camFwd.x + (p[1] - camPos.y) * camFwd.y + (p[2] - camPos.z) * camFwd.z <= 0.1) return null;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const v = Vector3.ProjectToRef(tmp.set(p[0], p[1], p[2]), identity, viewProj, camera.viewport.toGlobal(w, h), tmp);
    if (v.z < 0 || v.z > 1) return null;
    return [v.x, v.y, w, h];
  }

  /** Every hit you (or a hazard) deal: added up per target for a moment, then shown as one number. */
  function hit(target, amount, { point, center = false, killed = false, hazard = false } = {}) {
    if (!(amount > 0)) return;
    target.statsHit = true;
    const key = hazard ? (target.statsHazardKey ??= {}) : target;
    let p = pending.get(key);
    if (!p) pending.set(key, (p = { sum: 0, center: false, killed: false, hazard, age: 0, point: null, target }));
    p.sum += amount;
    p.center ||= center;
    p.killed ||= killed;
    p.point = point ?? [target.pos[0], target.pos[1] + target.half[1], target.pos[2]];
  }

  function show(p) {
    const n = numbers.reduce((a, b) => (a.age === Infinity ? a : b.age === Infinity ? b : a.born <= b.born ? a : b)); // a free one, or the oldest
    n.pos = [p.point[0], p.point[1] + 0.3, p.point[2]];
    n.age = 0;
    n.born = ++serial;
    n.el.textContent = String(Math.max(1, Math.round(p.sum)));
    n.el.className = `stat-num${p.killed ? ' kill' : p.center ? ' center' : p.hazard ? ' hazard' : ''}`;
  }

  /**
   * Each frame while playing (`dt` in seconds, 0 when paused): show what's added up,
   * move and fade the numbers, and put bars over the enemies you've hit.
   * `targets`: the enemies plus the boss, each { pos, half, health, maxHealth, name, attack, alive }.
   */
  function update(dt, targets, eye) {
    frame++;
    camPos = camera.globalPosition;
    camFwd = camera.getDirection(Vector3.Forward());
    camera.getViewMatrix(true).multiplyToRef(camera.getProjectionMatrix(true), viewProj);
    for (const [key, p] of pending) {
      p.age += dt;
      if (p.killed || p.age >= (p.hazard ? S.hazardWindow : S.numberWindow)) {
        show(p);
        pending.delete(key);
      }
    }
    for (const n of numbers) {
      if (n.age === Infinity) continue;
      n.age += dt;
      if (n.age >= S.numberTime) {
        n.age = Infinity;
        n.el.hidden = true;
        continue;
      }
      const k = n.age / S.numberTime;
      const s = toScreen([n.pos[0], n.pos[1] + S.numberRise * k, n.pos[2]]);
      n.el.hidden = !s;
      if (s) {
        n.el.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px) translate(-50%, -50%)`;
        n.el.style.opacity = String(Math.min(1, (1 - k) * 2.5));
      }
    }

    // Bars: the nearest enemies you've hit that are still alive, in range and in sight.
    const list = [];
    for (const t of targets) {
      if (!t.alive || !t.ref.statsHit) continue;
      const d = Math.hypot(t.pos[0] - eye[0], t.pos[1] - eye[1], t.pos[2] - eye[2]);
      if (d > S.barRange) continue;
      if (t.ref.statsSeenAt === undefined || frame - t.ref.statsSeenAt >= S.sightEvery) {
        t.ref.statsSeenAt = frame;
        t.ref.statsSeen = sees(eye, t.pos);
      }
      if (t.ref.statsSeen) list.push({ t, d });
    }
    list.sort((a, b) => a.d - b.d);
    let i = 0;
    for (const { t } of list) {
      if (i >= bars.length) break;
      const s = toScreen([t.pos[0], t.pos[1] + t.half[1] + 0.35, t.pos[2]]);
      if (!s || s[0] < 0 || s[1] < 0 || s[0] > s[2] || s[1] > s[3]) continue;
      const b = bars[i++];
      const k = Math.max(0, Math.min(1, t.health / t.maxHealth));
      const set = (key, v, fn) => {
        if (b.shown[key] !== v) {
          b.shown[key] = v;
          fn(v);
        }
      };
      set('name', t.name, (v) => (b.name.textContent = v));
      set('attack', t.attack, (v) => (b.attack.textContent = v));
      set('text', `${Math.ceil(Math.max(0, t.health))} / ${t.maxHealth}`, (v) => (b.text.textContent = v));
      set('k', k.toFixed(3), (v) => (b.fill.style.width = `${v * 100}%`));
      set('color', k > 0.5 ? 'good' : k > 0.25 ? 'mid' : 'low', (v) => (b.fill.dataset.level = v));
      set('boss', !!t.boss, (v) => b.el.classList.toggle('boss', v));
      b.el.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px) translate(-50%, -100%)`;
      b.el.hidden = false;
    }
    for (; i < bars.length; i++) bars[i].el.hidden = true;
  }

  /** Hide everything (a new level, or Show stats turned off). */
  function clear() {
    pending.clear();
    for (const n of numbers) {
      n.age = Infinity;
      n.el.hidden = true;
    }
    for (const b of bars) b.el.hidden = true;
  }

  return { hit, update, clear };
}
