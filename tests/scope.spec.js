// The scope: every gun zooms, the sniper zooms 4x with an overlay and slower
// look; switching guns, dying and pausing un-scope; Hold or Toggle mode;
// rebinding it in Settings. The real-key parts run in real time, so this
// file gets one retry.
import { test, expect, play, freezeSim, menuClick, startClick } from './helpers.js';

test.describe.configure({ retries: 1 });

const ALL = ['pistol', 'shotgun', 'whisk', 'baguette', 'frosting', 'sniper', 'cutter', 'zapper', 'chili', 'croissant', 'gumdrop', 'mortar'];

async function withGuns(p, guns, loadout) {
  await p.evaluate(([guns, loadout]) => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns, loadout })), [guns, loadout]);
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
}
async function playWith(p, name) {
  await play(p);
  if (await p.isVisible('#loadoutPanel')) await startClick(p, `#loadoutList button:has-text("${name}")`);
  await expect.poll(() => p.evaluate(() => window.game.run.screen)).toBe(null);
  // (Mouse lock comes and goes headless: turn input on directly.)
  await p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
    window.game.input._setEnabled(true);
  });
}
const state = (p) =>
  p.evaluate(() => {
    const g = window.game;
    return { k: +g.scope.k.toFixed(2), zoom: +g.scope.zoom.toFixed(2), fov: +g.player.camera.fov.toFixed(3), look: +g.player.state.lookScale.toFixed(3), overlay: !document.getElementById('scopeOverlay').hidden, gunShown: g.scene.getTransformNodeByName('gun_' + g.guns.active.id).isEnabled() };
  });

test('holding Left Shift scopes the sniper', async ({ game: p }) => {
  await withGuns(p, ALL, 'sniper');
  await menuClick(p, '#settingsBtn');
  await expect(p.locator('.binding:has(button[data-action=scope])')).toHaveText('Scope (zoom)Left Shift');
  expect(await p.inputValue('#scopeMode')).toBe('hold');
  await expect(p.locator('#controlsHint')).toContainText('Left Shift to scope');
  await p.click('#backBtn');
  await playWith(p, 'Piping Bag Sniper');
  await p.evaluate(() => window.game.guns.select(1));
  const hip = { k: 0, zoom: 1, fov: 1.2, look: 1, overlay: false, gunShown: true };
  await expect.poll(() => state(p)).toEqual(hip);
  await p.keyboard.down('ShiftLeft');
  await expect.poll(() => state(p)).toEqual({ k: 1, zoom: 4, fov: 0.3, look: 0.25, overlay: true, gunShown: false });
  await p.keyboard.up('ShiftLeft');
  await expect.poll(() => state(p)).toEqual(hip);
});

