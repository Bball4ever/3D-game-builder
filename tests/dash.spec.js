// Dash: distance, direction (where you look, not the keys), cooldown and its HUD, once per
// jump, off a ladder (it lets go), stops at walls, shorter when slowed, the FOV kick.
// Uses the Dash Test map. Stepped by hand, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, freezeSim, setCustomLevels, openCustom } from './helpers.js';

const TEXT = fs.readFileSync(new URL('./maps/dash.txt', import.meta.url), 'utf8');

test('dash', async ({ game: p }) => {
  await setCustomLevels(p, [{ id: 'dash', text: TEXT }]);
  await openCustom(p, 'Dash Test');
  await freezeSim(p);
  const out = await p.evaluate(() => {
    const g = window.game, s = g.player.state, o = {};
    const C = (c, r) => [(c + 0.5) * 2, 0, -(r + 0.5) * 2];
    const run = (n, held = [], press = []) => { g.__held = new Set(held); for (const a of press) g.__press.add(a); for (let i = 0; i < n; i++) g.update(1 / 60); };
    const at = (c, r, yaw) => { g.player.reset(C(c, r), yaw); g.player.setDashCooldown(2); run(20); };
    const flat = () => [s.position[0], s.position[2]];
    const moved = (a) => +Math.hypot(s.position[0] - a[0], s.position[2] - a[1]).toFixed(2);
    const dirOf = (a) => [+(s.position[0] - a[0]).toFixed(2), +(s.position[2] - a[1]).toFixed(2)];
    // 1. Standing still, facing +x: dash goes forward about 5 m.
    at(4, 6, Math.PI / 2); let a = flat(); run(40, [], ['dash']);
    o.forward = { moved: moved(a), dir: dirOf(a) };
    o.hudRight = { text: document.getElementById('dashText').textContent, ready: document.getElementById('dashBox').classList.contains('ready') };
    // 2. Again at once: still cooling down.
    a = flat(); run(30, [], ['dash']); o.tooSoon = moved(a);
    run(80); // 2 s after the first dash
    o.hudReady = { text: document.getElementById('dashText').textContent, ready: document.getElementById('dashBox').classList.contains('ready') };
    a = flat(); run(40, [], ['dash']); o.after2s = moved(a);
    // 3. Holding right (strafe) and back: the dash still goes where you look (+x). Compare with walking the same time.
    at(8, 6, Math.PI / 2); a = flat(); run(12, ['right'], ['dash']); o.strafeDash = { moved: moved(a), dir: dirOf(a) };
    at(8, 6, Math.PI / 2); a = flat(); run(12, ['right']); o.strafeWalk = moved(a);
    at(10, 6, Math.PI / 2); a = flat(); run(12, ['back'], ['dash']); o.backDash = { moved: moved(a), dir: dirOf(a) };
    // 4. Air: a running jump, with and without a dash at the top. Count landing distance.
    const jump = (dash) => {
      at(3, 2, Math.PI / 2); g.player.setDashCooldown(0.1); a = flat(); run(1, ['forward'], ['jump']); run(15, ['forward']);
      if (dash) run(1, ['forward'], ['dash']);
      let n = 0; while (!s.grounded && n < 200) { run(1, ['forward']); n++; }
      return moved(a);
    };
    o.jumpPlain = jump(false); o.jumpDash = jump(true);
    // Second dash in the same jump (cooldown short): refused. After landing: works.
    at(3, 2, Math.PI / 2); g.player.setDashCooldown(0.1);
    run(1, [], ['jump']); run(5); const d0 = s.dashes; run(1, [], ['dash']); run(12); const d1 = s.dashes; run(1, [], ['dash']); run(3);
    o.air = { first: d1 - d0, second: s.dashes - d1, hud: document.getElementById('dashText').textContent, used: document.getElementById('dashBox').classList.contains('used') };
    let n = 0; while (!s.grounded && n < 200) { run(1); n++; }
    run(10); const d2 = s.dashes; run(1, [], ['dash']); o.air.afterLanding = s.dashes - d2;
    // 5. Ladder at (14,8), against the counter at (15,8): grab it and climb a little.
    // Dashing while pointing at it lets go and drops you (no dash); looking away
    // (-x), it lets go and dashes that way, using up your air dash.
    const grabLadder = () => { at(13, 8, Math.PI / 2); n = 0; while (!s.climbing && n < 120) { run(1, ['forward']); n++; } run(10, ['forward']); };
    grabLadder();
    let d3 = s.dashes; run(1, [], ['dash']); run(11);
    o.ladder = { climbing: !!s.climbing, dashed: s.dashes - d3 };
    grabLadder(); s.yaw = -Math.PI / 2; s.pitch = 0;
    a = flat(); d3 = s.dashes; run(1, [], ['dash']); const air = s.airDashes; run(11);
    o.ladderAway = { climbing: !!s.climbing, dashed: s.dashes - d3, airDashesLeft: air, dir: Math.sign(s.position[0] - a[0]), far: moved(a) > 3 };
    // 6. Wall at (11,4): dash at it from (8,4); it stops at the wall.
    at(8, 4, Math.PI / 2); run(40, [], ['dash']); o.wall = { x: +s.position[0].toFixed(2), wallFace: 22 - g.player.half[0] };
    // 7. Frosted (30% speed): a shorter dash.
    at(4, 6, Math.PI / 2); s.slows = { test: 0.3 }; a = flat(); run(12, [], ['dash']); o.frosted = moved(a); s.slows = {};
    // 8. Off a ledge: dash off the counter top, then fall; no second air dash.
    o.fovDuring = null;
    at(4, 6, Math.PI / 2); run(1, [], ['dash']); run(5); g.updateScope?.(0); o.fovDuring = +g.player.camera.fov.toFixed(3); run(40); o.fovAfter = +g.player.camera.fov.toFixed(3);
    return o;
  });
  expect(out).toEqual({
  "forward": {
    "moved": 5.35,
    "dir": [
      5.35,
      0
    ]
  },
  "hudRight": {
    "text": "1.4 s",
    "ready": false
  },
  "tooSoon": 0,
  "hudReady": {
    "text": "Ready",
    "ready": true
  },
  "after2s": 5.35,
  "strafeDash": {
    "moved": 5,
    "dir": [
      5,
      0
    ]
  },
  "strafeWalk": 0.95,
  "backDash": {
    "moved": 5,
    "dir": [
      5,
      0
    ]
  },
  "jumpPlain": 4.12,
  "jumpDash": 8.07,
  "air": {
    "first": 1,
    "second": 0,
    "hud": "Used",
    "used": true,
    "afterLanding": 1
  },
  "ladder": {
    "climbing": false,
    "dashed": 0
  },
  "ladderAway": {
    "climbing": false,
    "dashed": 1,
    "airDashesLeft": 0,
    "dir": -1,
    "far": true
  },
  "wall": {
    "x": 21.6,
    "wallFace": 21.6
  },
  "frosted": 1.5,
  "fovDuring": 1.32,
  "fovAfter": 1.2
});
});
