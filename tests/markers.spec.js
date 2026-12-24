// Hit markers (white hit, red kill) and damage-direction markers. These read
// fades that run on real time, so a slow machine gets one retry.
import { test, expect, play, cell, aimAt, fireOnce } from './helpers.js';

test.describe.configure({ retries: 1 });

const marker = (p) =>
  p.evaluate(() => {
    const el = document.getElementById('hitMarker');
    return { opacity: +(+el.style.opacity).toFixed(2), kill: el.classList.contains('kill') };
  });

test('hit markers: white on a hit, red on the kill, none on a miss', async ({ game: p }) => {
  await play(p);
  await p.evaluate(
    ([pp, d]) => {
      const g = window.game;
      g.enemies.clear();
      g.player.reset(pp, Math.PI / 2);
      const e = g.enemies.spawn('moldyDough', d, { id: 'x' });
      e.cfg = { ...e.cfg, speed: 0, damage: 0 };
      const out = [];
      const orig = g.hud.hitMarker;
      g.hud.hitMarker = (k) => {
        out.push(k ? 'kill' : 'hit');
        orig(k);
      };
      window.__marks = out;
    },
    [cell(5, 11), cell(13, 11)],
  );
  // A miss (aimed at the floor): no marker.
  await p.evaluate(() => {
    window.game.player.state.pitch = -0.3;
  });
  await fireOnce(p);
  await p.waitForTimeout(100);
  expect(await marker(p)).toEqual({ opacity: 0, kill: false });
  expect(await p.evaluate(() => window.game.enemies.list[0].health)).toBe(70);
  await p.waitForTimeout(400);
  // Hits until it dies: white, white, red.
  for (let i = 0; i < 4 && (await p.evaluate(() => window.game.enemies.list.length)); i++) {
    await aimAt(p, 'x');
    await fireOnce(p);
    await p.waitForTimeout(400);
  }
  expect(await p.evaluate(() => window.__marks)).toEqual(['hit', 'hit', 'kill']);
  expect((await marker(p)).kill).toBe(true);
});

test('a hit marker shows, then fades out', async ({ game: p }) => {
  await play(p);
  await p.evaluate(
    ([pp, d]) => {
      const g = window.game;
      g.enemies.clear();
      g.player.reset(pp, Math.PI / 2);
      const e = g.enemies.spawn('moldyDough', d, { id: 'x' });
      e.cfg = { ...e.cfg, speed: 0, damage: 0 };
    },
    [cell(5, 11), cell(13, 11)],
  );
  // Fire one shot through the game's own input (a headless mouse click can be eaten by mouse lock).
  await aimAt(p, 'x');
  // Record every opacity the marker gets. (It is at full strength for just one
  // frame, and a frame on a busy machine can outlast the 0.15 s marker, so
  // polling could miss it.)
  await p.evaluate(() => {
    const el = document.getElementById('hitMarker');
    window.__maxOpacity = 0;
    new MutationObserver(() => {
      window.__maxOpacity = Math.max(window.__maxOpacity, +el.style.opacity);
    }).observe(el, { attributes: true, attributeFilter: ['style'] });
  });
  await fireOnce(p);
  // It shows (white), then fades out (hitMarkerTime is 0.15 s).
  await p.waitForFunction(() => window.__maxOpacity > 0.5, null, { timeout: 3000 });
  expect((await marker(p)).kill).toBe(false);
  await p.waitForFunction(() => +document.getElementById('hitMarker').style.opacity === 0, null, { timeout: 3000 });
  expect(await p.evaluate(() => window.game.enemies.list[0].health)).toBeLessThan(70);
});

test('damage markers point to where the hit came from', async ({ game: p }) => {
  await play(p);
  // (The game runs in real time here: clear Level 1's enemies first, so the
  // Cinnamon Swirl near the start can't whip you while the test waits.)
  await p.evaluate(() => window.game.enemies.clear());
  const dmg = () =>
    p.evaluate(() =>
      [...document.querySelectorAll('.damage-marker')]
        .filter((m) => +m.style.opacity > 0.05)
        .map((m) => {
          const t = /translate\(([-\d.e]+)px, ([-\d.e]+)px\)/.exec(m.style.transform);
          return [Math.sign(Math.round(+t[1])) || 0, Math.sign(Math.round(+t[2])) || 0];
        }),
    );
  const hitFrom = async (dx, dz) => {
    await p.waitForTimeout(1100); // older markers fade
    await p.evaluate(
      ([dx, dz]) => {
        const g = window.game;
        g.enemies.clear();
        g.player.reset([10, 0, -23], 0);
        g.run.health = 100;
        const pp = g.player.state.position;
        g.damagePlayer(1, [pp[0] + dx, pp[1], pp[2] + dz]);
      },
      [dx, dz],
    );
    await p.waitForTimeout(60);
    return dmg();
  };
  // Facing +z: right is +x, behind is -z. (x right, y down on screen.)
  expect(await hitFrom(5, 0)).toEqual([[1, 0]]);
  expect(await hitFrom(0, -5)).toEqual([[0, 1]]);
  expect(await hitFrom(-5, 0)).toEqual([[-1, 0]]);
  // A real crumb from a spitter on your left.
  await p.waitForTimeout(1100);
  await p.evaluate(
    ([pp, s]) => {
      const g = window.game;
      g.enemies.clear();
      g.player.reset(pp, 0);
      g.run.health = 100;
      g.enemies.spawn('crumbSpitter', s, { id: 's', awake: true });
      const e = g.enemies.list[0];
      e.cfg = { ...e.cfg, speed: 0 };
      e.fireTimer = 0;
    },
    [cell(14, 23), cell(9, 23)],
  );
  await p.waitForFunction(() => window.game.run.health < 100, null, { timeout: 5000 });
  await p.waitForTimeout(50);
  expect(await dmg()).toEqual([[-1, 0]]);
});