test('zoom per gun; switching, dying and Toggle mode', async ({ game: p }) => {
  await withGuns(p, ALL, 'sniper');
  await playWith(p, 'Piping Bag Sniper');
  await freezeSim(p);
  await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    g.crumbs.clear();
    g.run.health = 1e9;
  });
  const ev = (f, a) => p.evaluate(f, a);
  const out = {};
  out.zooms = await ev(() => {
    const g = window.game; const res = {};
    for (const id of ['shotgun', 'whisk', 'baguette', 'frosting', 'sniper', 'cutter', 'zapper', 'chili', 'croissant', 'gumdrop', 'mortar']) {
      g.guns.equip(id); g.__held = new Set(); for (let i = 0; i < 30; i++) g.update(1 / 60);
      res.pistol = res.pistol ?? null;
      g.__held = new Set(['scope']); for (let i = 0; i < 20; i++) g.update(1 / 60);
      const pistolZoom = g.scope.zoom; // slot 0 is the pistol
      g.__held = new Set(); for (let i = 0; i < 20; i++) g.update(1 / 60);
      g.guns.select(1); for (let i = 0; i < 20; i++) g.update(1 / 60);
      g.__held = new Set(['scope']); for (let i = 0; i < 20; i++) g.update(1 / 60);
      res[id] = +g.scope.zoom.toFixed(2); res.pistol = +pistolZoom.toFixed(2);
      g.__held = new Set(); for (let i = 0; i < 20; i++) g.update(1 / 60);
    }
    return res;
  });
  // Switching guns while holding un-scopes, and stays off until you let go.
  out.switch = await ev(() => {
    const g = window.game; g.guns.equip('sniper'); g.guns.select(1);
    g.__held = new Set(['scope']); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const before = g.scope.k;
    g.__press.add('gun1'); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const afterSwitch = g.scope.k;
    g.__held = new Set(); g.update(1 / 60); g.__held = new Set(['scope']); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const rePressed = g.scope.k; g.__held = new Set(); for (let i = 0; i < 20; i++) g.update(1 / 60);
    return { before, afterSwitch, rePressed };
  });
  // Death un-scopes; respawn starts unscoped.
  out.death = await ev(() => {
    const g = window.game; g.__held = new Set(['scope']); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const before = g.scope.k; g.run.health = 1; g.damagePlayer(1e9); g.update(1 / 60);
    return { before, onDeath: g.scope.k, fov: +g.player.camera.fov.toFixed(2), overlay: !document.getElementById('scopeOverlay').hidden };
  });
  expect(out).toEqual({
    zooms: { pistol: 1.5, shotgun: 1.25, whisk: 1.5, baguette: 1.5, frosting: 1.25, sniper: 4, cutter: 1.5, zapper: 1.5, chili: 1.5, croissant: 1.5, gumdrop: 1.5, mortar: 1.5 },
    switch: { before: 1, afterSwitch: 0, rePressed: 1 },
    death: { before: 1, onDeath: 0, fov: 1.2, overlay: false },
  });
  // Try Again starts unscoped.
  await p.evaluate(() => {
    const g = window.game;
    g.__held = new Set();
    g.engine.runRenderLoop(() => {
      g.update(g.engine.getDeltaTime() / 1000);
      g.scene.render();
    });
  });
  await startClick(p, '#tryAgainBtn');
  if (await p.isVisible('#loadoutPanel')) await startClick(p, '#loadoutList button:has-text("Piping Bag Sniper")');
  await expect.poll(() => p.evaluate(() => [window.game.run.screen, window.game.scope.k])).toEqual([null, 0]);
  await freezeSim(p);
  await ev(() => { const g = window.game; g.enemies.clear(); g.crumbs.clear(); g.run.health = 1e9; });
  // Toggle mode through the Settings select
  await ev(() => { const s = document.getElementById('scopeMode'); s.value = 'toggle'; s.dispatchEvent(new Event('change')); });
  out.savedMode = await ev(() => JSON.parse(localStorage.getItem('3dgb.settings.v1')).scopeMode);
  out.toggle = await ev(() => {
    const g = window.game; for (let i = 0; i < 5; i++) g.update(1 / 60);
    g.__press.add('scope'); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const on = g.scope.k; for (let i = 0; i < 40; i++) g.update(1 / 60);
    const stillOn = g.scope.k;
    g.__press.add('scope'); for (let i = 0; i < 20; i++) g.update(1 / 60);
    return { on, stillOnAfterLetGo: stillOn, off: g.scope.k };
  });
  // Sensitivity: the same mouse move turns 4x less with the sniper scoped.
  out.look = await ev(() => {
    const g = window.game; g.guns.equip('sniper'); g.guns.select(1); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const turn = () => { let d = 50; g.input.takeMouseDelta = () => { const r = { x: d, y: 0 }; d = 0; return r; }; const y0 = g.player.state.yaw; g.update(1 / 60); g.input.takeMouseDelta = () => ({ x: 0, y: 0 }); return g.player.state.yaw - y0; };
    const hip = turn(); g.__press.add('scope'); for (let i = 0; i < 20; i++) g.update(1 / 60);
    const scoped = turn(); g.__press.add('scope'); for (let i = 0; i < 20; i++) g.update(1 / 60);
    return { ratio: +(hip / scoped).toFixed(2) };
  });
  expect(out).toMatchObject({ savedMode: 'toggle', toggle: { on: 1, stillOnAfterLetGo: 1, off: 0 }, look: { ratio: 4 } });
});

test('rebinding the scope to Z, and pausing un-scopes', async ({ game: p }) => {
  await withGuns(p, ['pistol', 'whisk'], 'whisk');
  await menuClick(p, '#settingsBtn');
  await p.click('button[data-action=scope]');
  await p.keyboard.press('KeyZ');
  await expect(p.locator('button[data-action=scope]')).toHaveText('Z');
  await p.click('#backBtn');
  await playWith(p, 'Whisk Blaster');
  await p.keyboard.down('ShiftLeft');
  await p.waitForTimeout(300);
  expect(await p.evaluate(() => window.game.scope.zoom)).toBe(1);
  await p.keyboard.up('ShiftLeft');
  await p.keyboard.down('KeyZ');
  await expect.poll(() => p.evaluate(() => +window.game.scope.zoom.toFixed(2))).toBe(1.5);
  await p.evaluate(() => document.exitPointerLock());
  await expect(p.locator('#startPanel')).toBeVisible();
  await expect.poll(() => p.evaluate(() => [window.game.scope.k, +window.game.player.camera.fov.toFixed(2)])).toEqual([0, 1.2]);
  await p.keyboard.up('KeyZ');
});
