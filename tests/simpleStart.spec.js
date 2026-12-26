// Step 31: the game starts on Graphics: Simple (plain shapes). Models stays in Settings.
import { test, expect, play, freezeSim } from './helpers.js';

test('a first visit starts on plain shapes, Settings lists Simple first, and Models still switches on', async ({ game: p }) => {
  // (The fixture starts every test with nothing saved: a first visit.)
  await p.click('#settingsBtn');
  await expect(p.locator('#graphicsMode')).toHaveValue('simple');
  await expect(p.locator('#graphicsMode option').first()).toHaveAttribute('value', 'simple');
  await expect(p.locator('#shadows')).toBeDisabled(); // Shadows need Models
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await freezeSim(p);
  const look = () =>
    p.evaluate(() => {
      const g = window.game;
      g.enemies.clear();
      const at = g.player.state.position;
      const e = g.enemies.spawn('moldyDough', [at[0] + 6, at[1] - g.player.half[1], at[2]], {});
      g.update(1 / 60);
      return { enemy: e.look, kitchen: g.lvl.built.look, textures: g.scene.textures.filter((t) => t.name.startsWith('kitchen_')).length };
    });
  expect(await look()).toEqual({ enemy: 'simple', kitchen: 'simple', textures: 0 });
  // Switch to Models: enemies change right away, and it's saved.
  await p.evaluate(() => {
    const s = document.getElementById('graphicsMode');
    s.value = 'models';
    s.dispatchEvent(new Event('change'));
  });
  expect((await look()).enemy).toBe('models');
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('3dgb.settings.v1')));
  expect(saved.graphics).toBe('models');
});

const load = async (p, saved) => {
  await p.evaluate((s) => localStorage.setItem('3dgb.settings.v1', JSON.stringify(s)), saved);
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#settingsBtn');
};

test('an old save (which wrote Models whenever any setting changed) starts on Simple once, keeping its other settings', async ({ game: p }) => {
  await load(p, { graphics: 'models', sensitivity: 1.7, showFps: true });
  await expect(p.locator('#graphicsMode')).toHaveValue('simple');
  await expect(p.locator('#showFps')).toBeChecked();
  const s = await p.evaluate(() => window.game && JSON.parse(localStorage.getItem('3dgb.settings.v1')));
  expect(s.sensitivity).toBe(1.7);
});

test('a Graphics choice picked since then is kept after a reload, and Reset to defaults goes back to Simple', async ({ game: p }) => {
  await p.click('#settingsBtn');
  await p.selectOption('#graphicsMode', 'models');
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#settingsBtn');
  await expect(p.locator('#graphicsMode')).toHaveValue('models');
  await p.click('#resetBtn');
  await expect(p.locator('#graphicsMode')).toHaveValue('simple');
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#settingsBtn');
  await expect(p.locator('#graphicsMode')).toHaveValue('simple');
});
