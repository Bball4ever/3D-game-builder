// Level 1's secret: walking into the wall opens it, the stash and coin pile,
// the free-upgrade gift, what comes back after a death or a replay, the
// secrets count on Level Complete, and Reset Progress.
import { test, expect, play, freezeSim, sim } from './helpers.js';

test("the Level 1 secret stash", async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    R[k] = v;
  };
  await play(p);
  await freezeSim(p);
  await p.evaluate(() => { const g = window.game; g.enemies.clear(); });
  const st = () => p.evaluate(() => {
    const g = window.game; const c = {};
    for (const x of g.pickups.live) if (x.pos[0] > 78) c[x.kind] = (c[x.kind] || 0) + 1;
    return { secrets: g.secrets.list.map((x) => `${x.n}:${x.open ? 'open' : 'shut'}`).join(' '), room: c, screen: g.run.screen, levelCoins: g.lvl.coins };
  });
  const toCell = (col, row, h = 0, yaw = 0) => p.evaluate(([x, y, z, yaw]) => { const g = window.game; g.player.reset([x, y, z], yaw); g.run.health = Math.max(g.run.health, 1); }, [(col + 0.5) * 2, h, -(row + 0.5) * 2, yaw]);
  out('start', await st());
  // Level 1's secret: walk into the wall at row 7, column 40 (from the counter in front of it, 6 m up).
  await toCell(38, 6, 6, Math.PI / 2);
  const w = await sim(p, 80, ['forward']);
  out('walked east into the secret wall', { ...(await st()), pos: w.pos, banner: await p.textContent('#waveBanner') });
  await sim(p, 60);
  // Into the room: supplies, the coin pile and the gift.
  const coins0 = await p.evaluate(() => window.game.run && JSON.parse(localStorage.getItem('doughm.wallet.v1') || 'null'));
  await toCell(41, 6, 6);
  await sim(p, 30);
  out('in the room', await st());
  await p.waitForTimeout(300);
  const gift = await p.evaluate(() => ({
    title: document.getElementById('shopTitle').textContent,
    hint: !document.getElementById('giftHint').hidden,
    back: !document.getElementById('shopBackBtn').hidden,
    tabs: [...document.querySelectorAll('#shopPanel .tab')].filter((t) => !t.hidden).map((t) => t.textContent),
    free: [...document.querySelectorAll('#shopList button')].filter((x) => x.textContent === 'Free').map((x) => x.dataset.item),
    menuShown: !document.getElementById('menu').classList.contains('hidden'),
  }));
  out('gift picker', gift);
  // Paused: the game doesn't move while picking.
  const before = await p.evaluate(() => window.game.lvl.time);
  await sim(p, 30);
  out('paused while picking (time unchanged)', (await p.evaluate(() => window.game.lvl.time)) === before);
  await p.click('#shopPanel .tab[data-tab="armor"]');
  await p.click('#shopPanel .tab[data-tab="upgrades"]');
  const hp0 = await p.evaluate(() => [window.game.run.health, window.game.run.maxHealth]);
  await p.click('#shopList button[data-item="health"]');
  await p.waitForTimeout(300);
  const hp1 = await p.evaluate(() => [window.game.run.health, window.game.run.maxHealth, window.game.run.screen, JSON.parse(localStorage.getItem('doughm.shop.v1')).health]);
  out('picked health', { before: hp0, after: hp1, shopTitleBack: await p.textContent('#shopTitle'), backShown: await p.isVisible('#shopBackBtn').catch(() => false) });
  await p.evaluate(() => window.game.input._setEnabled(true));
  // Die: supplies come back; the coin pile and gift don't.
  await p.evaluate(() => { const g = window.game; g.damagePlayer(1000); g.respawn(); g.input._setEnabled(true); g.enemies.clear(); });
  await sim(p, 60);
  out('after dying', await st());
  // Replay the level: the secret is shut again; open it: no coins or gift again.
  await p.evaluate(() => { const g = window.game; g.startLevel(0); g.input._setEnabled(true); g.enemies.clear(); });
  await sim(p, 5);
  out('replay start', await st());
  await p.evaluate(() => window.game.secrets.open(1));
  await sim(p, 60);
  out('replay, opened', await st());
  // Finish: Complete shows the secrets count.
  await p.evaluate(() => { const g = window.game; g.player.reset(g.lvl.built.recipe.pos, 0); });
  await sim(p, 5);
  await p.evaluate(() => { const g = window.game; g.player.reset(g.lvl.built.exit.pos, 0); });
  await sim(p, 5);
  await p.waitForTimeout(300);
  out('complete screen', { screen: await p.evaluate(() => window.game.run.screen), secrets: await p.textContent('#completeSecrets'), shown: await p.isVisible('#completeSecretsRow') });
  // Reset Progress: the coin pile and gift come back.
  await p.evaluate(() => { const g = window.game; g.resetProgress(); g.input._setEnabled(true); g.enemies.clear(); g.secrets.open(1); });
  await sim(p, 60);
  out('after Reset Progress, opened', { ...(await st()), claims: JSON.parse(await p.evaluate(() => localStorage.getItem('doughm.shop.v1'))).secretClaims });
  expect(R).toEqual({
  "start": {
    "secrets": "1:shut",
    "room": {},
    "screen": null,
    "levelCoins": 0
  },
  "walked east into the secret wall": {
    "secrets": "1:open",
    "room": {
      "bomb": 3,
      "stashAmmo": 1,
      "donut": 5,
      "coinPile": 1,
      "gift": 1
    },
    "screen": null,
    "levelCoins": 0,
    "pos": [
      78.85,
      6.9,
      -13
    ],
    "banner": "Secret found!"
  },
  "in the room": {
    "secrets": "1:open",
    "room": {
      "stashAmmo": 1,
      "donut": 5
    },
    "screen": "gift",
    "levelCoins": 30
  },
  "gift picker": {
    "title": "Free upgrade!",
    "hint": true,
    "back": false,
    "tabs": [
      "Upgrades",
      "Armor"
    ],
    "free": [
      "up:pistol:damage",
      "up:pistol:fireRate",
      "up:pistol:ammo",
      "up:pistol:reload",
      "up:pistol:accuracy",
      "health",
      "speed",
      "dash",
      "smack"
    ],
    "menuShown": true
  },
  "paused while picking (time unchanged)": true,
  "picked health": {
    "before": [
      100,
      100
    ],
    "after": [
      125,
      125,
      null,
      1
    ],
    "shopTitleBack": "Shop",
    "backShown": false
  },
  "after dying": {
    "secrets": "1:open",
    "room": {
      "bomb": 3,
      "stashAmmo": 1,
      "donut": 5
    },
    "screen": null,
    "levelCoins": 30
  },
  "replay start": {
    "secrets": "1:shut",
    "room": {},
    "screen": null,
    "levelCoins": 0
  },
  "replay, opened": {
    "secrets": "1:open",
    "room": {
      "bomb": 3,
      "stashAmmo": 1,
      "donut": 5
    },
    "screen": null,
    "levelCoins": 0
  },
  "complete screen": {
    "screen": "complete",
    "secrets": "1 of 1",
    "shown": true
  },
  "after Reset Progress, opened": {
    "secrets": "1:open",
    "room": {
      "bomb": 3,
      "stashAmmo": 1,
      "donut": 5,
      "coinPile": 1,
      "gift": 1
    },
    "screen": null,
    "levelCoins": 0,
    "claims": []
  }
});
});
