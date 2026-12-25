// Show stats: health bars and damage numbers (gold center, white edge, red
// kill), off by default, saved when turned on, hidden behind walls and off
// screen. And the Stats page on the main menu.
import { test, expect, play, freezeSim, cell } from './helpers.js';

test('health bars and damage numbers', async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    let key = k;
    for (let n = 2; key in R; n++) key = `${k} #${n}`;
    R[key] = v;
  };
  const g = (f, a) => p.evaluate(f, a);
  await g(() => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'shotgun', 'baguette'], loadout: 'shotgun' })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  out('toggle default', await g(() => JSON.parse(localStorage.getItem('3dgb.settings.v1') || '{}').showStats ?? false));
  await play(p);
  await freezeSim(p);
  const state = () => g(() => {
    const bars = [...document.querySelectorAll('#statsLayer .stat-bar')].filter((x) => !x.hidden).map((x) => ({ name: x.querySelector('.sb-name').textContent, text: x.querySelector('.sb-text').textContent, attack: x.querySelector('.sb-attack').textContent, fill: x.querySelector('.sb-fill').style.width, boss: x.classList.contains('boss') }));
    const nums = [...document.querySelectorAll('#statsLayer .stat-num')].filter((x) => !x.hidden).map((x) => `${x.textContent}${x.classList.contains('center') ? ' gold' : x.classList.contains('kill') ? ' red' : x.classList.contains('hazard') ? ' orange' : ' white'}`);
    return { bars, nums };
  });
  // Put a dough 6 m east, shoot one pistol shot at it from just in front (center or side offset).
  const shoot = (gun, side = 0, health = 70, dist = 6) => g(([gun, side, health, dist, pos]) => {
    const g = window.game; g.input._setEnabled(true); g.shots.clear(); g.enemies.clear();
    g.player.reset(pos, Math.PI / 2); g.player.state.pitch = 0; g.run.health = 1e9;
    const e = g.enemies.spawn('moldyDough', [pos[0] + dist, 0, pos[2]], { id: 't' }); e.cfg = { ...e.cfg, speed: 0, damage: 0 }; e.health = health;
    for (let i = 0; i < 3; i++) g.update(1 / 60);
    const before = e.health;
    const stats = { ...g.guns.carried.find((x) => x.stats.id === gun).stats };
    const o = [e.pos[0] - 2, e.pos[1], e.pos[2] + side * e.half[2]];
    for (let i = 0; i < (stats.pellets ?? 1); i++) { const s = (stats.spread ?? 0) * (Math.random() - 0.5); const l = Math.hypot(1, s); g.shots.spawn(o, [1 / l, 0, s / l], stats, o); }
    for (let i = 0; i < 12; i++) g.update(1 / 60);
    return { took: +(before - Math.max(0, e.health)).toFixed(2), left: g.enemies.list.includes(e) ? +e.health.toFixed(2) : 'dead' };
  }, [gun, side, health, dist, cell(3, 9)]);
  const setStats = (on) => g((on) => { const s = JSON.parse(localStorage.getItem('3dgb.settings.v1') || '{}'); }, on);
  // Off: nothing.
  out('OFF: pistol hit', await shoot('pistol')); out('OFF overlay', await state());
  // Turn on through Settings.
  await g(() => { window.game.input._setEnabled(false); });
  await p.evaluate(() => { document.getElementById('menu').classList.remove('hidden'); });
  await g(() => { const g = window.game; g.menu?.showSettings?.(); });
  await p.evaluate(() => { const c = document.getElementById('showStats'); c.checked = true; c.dispatchEvent(new Event('change')); });
  out('saved setting', await g(() => JSON.parse(localStorage.getItem('3dgb.settings.v1')).showStats));
  // Fresh enemy, no hit: no bar.
  await g((pos) => { const g = window.game; g.input._setEnabled(true); g.enemies.clear(); g.player.reset(pos, Math.PI / 2); const e = g.enemies.spawn('moldyDough', [pos[0] + 6, 0, pos[2]]); e.cfg = { ...e.cfg, speed: 0, damage: 0 }; for (let i = 0; i < 5; i++) g.update(1 / 60); }, cell(3, 9));
  out('ON, fresh enemy (no bar)', await state());
  out('ON: pistol center hit', await shoot('pistol', 0)); out('overlay', await state());
  out('bar and number positions (screen is 1100 wide; the enemy is straight ahead)', await g(() => [...document.querySelectorAll('#statsLayer > div')].filter((x) => !x.hidden).map((x) => x.className + ' ' + x.style.transform)));
  out('ON: pistol edge hit (0.9)', await shoot('pistol', 0.9)); out('overlay', await state());
  out('ON: pistol kill (health 10)', await shoot('pistol', 0, 10)); out('overlay', await state());
  out('ON: shotgun blast at 3 m', await shoot('shotgun', 0, 200, 3)); out('overlay', await state());
  // Behind a wall: hit it, then move so a wall is between (Level 1 inner wall row 19).
  out('behind a wall', await g(() => {
    const g = window.game; const cells = g.levels[0].cells; const L = g.lvl.built;
    for (let r = 1; r < cells.length - 1; r++) for (let c = 1; c < cells[r].length - 8; c++) for (const w of [1, 2, 3]) {
      if (cells[r][c] !== 'floor' || cells[r][c + 1] !== 'floor') continue;
      if (![...Array(w)].every((_, k) => cells[r][c + 2 + k] === 'wall')) continue;
      if (cells[r][c + 2 + w] !== 'floor' || cells[r][c + 3 + w] !== 'floor') continue;
      if (L.cellHeight(c, r) !== 0 || L.cellHeight(c + 3 + w, r) !== 0) continue;
      g.enemies.clear(); g.player.reset([(c + 0.5) * 2, 0.9, -(r + 0.5) * 2], Math.PI / 2);
      const e = g.enemies.spawn('moldyDough', [(c + 3 + w + 0.5) * 2, 0, -(r + 0.5) * 2]); e.cfg = { ...e.cfg, speed: 0, damage: 0 };
      e.statsHit = true; e.health = 40;
      for (let i = 0; i < 12; i++) g.update(1 / 60);
      return { bars: [...document.querySelectorAll('#statsLayer .stat-bar')].filter((x) => !x.hidden).length };
    }
    return 'no spot';
  }));
  // Off screen: hit enemy behind you.
  out('behind you', await g((pos) => { const g = window.game; g.enemies.clear(); g.player.reset(pos, -Math.PI / 2); const e = g.enemies.spawn('moldyDough', [pos[0] + 6, 0, pos[2]]); e.cfg = { ...e.cfg, speed: 0, damage: 0 }; e.statsHit = true; e.health = 40; for (let i = 0; i < 8; i++) g.update(1 / 60); return [...document.querySelectorAll('#statsLayer .stat-bar')].filter((x) => !x.hidden).length; }, cell(3, 9)));
  // Shotgun at 3 m: 8 pellets of 12 with a center bonus, randomly spread.
  const sg = R['ON: shotgun blast at 3 m'];
  const ov = R['overlay #4'];
  delete R['ON: shotgun blast at 3 m'];
  delete R['overlay #4'];
  expect(sg.took).toBeGreaterThan(90);
  expect(sg.left).toBe(200 - sg.took);
  expect(ov.bars).toHaveLength(1);
  expect(ov.nums.slice(0, 3)).toEqual(['28 gold', '15 white', '10 red']);
  expect(ov.nums[3]).toBe(`${Math.round(sg.took)} gold`);
  expect(R).toEqual({
  "toggle default": false,
  "OFF: pistol hit": {
    "took": 27.5,
    "left": 42.5
  },
  "OFF overlay": {
    "bars": [],
    "nums": []
  },
  "saved setting": true,
  "ON, fresh enemy (no bar)": {
    "bars": [],
    "nums": []
  },
  "ON: pistol center hit": {
    "took": 27.5,
    "left": 42.5
  },
  "overlay": {
    "bars": [
      {
        "name": "Moldy Dough",
        "text": "43 / 70",
        "attack": "Bite 15",
        "fill": "60.7%",
        "boss": false
      }
    ],
    "nums": [
      "28 gold"
    ]
  },
  "bar and number positions (screen is 1100 wide; the enemy is straight ahead)": [
    "stat-bar translate(550px, 329px) translate(-50%, -100%)",
    "stat-num center translate(550px, 377.2px) translate(-50%, -50%)"
  ],
  "ON: pistol edge hit (0.9)": {
    "took": 15.33,
    "left": 54.67
  },
  "overlay #2": {
    "bars": [
      {
        "name": "Moldy Dough",
        "text": "55 / 70",
        "attack": "Bite 15",
        "fill": "78.1%",
        "boss": false
      }
    ],
    "nums": [
      "28 gold",
      "15 white"
    ]
  },
  "ON: pistol kill (health 10)": {
    "took": 10,
    "left": "dead"
  },
  "overlay #3": {
    "bars": [],
    "nums": [
      "28 gold",
      "15 white",
      "10 red"
    ]
  },
  "behind a wall": {
    "bars": 0
  },
  "behind you": 0
});
});

