// Level Builder Help: the Help button opens short how-to pages, every topic
// has one, and Esc, Close or a click outside closes it.
import { test, expect, openBuilder } from './helpers.js';

test('Help opens, shows every topic, and closes', async ({ game: p }) => {
  await openBuilder(p);
  await p.click('#bNewBtn');
  await p.click('#bHelpBtn');
  await expect(p.locator('#bHelpBox')).toBeVisible();
  const topics = p.locator('#bHelpTopics button');
  expect(await topics.allTextContents()).toEqual([
    'Walls and floors', 'Heights', 'Ramps and stairs', 'Ladders', 'Toaster pads', 'Walls you launch over',
    'Walk-in fridges and freezers', 'Stoves and ovens', 'Hazards', 'Enemies', 'Doors', 'Locked doors and keys', 'Secret rooms',
    'Floating shelves and layers', 'Checkpoints', 'The recipe and the exit', 'Boss arenas', 'Snow, belts and cocoa spouts', 'Themes', 'Templates', 'Custom guns', 'Custom enemies',
    'Testing', 'Saving and downloading', 'Publishing',
  ]);
  for (let i = 0; i < (await topics.count()); i++) {
    const t = topics.nth(i);
    await t.click();
    await expect(p.locator('#bHelpTitle')).toHaveText((await t.textContent()) ?? '');
    await expect(t).toHaveClass(/active/);
    expect(((await p.locator('#bHelpPage').textContent()) ?? '').trim().length).toBeGreaterThan(80);
    expect(await p.locator('#bHelpPage').textContent()).not.toMatch(/undefined|NaN/);
  }
  // Numbers come from the config.
  await p.click('#bHelpTopics button:has-text("Doors")');
  await expect(p.locator('#bHelpPage')).toContainText('4 m away and closes 3 s');

  // Esc closes it, and the editor's keys wait while it's open.
  await p.keyboard.press('Escape');
  await expect(p.locator('#bHelpBox')).toBeHidden();
  await p.click('#bHelpBtn');
  await expect(p.locator('#bHelpTitle')).toHaveText('Doors'); // it opens where you left off
  await p.click('#bHelpClose');
  await expect(p.locator('#bHelpBox')).toBeHidden();
  await p.click('#bHelpBtn');
  await p.mouse.click(5, 400); // outside the page
  await expect(p.locator('#bHelpBox')).toBeHidden();
});
