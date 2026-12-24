// The rolling pin smack: its numbers come from the config, it works with both
// guns empty, a shield and walls block it, it cracks and opens secret walls,
// it hurts the boss, it bumps pressure cookers
// without setting them off, its key, and its shop upgrade.
// Stepped by hand, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, play, freezeSim, menuClick, setCustomLevels, openCustom } from './helpers.js';
import { CONFIG } from '../src/config.js';

const SM = CONFIG.smack;
const ARENA = fs.readFileSync(new URL('./maps/arena.txt', import.meta.url), 'utf8');
const KEYS = fs.readFileSync(new URL('./maps/keys.txt', import.meta.url), 'utf8');

// Shared helpers, put into each page's evaluate.
const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const setup = (pos, yaw = 0) => { g.run.screen = null; g.enemies.clear(); g.crumbs.clear(); g.run.health = 1000; g.run.armor = 0; g.player.reset(pos, yaw); step(60); }; // (60 steps: the smack's cooldown is over)
  const aimAt = (pos) => { const a = g.player.aim().origin; const d = pos.map((v, i) => v - a[i]); g.player.state.yaw = Math.atan2(d[0], d[2]); g.player.state.pitch = -Math.atan2(d[1], Math.hypot(d[0], d[2])); };
  // A still, harmless dough with lots of health.
  const dough = (pos, type = 'moldyDough') => { const e = g.enemies.spawn(type, pos, { awake: false }); e.cfg = { ...e.cfg, speed: 0, damage: 0 }; e.health = 1000; return e; };
  const smack = (n = 20) => { g.__press.add('smack'); step(n); };
`;

async function inLevel(p, name, text) {
  await setCustomLevels(p, [{ id: 'smacktest', text }]);
  await openCustom(p, name);
  await freezeSim(p);
}

test('the numbers come from the config; it works with both guns empty; not from a menu; a shield lets 20% through', async ({ game: p }) => {
  await inLevel(p, 'Enemy Arena', ARENA);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    // 1.5 m away: one smack does ${SM.damage}; another before the ${SM.cooldown} s cooldown does nothing.
    setup(cc(10, 10), 0);
    let e = dough([21, 0, -21 + 1.5 + 0.45]);
    aimAt(e.pos);
    smack(10); out.first = 1000 - e.health;
    smack(10); out.tooSoon = 1000 - e.health;
    step(40); smack(10); out.afterCooldown = 1000 - e.health; // 1 s after the first
    // Reach: ${SM.range} m from your eyes, along your aim. A dough's front 1.7 m out (aimed at its
    // middle, about 1.9 m along the aim) is hit; 2.1 m out isn't.
    const reach = (front) => { setup(cc(10, 10), 0); const d = dough([21, 0, -21]); d.pos[2] = -21 + front + d.half[2]; aimAt(d.pos); smack(); return 1000 - d.health; };
    out.at17 = reach(1.7);
    out.at21 = reach(2.1);
    // Both guns empty: still smacks.
    setup(cc(10, 10), 0);
    g.guns.equip(['shotgun', 'whisk']);
    for (const c of g.guns.carried) { c.mag = 0; c.reserve = 0; }
    e = dough([21, 0, -21 + 1.5]);
    aimAt(e.pos); smack();
    out.bothEmpty = 1000 - e.health;
    // A menu is up (the death screen): nothing.
    setup(cc(10, 10), 0);
    e = dough([21, 0, -21 + 1.5]);
    aimAt(e.pos);
    g.run.screen = 'dead'; smack(); g.run.screen = null;
    out.fromMenu = 1000 - e.health;
    // A Waffle Guard facing you: its shield lets ${CONFIG.waffleGuard.shieldShare * 100}% through; from behind, all of it.
    const guard = (yaw) => { setup(cc(10, 10), 0); const w = dough(cc(10, 9), 'waffleGuard'); w.yaw = yaw; aimAt(w.pos); g.__press.add('smack'); for (let i = 0; i < 20; i++) { w.yaw = yaw; w.windup = 0; step(); } return +(1000 - w.health).toFixed(2); };
    out.shieldFront = guard(Math.PI);
    out.shieldBack = guard(0);
    return out;
  })()`);
  expect(r).toEqual({
    first: SM.damage,
    tooSoon: SM.damage,
    afterCooldown: SM.damage * 2,
    at17: SM.damage,
    at21: 0,
    bothEmpty: SM.damage,
    fromMenu: 0,
    shieldFront: SM.damage * CONFIG.waffleGuard.shieldShare, // 7
    shieldBack: SM.damage,
  });
});

test('walls and closed doors block it', async ({ game: p }) => {
  await inLevel(p, 'Key Test', KEYS);
  const r = await p.evaluate(`(() => { ${H}
    // A big dough whose box starts 1.8 m from your eyes: open floor, then behind the
    // locked red door (column 9, row 2), then behind the wall (column 9, row 1).
    const behind = (px, row, ex) => {
      setup([px, 0, cc(0, row)[2]], Math.PI / 2);
      const e = dough([ex, 0, cc(0, row)[2]]);
      e.half = [1.5, e.half[1], 1.5];
      aimAt(e.pos); smack();
      return 1000 - e.health;
    };
    return { open: behind(11.7, 2, 15), door: behind(17.7, 2, 21), wall: behind(17.7, 1, 21) };
  })()`);
  expect(r).toEqual({ open: SM.damage, door: 0, wall: 0 });
});

