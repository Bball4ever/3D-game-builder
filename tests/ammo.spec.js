// Ammo pickups with 2 guns: the gun in hand gets it first, then the other one
// (the pistol, the Croissant and a full gun pass it on); a tin neither can use
// stays put; map ammo grows back and is all back every life; a Secret Stash's
// tin fills both guns. Stepped by hand, so the numbers are exact.
import { test, expect, play, freezeSim } from './helpers.js';
import { CONFIG } from '../src/config.js';

const SHARE = CONFIG.ammoPickup.share;
const REGROW = CONFIG.ammoPickup.regrow;

async function setUp(p) {
  await p.evaluate(() => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'shotgun', 'whisk', 'croissant'], loadout: ['shotgun', 'whisk'] })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await play(p);
  await freezeSim(p);
}

// Shared helpers, put into each page's evaluate.
const H = `
  const g = window.game;
  const cc = (c, r) => [(c + .5) * 2, 0, -(r + .5) * 2];
  const step = (n = 1) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
  const calm = () => { g.enemies.clear(); g.crumbs.clear(); g.run.health = g.run.maxHealth = 1e6; };
  const tins = (kind = 'ammo') => g.pickups.live.filter((x) => x.kind === kind);
  // A tin in the start room, ready to take; stand on it for half a second.
  const tin = (kind = 'ammo') => { g.pickups.spawn(kind, [cc(6, 23)[0], 0.3, cc(6, 23)[2]], { pop: false }); };
  const standOnTin = () => { g.player.reset([cc(6, 23)[0], 0, cc(6, 23)[2]], 0); step(30); };
  const away = () => { g.player.reset(cc(3, 23), 0); step(2); };
  const gun = (i) => g.guns.carried[i];
  const banner = () => document.getElementById('waveBanner').textContent;
`;

test('the gun in hand gets it first, then the other gun; a tin neither can use stays put', async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    calm();
    g.pickups.clear();
    // Shotgun in hand, both short: the shotgun gets a third of its 22.
    away(); g.guns.select(0); step(30);
    gun(0).reserve = 5; gun(1).reserve = 10;
    tin(); standOnTin();
    out.inHand = [gun(0).reserve, gun(1).reserve, tins().length, banner()];
    // Shotgun full: the whisk gets a third of its 110.
    away(); gun(0).reserve = gun(0).stats.reserve;
    tin(); standOnTin();
    out.otherGun = [gun(0).reserve, gun(1).reserve, tins().length, banner()];
    // Both full: the tin stays on the floor.
    away(); gun(1).reserve = gun(1).stats.reserve;
    tin(); standOnTin();
    out.bothFull = tins().length;
    g.pickups.clear();
    // Two tins at once with room for just one: the second stays.
    away(); gun(0).reserve = gun(0).stats.reserve - 2;
    tin(); tin(); standOnTin();
    out.twoAtOnce = [gun(0).reserve, tins().length];
    g.pickups.clear();
    // The Croissant in hand passes it on to the shotgun; the pistol and the Croissant can't take any.
    g.guns.equip(['croissant', 'shotgun']); away(); g.guns.select(0); step(30);
    gun(1).reserve = 0;
    tin(); standOnTin();
    out.croissantPasses = [gun(1).reserve, tins().length];
    g.guns.equip(['pistol', 'croissant']); away();
    tin(); standOnTin();
    out.pistolAndCroissant = tins().length;
    return out;
  })()`);
  const shells = Math.ceil(22 * SHARE); // 8
  const cream = Math.ceil(110 * SHARE); // 37
  expect(r).toEqual({
    inHand: [5 + shells, 10, 0, `Sprinkle Shotgun ammo +${shells}`],
    otherGun: [22, 10 + cream, 0, `Whisk Blaster ammo +${cream}`],
    bothFull: 1,
    twoAtOnce: [22, 1],
    croissantPasses: [shells, 0],
    pistolAndCroissant: 1,
  });
});

test(`map ammo grows back ${REGROW} s after you take it, and all of it is back every life`, async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    calm();
    // Level 1's floor tin at column 12, row 26.
    const spot = cc(12, 26);
    const here = () => tins().filter((x) => Math.hypot(x.pos[0] - spot[0], x.pos[2] - spot[2]) < 1).length;
    const take = () => { gun(0).reserve = 0; g.player.reset(spot, 0); step(30); away(); };
    out.start = here();
    take();
    out.taken = [here(), [...g.lvl.ammoRegrow.keys()]];
    step(60 * (${REGROW} - 2)); calm();
    out.justBefore = here();
    step(60 * 3); calm();
    out.after = here();
    // Take it, then die: it's back at once, and its old timer can't add a second one.
    take();
    g.damagePlayer(1e9); g.respawn(); calm();
    out.afterDeath = [here(), g.lvl.ammoRegrow.size];
    step(60 * (${REGROW} + 2)); calm();
    out.noSecondCopy = here();
    // A new level start: all back too.
    take();
    g.startLevel(0); calm();
    out.newLevel = here();
    return out;
  })()`);
  expect(r).toEqual({ start: 1, taken: [0, ['ammo@12,26']], justBefore: 0, after: 1, afterDeath: [1, 0], noSecondCopy: 1, newLevel: 1 });
});

test("a Secret Stash's tin fills both guns, ends a reload, and never adds croissants", async ({ game: p }) => {
  await setUp(p);
  const r = await p.evaluate(`(() => { ${H}
    const out = {};
    calm();
    // Opening Level 1's secret puts one stash tin in its room (instead of 5 normal tins).
    g.secrets.open(1); step(2);
    out.inStash = [tins('stashAmmo').length, tins().filter((x) => x.pos[0] > 78).length];
    g.pickups.clear();
    // Shotgun reloading with 3 spare shells, a croissant out: the tin fills the shotgun only.
    g.guns.equip(['shotgun', 'croissant']); away();
    gun(0).mag = 0; gun(0).reserve = 3; gun(0).reloadLeft = 0.5;
    gun(1).mag = gun(1).stats.mag - 1;
    tin('stashAmmo'); standOnTin();
    out.filled = [gun(0).mag, gun(0).reserve, gun(0).reloadLeft, gun(1).mag, tins('stashAmmo').length, banner()];
    // Both full (or nothing to fill): it stays.
    away(); tin('stashAmmo'); standOnTin();
    out.full = tins('stashAmmo').length;
    g.pickups.clear();
    g.guns.equip(['pistol', 'croissant']); away();
    tin('stashAmmo'); standOnTin();
    out.nothingToFill = tins('stashAmmo').length;
    return out;
  })()`);
  expect(r).toEqual({
    inStash: [CONFIG.secrets.stash.ammo, 0],
    filled: [2, 22, 0, CONFIG.guns.croissant.mag - 1, 0, 'Secret Stash: both guns full'],
    full: 1,
    nothingToFill: 1,
  });
});