const cards = (p) =>
  p.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('#statsList .stats-card')].map((c) => [
        c.querySelector('.sc-title').textContent,
        [...c.querySelectorAll('dt')].map((dt) => `${dt.textContent}: ${dt.nextElementSibling.textContent}`).join(' | '),
      ]),
    ),
  );

test('the Show stats toggle is saved; the Stats page lists everything with your upgrades', async ({ game: p }) => {
  await p.click('#settingsBtn');
  expect(await p.isChecked('#showStats')).toBe(false);
  await p.click('#showStats');
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#settingsBtn');
  expect(await p.isChecked('#showStats')).toBe(true);
  await p.click('#showStats');
  await p.click('#backBtn');
  // The page works with the toggle off.
  await p.click('#statsBtn');
  await expect(p.locator('#statsPanel')).toBeVisible();
  const c1 = await cards(p);
  expect(Object.keys(c1)).toEqual(["PistolYour only gun", "Rolling pin smackAlways with you", "Pistol", "Sprinkle ShotgunNot owned", "Whisk BlasterNot owned", "Baguette LauncherNot owned", "Frosting ThrowerNot owned", "Piping Bag SniperNot owned", "Cookie Cutter LauncherNot owned", "Toaster ZapperNot owned", "Chili Pepper PopperNot owned", "Croissant BoomerangNot owned", "Gumdrop Mine LayerNot owned", "Marshmallow MortarNot owned", "Armor", "Cherry Bombs", "You", "Moldy Dough / Coal Lump", "Crumb Spitter / Nutcracker Shooter", "Yeast Bomb / Snow Puff Bomber", "Stale Loaf / Toy Brick Golem", "Sprinkle / Sleigh Bell", "Cream Puff / Snow Angel", "Pretzel Roller / Peppermint Roller", "Waffle Guard / Gift Box Knight", "Sourdough Starter / Elf Workshop Chimney", "Popcorn Kernel / Pinecone Popper", "Cinnamon Swirl / Ribbon Twirler", "Ice Cream Scoop / Elf Snowball Thrower", "Jelly Donut Bouncer / Jelly Bean Bouncer", "Fortune Cookie / Christmas Cracker", "Cookie Shard / Cracker Piece", "The Burnt LoafBoss", "The Frozen FruitcakeBoss"]);
  expect(c1).toMatchObject({
    Pistol: 'Damage: 22 | Fire rate: 4 shots/s | Magazine: 15 | Reserve: ∞ | Reload: 0.8 s | Range: 100 m | Accuracy: 0.3° standing · 2° moving',
    'Rolling pin smackAlways with you': 'Damage: 35 (no center bonus) | Cooldown: 0.8 s | Reach: 2 m | Key: F | Upgrade: Level 0 of 3',
    Armor: 'Level: 0 of 4 | Each life: 0 armor | Absorbs: 67% of damage until it runs out | Next level: 15 coins',
    'Cherry Bombs': 'Carrying: 1 of 3 | Damage: 120 in the middle, 30 at the edge | Blast: 4.5 m | Fuse: 3 s | Your own bomb: hurts you 50%',
    You: 'Max health: 100 | Walk speed: 6 m/s | Dash cooldown: 2 s',
    'Moldy Dough / Coal Lump': 'Health: 70 | Speed: 3.5 m/s | Attack: Bite 15',
    'Stale Loaf / Toy Brick Golem': 'Health: 250 | Speed: 2 m/s | Attack: Slam 35',
    'Gumdrop Mine LayerNot owned': "Damage: 70 blast, 3 m radius | Mines: trigger 1.8 m, at most 5 out, last 30 s; your gumdrops don't hurt you | Fire rate: 2 shots/s | Magazine: 5 | Reserve: 15 | Reload: 1.5 s | Range: 5 m | Accuracy: 0.5° standing · 2.5° moving",
    'Marshmallow MortarNot owned': 'Damage: 60 blast, 1.7 m radius | Lob: 8–30 m (look higher to go farther); hurts you at 50% | Fire rate: 0.5 shots/s | Magazine: 3 | Reserve: 6 | Reload: 2 s | Range: 30 m | Accuracy: 0.3° standing · 2° moving',
    'The Burnt LoafBoss': 'Health: 1500 | Speed: 2.5 m/s | Attacks: Rolling pin 20 | : Slam 25 | : Touch 15/s | : Summons',
  });
  await p.click('#statsBackBtn');
  await expect(p.locator('#startPanel')).toBeVisible();
  // With upgrades bought, the page shows them.
  await p.evaluate(() => localStorage.setItem('doughm.shop.v1', JSON.stringify({ guns: ['pistol', 'shotgun'], gunUpgrades: { pistol: { damage: 1, accuracy: 1 } }, health: 1, speed: 0, dash: 1, armor: 2, bombs: 2, smack: 2 })));
  await p.reload();
  await p.waitForFunction(() => window.game?.update);
  await p.click('#statsBtn');
  const c2 = await cards(p);
  // Carrying: your 2 guns (owning 2, you carry both) and the smack at level 2: 35 × 1.3 = 45.5, 0.8 / 1.3 = 0.62 s.
  expect(Object.keys(c2).slice(0, 4)).toEqual(['PistolSlot 1', 'Sprinkle ShotgunSlot 2', 'Rolling pin smackAlways with you', 'Pistol']);
  expect(c2['Rolling pin smackAlways with you']).toBe('Damage: 45.5 (no center bonus) | Cooldown: 0.62 s | Reach: 2 m | Key: F | Upgrade: Level 2 of 3');
  expect(c2).toMatchObject({
    Pistol: 'Damage: 25.3 | Fire rate: 4 shots/s | Magazine: 15 | Reserve: ∞ | Reload: 0.8 s | Range: 100 m | Accuracy: 0.3° standing · 1.74° moving',
    'Sprinkle Shotgun': expect.stringContaining('Damage: 11 × 8 pellets'),
    Armor: 'Level: 2 of 4 | Each life: 50 armor | Absorbs: 67% of damage until it runs out | Next level: 50 coins',
    'Cherry Bombs': expect.stringContaining('Carrying: 2 of 3'),
    You: 'Max health: 125 | Walk speed: 6 m/s | Dash cooldown: 1.7 s',
  });
});