test('it cracks, then opens, a secret wall; the boss takes it; it never sets off a pressure cooker', async ({ game: p }) => {
  await play(p);
  await freezeSim(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    // Level 1's secret wall (column 39, row 6, on the 6 m counter), smacked from right in front of it.
    g.startLevel(0); g.enemies.clear();
    const smackWall = () => { g.player.reset([77, 6, cc(38, 6)[2]], Math.PI / 2); g.player.state.pitch = 0; step(2); smack(60); };
    smackWall();
    out.first = g.secrets.list.map((x) => x.cracked + ':' + x.open).join(' ');
    smackWall();
    out.second = g.secrets.list.map((x) => x.cracked + ':' + x.open).join(' ');
    // Level 3's boss, once its fight is on: each smack does the smack's damage.
    g.startLevel(2); g.enemies.clear(); g.run.health = 1e6; g.run.maxHealth = 1e6;
    const B = () => g.boss.boss;
    const nextTo = () => { const b = B(); g.player.reset([b.pos[0] - b.half[0] - 1, b.pos[1] - b.half[1], b.pos[2]], Math.PI / 2); g.player.state.pitch = 0.2; g.enemies.clear(); step(1); };
    const h0 = B().health;
    nextTo(); B().state = 'fight'; smack(60);
    out.boss1 = h0 - B().health;
    nextTo(); smack(60);
    out.boss2 = h0 - B().health;
    // A pressure cooker 1 m ahead: the pin bumps it like a wall; it doesn't blow up.
    let found = null;
    for (let i = 0; i < 6 && !found; i++) { g.startLevel(i); if (g.lvl.built.cookers.length) found = g.lvl.built.cookers[0]; }
    g.enemies.clear(); g.run.health = 100;
    const c = found.center;
    g.player.reset([c[0], c[1] - 0.5, c[2] - 1.6], 0); step(2);
    aimAt(c); smack(60);
    out.cooker = { alive: found.alive, health: g.run.health };
    return out;
  })()`);
  expect(r).toEqual({
    first: 'true:false',
    second: 'true:true',
    boss1: SM.damage,
    boss2: SM.damage * 2,
    cooker: { alive: true, health: 100 },
  });
});

test('its key: F by default, and with F already used it starts unbound and says so', async ({ game: p }) => {
  await p.click('#settingsBtn');
  await expect(p.locator('button[data-action=smack]')).toHaveText('F');
  await p.click('#backBtn');
  // An old save that put Reload on F: Reload keeps it, the smack has no key.
  await p.evaluate(() => localStorage.setItem('3dgb.settings.v1', JSON.stringify({ bindings: { reload: 'KeyF' } })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#settingsBtn');
  await expect(p.locator('button[data-action=reload]')).toHaveText('F');
  await expect(p.locator('button[data-action=smack]')).toHaveText('Unbound');
  await p.click('#backBtn');
  await play(p);
  await freezeSim(p);
  await p.evaluate(() => {
    const g = window.game;
    g.enemies.clear();
    for (let i = 0; i < 60 * 4; i++) g.update(1 / 60);
  });
  await expect(p.locator('#smackText')).toHaveText('Set a key in Settings');
  await expect(p.locator('#waveBanner')).toHaveText('Smack has no key: set one in Settings');
});

test('the Rolling Pin upgrade: 3 levels in the shop, its numbers, and Reset Progress', async ({ game: p }) => {
  // Each level: +15% damage and +15% smacks a second. damage = 35 × (1 + 0.15 × level), cooldown = 0.8 / (1 + 0.15 × level).
  const want = [
    [35, 0.8],
    [40.25, 0.7],
    [45.5, 0.62],
    [50.75, 0.55],
  ];
  for (let lvl = 0; lvl <= 3; lvl++) {
    const [d, cd] = want[lvl];
    expect(+(SM.damage * (1 + SM.upgrade.damageStep * lvl)).toFixed(2)).toBe(d);
    expect(+(SM.cooldown / (1 + SM.upgrade.speedStep * lvl)).toFixed(2)).toBe(cd);
  }
  // Buy all 3 levels on the death screen's shop: 20 + 40 + 70 = 130 coins.
  await p.evaluate(() => localStorage.setItem('doughm.coins.v1', '200'));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await p.evaluate(() => window.game.damagePlayer(1e9));
  await menuClick(p, '#shopBtn');
  await menuClick(p, '.tab[data-tab=upgrades]');
  const row = p.locator('.shop-item:has(button[data-item="smack"])');
  await expect(row).toContainText('Level 0/3 · smack for 35 every 0.80 s');
  for (const left of ['180', '140', '70']) {
    await p.click('button[data-item="smack"]');
    await expect(p.locator('#shopCoins')).toHaveText(left);
  }
  await expect(p.locator('button[data-item="smack"]')).toBeDisabled();
  await expect(row).toContainText('Level 3/3 · smack for 50.8 every 0.55 s');
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1')).smack)).toBe(3);
  // In the game: a level 3 smack does 50.75.
  await menuClick(p, '#shopBackBtn');
  await p.evaluate(() => window.game.respawn());
  await freezeSim(p);
  const dealt = await p.evaluate(`(() => { ${H}
    setup(cc(4, 23), Math.PI / 2);
    const e = dough([cc(4, 23)[0] + 1.5, 0, cc(4, 23)[2]]);
    aimAt(e.pos); smack();
    return 1000 - e.health;
  })()`);
  expect(dealt).toBe(50.75);
  // Reset Progress puts it back to level 0.
  await p.evaluate(() => window.game.resetProgress());
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('doughm.shop.v1') || '{}').smack ?? 0)).toBe(0);
});
