// Shared test helpers. Tests drive the game through window.game (a test
// handle the game sets up) and step it by hand at a fixed 1/60 s, so most
// results don't depend on how fast the machine is.
import { test as base, expect } from '@playwright/test';

export { expect };

/** The middle of map cell (col, row), at floor level. */
export const cell = (col, row) => [(col + 0.5) * 2, 0, -(row + 0.5) * 2];

/**
 * `game`: a page with the game loaded from a clean save. Page errors and
 * console errors are collected in `errors` and the test fails if there are any.
 */
export const test = base.extend({
  errors: async ({}, use) => {
    await use([]);
  },
  game: async ({ page, errors }, use) => {
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      // (The dev favicon 404 isn't a game error.)
      if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text());
    });
    await page.goto('./');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.game?.update);
    await page.waitForTimeout(500);
    await use(page);
    expect(errors, 'page errors').toEqual([]);
  },
});

/**
 * Start in Graphics: Models (the game starts on Simple since Step 31) by saving it and reloading,
 * for tests of the models, textures and shadows.
 */
export async function useModels(p) {
  await p.evaluate(() => localStorage.setItem('3dgb.settings.v1', JSON.stringify({ graphics: 'models', graphicsPicked: true })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.waitForTimeout(500); // (the same settle time as the fixture)
}

/** Press Play. Headless mouse-lock sends fake mouse moves, so mouse look is turned off. */
export async function play(p) {
  await p.click('#playBtn');
  // Owning 3 or more guns, Play opens the gun pick first: start with the saved pick.
  await startSettled(p, { pickCounts: true });
  if (await p.isVisible('#loadoutPanel')) {
    await p.click('#loadoutStartBtn');
    await startSettled(p);
  }
  await p.evaluate(() => {
    window.game.input.takeMouseDelta = () => ({ x: 0, y: 0 });
  });
}

/** Stop the render loop and take over the keys: from now on only sim() moves the game. */
export function freezeSim(p) {
  return p.evaluate(() => {
    const g = window.game;
    g.engine.stopRenderLoop();
    g.__held = new Set();
    g.__press = new Set();
    // The game only runs while input is on, and the browser's mouse-lock
    // event switches it on or off whenever it arrives. A late one (from the
    // Play click) could switch it off partway through a test and drop steps,
    // so once a test has taken over, the game always sees input as on.
    // (The menu still reacts to the lock events as usual.)
    g.input._setEnabled?.(true);
    Object.defineProperty(g.input, 'enabled', { get: () => true, configurable: true });
    g.input.isDown = (a) => g.__held.has(a);
    g.input.pressed = (a) => {
      if (g.__press.has(a)) {
        g.__press.delete(a);
        return true;
      }
      return false;
    };
  });
}

/** Play `steps` fixed steps holding the actions in `held` (and pressing those in `press` once). Keys are let go after. */
export function sim(p, steps, held = [], press = []) {
  return p.evaluate(
    ([n, held, press]) => {
      const g = window.game;
      g.__held = new Set(held);
      for (const a of press) g.__press.add(a);
      let maxFeet = -1e9;
      for (let i = 0; i < n; i++) {
        g.update(1 / 60);
        maxFeet = Math.max(maxFeet, g.player.feetY);
      }
      g.__held = new Set();
      const s = g.player.state;
      return { pos: s.position.map((v) => +v.toFixed(2)), feet: +g.player.feetY.toFixed(2), maxFeet: +maxFeet.toFixed(2), grounded: s.grounded, climbing: !!s.climbing };
    },
    [steps, held, press],
  );
}

/** Draw one frame (for screenshots or anything that reads the screen). */
export const render = (p) => p.evaluate(() => window.game.scene.render());

/** Point the player's aim at an enemy (by id, or the first one). */
export function aimAt(p, id) {
  return p.evaluate((id) => {
    const g = window.game;
    const e = g.enemies.list.find((x) => x.id === id) || g.enemies.list[0];
    const a = g.player.aim();
    const dx = e.pos[0] - a.origin[0];
    const dy = e.pos[1] - a.origin[1];
    const dz = e.pos[2] - a.origin[2];
    g.player.state.yaw = Math.atan2(dx, dz);
    g.player.state.pitch = -Math.atan2(dy, Math.hypot(dx, dz));
  }, id);
}

/** A real mouse click (fires the gun). */
export async function click(p) {
  await p.mouse.down();
  await p.waitForTimeout(40);
  await p.mouse.up();
}

/** Start main level `index` (0 = Level 1) and wait for it to load. */
export async function startLevel(p, index) {
  await p.evaluate((i) => window.game.startLevel(i), index);
  await p.waitForTimeout(300);
}

/** Save custom levels ({id, text}) in the browser and reload so the Level Builder lists them. */
export async function setCustomLevels(p, levels) {
  await p.evaluate((list) => localStorage.setItem('doughm.customLevels.v1', JSON.stringify(list.map((l) => ({ ...l, updated: Date.now() })))), levels);
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.waitForTimeout(500);
}

/** Open the Level Builder and press Play (or Edit) on the custom level named `name`. */
export async function openCustom(p, name, button = 'Play') {
  await openBuilder(p);
  await p.waitForTimeout(300);
  await p.click(`#bMyList .b-row:has-text("${name}") button:has-text("${button}")`);
  await p.waitForTimeout(button === 'Play' ? 700 : 1500);
}

/**
 * Fire one shot through the game's own input, with the game running in real
 * time (a headless mouse click can be eaten by mouse lock).
 */
export function fireOnce(p) {
  return p.evaluate(() => {
    const inp = window.game.input;
    inp.__realPressed ??= inp.pressed.bind(inp);
    let fire = true;
    inp.pressed = (a) => (a === 'shoot' && fire ? !(fire = false) : inp.__realPressed(a));
  });
}

/**
 * Click a menu button once the mouse is free. When a level ends or you die,
 * the game shows its screen and then releases the mouse, which lands a moment
 * later. Until it does, clicks go to the locked game view, not the button,
 * and the late release can re-show the screen's own panel over the gun pick.
 * On a slow machine a quick test click can land in that gap.
 */
export async function menuClick(p, selector) {
  await expect.poll(() => p.evaluate(() => document.pointerLockElement === null && !document.getElementById('menu').classList.contains('hidden'))).toBe(true);
  await expect(p.locator(selector)).toBeVisible();
  await p.click(selector);
}

/**
 * Send real key or wheel events to the game's own input handlers, then step
 * the game by hand. This tests the real controls without waiting on frames
 * from a busy machine (a Playwright key press or wheel waits for the page to
 * draw, which can take very long on a slow test machine). Stops the render
 * loop; events are like { key: 'Digit2' } or { wheel: 100 }.
 */
export function sendInput(p, events, steps = 20) {
  return p.evaluate(
    ([events, steps]) => {
      const g = window.game;
      g.engine.stopRenderLoop();
      g.input._setEnabled(true);
      for (const e of events) {
        if (e.key) {
          window.dispatchEvent(new KeyboardEvent('keydown', { code: e.key, bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keyup', { code: e.key, bubbles: true }));
        }
        if (e.wheel) window.dispatchEvent(new WheelEvent('wheel', { deltaY: e.wheel, bubbles: true, cancelable: true }));
        for (let i = 0; i < steps; i++) g.update(1 / 60);
      }
      return g.guns.active.id;
    },
    [events, steps],
  );
}

/**
 * Wait until a click that starts play has settled: the mouse is locked, the
 * browser refused the lock (the "Click again to play" hint), or a gun pick
 * opened first. On a slow machine the lock can land late; if a test moved on
 * (say, straight to finishing the level) before it did, the game's release
 * would come too early to count and the late lock would land in the middle
 * of the next menu.
 */
export async function startSettled(p, { pickCounts = false } = {}) {
  await expect
    .poll(() =>
      p.evaluate((pickCounts) => {
        const shown = (id) => {
          const el = document.getElementById(id);
          return !!el && !el.hidden && el.offsetParent !== null;
        };
        // Locked counts once the game has seen the lock too (its event can land a moment later).
        return (document.pointerLockElement !== null && window.game.input.enabled) || shown('lockHint') || (pickCounts && shown('loadoutPanel'));
      }, pickCounts),
    )
    .toBe(true);
}

/**
 * menuClick for a button that can start play (Next Level, Try Again, the gun
 * pick's Start), then wait for it to settle. (Next Level and the like open the
 * gun pick first when you own 3 or more guns; that counts as settled.)
 */
export async function startClick(p, selector) {
  await menuClick(p, selector);
  await startSettled(p, { pickCounts: !selector.includes('#loadoutStartBtn') });
}

/**
 * Open the Level Builder from the Main Menu. (In the middle of a level its
 * button is hidden; then this leaves the level the way the button does.)
 */
export async function openBuilder(p) {
  if (await p.isVisible('#mainBuilderBtn')) await p.click('#mainBuilderBtn');
  else await p.evaluate(() => { window.game.leaveCustom(); window.game.builder.openMenu(); });
}
