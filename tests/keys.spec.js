// Keys and locked doors (Key Test map): locked without the key, enemies held
// back, picking up keys, the HUD, and the death rule (keys picked up after
// your last checkpoint are lost). Stepped by hand, so the numbers are exact.
import fs from 'node:fs';
import { test, expect, freezeSim, sim, setCustomLevels, openCustom } from './helpers.js';

const TEXT = fs.readFileSync(new URL('./maps/keys.txt', import.meta.url), 'utf8');

test("keys and locked doors", async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    R[k] = v;
  };
  await setCustomLevels(p, [{ id: 'keytest', text: TEXT }]);
  await openCustom(p, 'Key Test');
  await freezeSim(p);
  const place = (c, r, yaw = Math.PI / 2) => p.evaluate(([x, z, yaw]) => {
    const g = window.game; g.player.reset([x, 0, z], yaw); g.player.state.pitch = 0; g.run.health = 100;
  }, [(c + 0.5) * 2, -(r + 0.5) * 2, yaw]);
  const state = () => p.evaluate(() => {
    const g = window.game;
    return {
      keys: g.heldKeys(),
      doors: g.doors.list.map((d) => `${d.lock || 'D'}@${d.col},${d.row}:${d.amount.toFixed(2)}`),
      keyPickups: g.pickups.live.filter((x) => x.kind.startsWith('key')).map((x) => x.kind),
      banner: document.getElementById('waveBanner').textContent,
      hud: document.getElementById('keyBox').hidden ? 'hidden' : [...document.querySelectorAll('#keyIcons svg')].map((s) => s.dataset.key),
    };
  });
  const die = async () => {
    await p.evaluate(() => window.game.damagePlayer(1000));
    await p.evaluate(() => window.game.update(1 / 60));
    out('screen after the hit', await p.evaluate(() => window.game.run.screen));
    await p.evaluate(() => { const g = window.game; g.respawn(); g.input._setEnabled(true); g.enemies.clear(); });
    await sim(p, 5);
  };
  await p.evaluate(() => window.game.enemies.clear());
  out('start', await state());

  // 1. Walk up to the red door without the key, then try to walk through it.
  await place(6, 2);
  await sim(p, 90, ['forward']);
  out('pushed at locked red door: x', (await sim(p, 1)).pos[0]);
  out('locked', await state());

  // 2. An enemy behind a locked door can't come through.
  await p.evaluate(() => { const g = window.game; g.enemies.spawn('moldyDough', [(12 + 0.5) * 2, 0, -(2 + 0.5) * 2], { id: 't', awake: true }); });
  await place(7, 2, -Math.PI / 2);
  await sim(p, 400);
  out('enemy x after 400 steps, door x = 19', await p.evaluate(() => +window.game.enemies.list[0].pos[0].toFixed(2)));

  // 3. Pick up the red key.
  await place(4, 2);
  await sim(p, 20);
  out('got red key', await state());

  // The enemy can come through now, while you hold the door open.
  await place(7, 2, -Math.PI / 2);
  let ex = 99;
  for (let i = 0; i < 20 && ex >= 19; i++) { await sim(p, 30); ex = await p.evaluate(() => window.game.enemies.list[0]?.pos[0] ?? -1); }
  out('enemy came through the open red door (x < 19)', +ex.toFixed(2));
  await p.evaluate(() => window.game.enemies.clear());

  // Both red doors open; the blue one stays locked.
  await place(7, 2); await sim(p, 60);
  out('first red door', await state());
  await place(7, 6); await sim(p, 60);
  await place(12, 3, Math.PI); await sim(p, 60);
  out('blue door (no blue key)', await state());
  await place(10, 2); await sim(p, 90, ['forward']);
  out('walked through the red door: x', (await sim(p, 1)).pos[0]);

  // 4. Death rule. The checkpoint at the start has no keys: dying now loses the red key.
  await die();
  out('died before any checkpoint', await state());
  // Get the red key, then touch the checkpoint (keeps it), then get the blue key, then die.
  await place(4, 2); await sim(p, 20);
  await place(2, 6); await sim(p, 20);
  out('checkpoint banner', await p.evaluate(() => document.getElementById('waveBanner').textContent));
  await place(14, 6); await sim(p, 20);
  out('got blue key too', await state());
  await place(12, 5, 0); await sim(p, 60);
  out('blue door opens with the key', await state());
  await die();
  out('died after the checkpoint', await state());
  await place(12, 5, 0); await sim(p, 60);
  out('blue door locked again', await state());

  expect(R).toEqual({
  "start": {
    "keys": [],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [
      "key_red",
      "key_blue"
    ],
    "banner": "Custom level: Key Test",
    "hud": "hidden"
  },
  "pushed at locked red door: x": 18.35,
  "locked": {
    "keys": [],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [
      "key_red",
      "key_blue"
    ],
    "banner": "Locked: find the red heart cutter",
    "hud": "hidden"
  },
  "enemy x after 400 steps, door x = 19": 25,
  "got red key": {
    "keys": [
      "red"
    ],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [
      "key_blue"
    ],
    "banner": "Red heart cutter: opens the red doors",
    "hud": [
      "red"
    ]
  },
  "enemy came through the open red door (x < 19)": 18,
  "first red door": {
    "keys": [
      "red"
    ],
    "doors": [
      "red@9,2:1.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [
      "key_blue"
    ],
    "banner": "Red heart cutter: opens the red doors",
    "hud": [
      "red"
    ]
  },
  "blue door (no blue key)": {
    "keys": [
      "red"
    ],
    "doors": [
      "red@9,2:1.00",
      "blue@12,4:0.00",
      "red@9,6:1.00"
    ],
    "keyPickups": [
      "key_blue"
    ],
    "banner": "Locked: find the blue star cutter",
    "hud": [
      "red"
    ]
  },
  "walked through the red door: x": 29.75,
  "screen after the hit": "dead",
  "died before any checkpoint": {
    "keys": [],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [
      "key_red",
      "key_blue"
    ],
    "banner": "Locked: find the blue star cutter",
    "hud": "hidden"
  },
  "checkpoint banner": "Checkpoint",
  "got blue key too": {
    "keys": [
      "red",
      "blue"
    ],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [],
    "banner": "Blue star cutter: opens the blue doors",
    "hud": [
      "red",
      "blue"
    ]
  },
  "blue door opens with the key": {
    "keys": [
      "red",
      "blue"
    ],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:1.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [],
    "banner": "Blue star cutter: opens the blue doors",
    "hud": [
      "red",
      "blue"
    ]
  },
  "died after the checkpoint": {
    "keys": [
      "red"
    ],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [
      "key_blue"
    ],
    "banner": "Blue star cutter: opens the blue doors",
    "hud": [
      "red"
    ]
  },
  "blue door locked again": {
    "keys": [
      "red"
    ],
    "doors": [
      "red@9,2:0.00",
      "blue@12,4:0.00",
      "red@9,6:0.00"
    ],
    "keyPickups": [
      "key_blue"
    ],
    "banner": "Locked: find the blue star cutter",
    "hud": [
      "red"
    ]
  }
});
});
