// Settings: rebinding keys (Esc cancels, taking a used key swaps), mouse
// sensitivity, saving across a reload, the controls hint, and Reset.
import { test, expect } from './helpers.js';

const keys = (p) => p.$$eval('#bindingList button', (bs) => Object.fromEntries(bs.map((b) => [b.dataset.action, b.textContent])));

test('rebind, swap, sensitivity, saved after reload, reset', async ({ game: p }) => {
  await p.click('#settingsBtn');
  expect(await keys(p)).toEqual({
    forward: 'W',
    back: 'S',
    left: 'A',
    right: 'D',
    jump: 'Space',
    shoot: 'Left Mouse',
    gun1: '1',
    gun2: '2',
    nextGun: 'Wheel down',
    prevGun: 'Wheel up',
    scope: 'Left Shift',
    reload: 'R',
    smack: 'F',
    dash: 'Tab',
    bomb: 'G',
    mainMenu: 'M',
    sandboxMenu: 'B',
  });
  await p.click('button[data-action=forward]');
  await expect(p.locator('button[data-action=forward]')).toHaveText('Press a key…');
  await p.keyboard.press('i');
  expect((await keys(p)).forward).toBe('I');
  await p.click('button[data-action=jump]');
  await p.keyboard.press('Escape');
  await expect(p.locator('#bindingMessage')).toHaveText('Cancelled.');
  expect((await keys(p)).jump).toBe('Space');
  await p.click('button[data-action=back]');
  await p.keyboard.press('i');
  await expect(p.locator('#bindingMessage')).toHaveText('Swapped with Move forward.');
  expect(await keys(p)).toMatchObject({ forward: 'S', back: 'I' });
  await p.click('button[data-action=forward]');
  await p.keyboard.press('i');
  expect(await keys(p)).toMatchObject({ forward: 'I', back: 'S' });
  await p.$eval('#sensitivity', (el) => {
    el.value = 2.5;
    el.dispatchEvent(new Event('input'));
  });
  await expect(p.locator('#sensitivityValue')).toHaveText('2.5×');
  // Saved across a reload; the hint uses the new key.
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#settingsBtn');
  expect(await keys(p)).toMatchObject({ forward: 'I', back: 'S' });
  await expect(p.locator('#sensitivityValue')).toHaveText('2.5×');
  await expect(p.locator('#controlsHint')).toContainText('IASD to move');
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('3dgb.settings.v1')).bindings.forward)).toBe('KeyI');
  // The new key moves you; W no longer does.
  await p.evaluate(() => window.game.input._setEnabled(true));
  await p.keyboard.down('w');
  expect(await p.evaluate(() => window.game.input.isDown('forward'))).toBe(false);
  await p.keyboard.up('w');
  await p.keyboard.down('i');
  expect(await p.evaluate(() => window.game.input.isDown('forward'))).toBe(true);
  await p.keyboard.up('i');
  await p.evaluate(() => window.game.input._setEnabled(false));
  // Reset puts everything back.
  await p.click('#resetBtn');
  expect(await keys(p)).toMatchObject({ forward: 'W', back: 'S' });
  await expect(p.locator('#sensitivityValue')).toHaveText('1.0×');
});
