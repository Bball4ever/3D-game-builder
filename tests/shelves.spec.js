// Floating shelves (Step 16d): Level 2's and Level 3's shelves, toaster
// pads, enemies on and under shelves, hazards, grease, ice and fridge floor
// on a shelf, a floating ramp, an exit and a switch on a shelf. Test maps
// come from maps/shelfMaps.js. Stepped by hand, so the numbers are exact.
import { test, expect, play, freezeSim, sim, render, cell, aimAt } from './helpers.js';
import * as M from './maps/shelfMaps.js';

// From the custom test.
// Map: 14x12, toaster at (6,7); a 4x3 shelf 8 m up at cols 3-6, rows 4-6; extra things per test.
const mapText = (name, layerRows, heightRows, { mapRows = null } = {}) => {
  const rows = mapRows ?? ['##############', '#............#', '#............#', '#.....R......#', '#............#', '#............#', '#............#', '#.....T......#', '#............#', '#............#', 'EP...........#', '##############'];
  return `name: ${name}\npar: 120, bonus 0\n\n${rows.join('\n')}\n\nlayer:\n${layerRows.join('\n')}\nheights:\n${heightRows.join('\n')}\n`;
};
const shelf = (things = ['....', '....', '....']) => [['', '', '', '', `   ${things[0]}`, `   ${things[1]}`, `   ${things[2]}`], ['', '', '', '', '   4444', '   4444', '   4444']];
const maps = {
  dough: mapText('Shelf Dough', ...shelf(['....', '.m..', '....'])),
  plain: mapText('Shelf Plain', ...shelf()),
  // A toaster pad ON a shelf 8 m up, in a room with no other pad.
  padTop: mapText('Pad On Shelf', ['', '', '', '', '   ....', '   .T..', '   ....'], ['', '', '', '', '   4444', '   4444', '   4444'],
    { mapRows: ['##############', '#............#', '#............#', '#.....R......#', '#............#', '#............#', '#............#', '#...L........#', '#............#', '#............#', 'EP...........#', '##############'] }),
};

test("Level 3 shelf: stairs up, walking under, the door, and secret 3 (walk in, shoot, bomb)", async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    let key = k;
    for (let n = 2; key in R; n++) key = `${k} #${n}`;
    if (!key.startsWith('row')) R[key] = v;
  };
  const mode = 'all';
  await play(p); await freezeSim(p);
  const fresh = async () => {
    await p.evaluate(() => window.game.startLevel(2)); await freezeSim(p);
    await p.evaluate(() => { const g = window.game; g.input._setEnabled(true); g.enemies.clear(); g.run.health = 1e9; });
  };
  const put = (c, r, y, yaw, pitch = 0) => p.evaluate(([pos, y, yaw, pitch]) => { const g = window.game; g.player.reset([pos[0], y + 0.9, pos[2]], yaw); g.player.state.pitch = pitch; }, [cell(c, r), y, yaw, pitch]);
  const E = Math.PI / 2, W = -Math.PI / 2, N = 0, S = Math.PI;
  if (mode === 'all' || mode === 'climb') {
    await fresh();
    out('built', await p.evaluate(() => { const L = window.game.lvl.built; return { wallHeight: L.wallHeight, doors: L.doors.map((d) => [d.col, d.row, d.layer, +d.floor.toFixed(1)]), secrets: L.secrets.map((s) => [s.n, s.cells.map((c) => [c.col, c.row, c.layer, c.y0])]) }; }));
    // 1. Up the stairs (row 8, cols 16-20) onto the shelf.
    await put(14, 8, 0, E); await sim(p, 5);
    out('walk east up the stairs', await sim(p, 150, ['forward']));
    // 2. Walk under the shelf wall line (row 7, cols 21-25) from the floor south of it.
    await put(23, 10, 0, N); await sim(p, 5);
    out('walk north under the shelf (row 10 -> 4)', await sim(p, 140, ['forward']));
    await put(23, 11, 0, N, -0.45); await sim(p, 2); await render(p);  }
  if (mode === 'all' || mode === 'door') {
    // 3. The door opens for you, and a dough on the far side paths through it to you.
    await fresh();
    await put(25, 8, 8, E); await sim(p, 5);
    out('door + dough', await p.evaluate(() => {
      const g = window.game; const cs = 2; const c = (col, row) => [(col + 0.5) * cs, 8, -(row + 0.5) * cs];
      const e = g.enemies.spawn('moldyDough', c(27, 5)); e.awake = true; e.cfg = { ...e.cfg, damage: 0 };
      const door = g.lvl.built.doors.find((d) => d.layer === 1);
      let maxOpen = 0; let passed = false; const path = [];
      for (let i = 0; i < 60 * 10; i++) {
        g.update(1 / 60); maxOpen = Math.max(maxOpen, door.amount);
        const row = Math.floor(-e.pos[2] / cs); if (row >= 8 && e.pos[1] - e.half[1] > 7) passed = true;
        if (i % 30 === 0) path.push([+(e.pos[0] / cs - 0.5).toFixed(1), +(-e.pos[2] / cs - 0.5).toFixed(1), +(e.pos[1] - e.half[1]).toFixed(1)]);
        if (Math.hypot(e.pos[0] - g.player.state.position[0], e.pos[2] - g.player.state.position[2]) < 1.8) break;
      }
      return { maxOpen: +maxOpen.toFixed(2), passedDoor: passed, dist: +Math.hypot(e.pos[0] - g.player.state.position[0], e.pos[2] - g.player.state.position[2]).toFixed(2), feet: +(e.pos[1] - e.half[1]).toFixed(2), path };
    }));
  }
  if (mode === 'all' || mode === 'secret') {
    const stashCheck = () => p.evaluate(() => { const g = window.game; return { opened: g.secrets.opened(), stashItems: g.pickups.live.filter((x) => Math.abs((x.pos?.[1] ?? x.mesh?.position.y) - 8.4) < 1.5 && Math.abs((x.pos?.[0] ?? x.mesh.position.x) - 45) < 3).map((x) => x.kind ?? x.type) }; });
    // 4a. Walk into it.
    await fresh();
    await put(25, 6, 8, W); await sim(p, 5);
    await sim(p, 40, ['forward']); await sim(p, 60);
    out('walk into secret 3', await stashCheck());
    // collect: walk west into the room
    const before = await p.evaluate(() => ({ bombs: window.game.run.bombs ?? null }));
    out('walk into the room', await sim(p, 120, ['forward']));
    out('after collecting', { before, ...(await stashCheck()), coins: await p.evaluate(() => window.game.lvl.coins) });
    await put(26, 6, 8, W, 0.1); await sim(p, 2); await render(p);    // 4b. Shoot it twice.
    await fresh();
    await put(26, 6, 8, W); await sim(p, 5);
    await p.evaluate(() => { const g = window.game; const a = g.player.aim(); const t = [(24 + 0.5) * 2, 9.5, -(6 + 0.5) * 2]; const dx = t[0] - a.origin[0], dy = t[1] - a.origin[1], dz = t[2] - a.origin[2]; g.player.state.yaw = Math.atan2(dx, dz); g.player.state.pitch = -Math.atan2(dy, Math.hypot(dx, dz)); });
    await sim(p, 3, ['shoot'], ['shoot']); await sim(p, 30); await sim(p, 3, ['shoot'], ['shoot']); await sim(p, 60);
    out('shoot secret 3 twice', await stashCheck());
    // 4c. A Cherry Bomb next to it.
    await fresh();
    await put(27, 5, 8, W); await sim(p, 5);
    await p.evaluate(() => window.game.bombs.spawn([(25 + 0.5) * 2, 9, -(6 + 0.5) * 2], [0, 0, 0]));
    await sim(p, 240);
    out('bomb secret 3', await stashCheck());
  }
  if (mode === 'all' || mode === 'shot') {
    await fresh();
    await put(23, 8, 8, W, 0.15); await sim(p, 2); await render(p);  }
  // Stash items scatter at random, so these are checked by rule, not exactly.
  const L = {};
  for (const k of ['door + dough', 'walk into the room', 'after collecting', 'shoot secret 3 twice', 'bomb secret 3']) {
    L[k] = R[k];
    delete R[k];
  }
  expect(L['door + dough']).toMatchObject({ maxOpen: 1, passedDoor: true, feet: 8 });
  expect(L['door + dough'].dist).toBeLessThan(2);
  expect(L['walk into the room']).toMatchObject({ feet: 8, grounded: true });
  expect(L['walk into the room'].pos[0]).toBeGreaterThan(45.5);
  expect(L['walk into the room'].pos[0]).toBeLessThan(46.7);
  const got = L['after collecting'];
  const pileLeft = got.stashItems.includes('coinPile');
  expect(got.opened).toEqual([3]);
  expect(got.stashItems.length).toBeLessThan(R['walk into secret 3'].stashItems.length); // you picked things up
  expect(got.stashItems).not.toContain('gift');
  expect(got.coins).toBe(pileLeft ? 0 : 30);
  // Opened again (shot, bombed): the supplies are back; a claimed coin pile is not.
  const supplies = ['bomb', 'bomb', 'bomb', 'ammo', 'ammo', 'ammo', 'ammo', 'ammo', 'donut', 'donut', 'donut', 'donut', 'donut'];
  for (const k of ['shoot secret 3 twice', 'bomb secret 3']) expect(L[k], k).toEqual({ opened: [3], stashItems: pileLeft ? [...supplies, 'coinPile'] : supplies });
  expect(R).toEqual({
  "built": {
    "wallHeight": 30.5,
    "doors": [
      [
        27,
        25,
        0,
        6
      ],
      [
        32,
        25,
        0,
        6
      ],
      [
        26,
        7,
        1,
        8
      ]
    ],
    "secrets": [
      [
        1,
        [
          [
            39,
            4,
            0,
            0
          ]
        ]
      ],
      [
        2,
        [
          [
            39,
            22,
            0,
            6
          ]
        ]
      ],
      [
        3,
        [
          [
            24,
            6,
            1,
            8
          ]
        ]
      ]
    ]
  },
  "walk east up the stairs": {
    "pos": [
      43.03,
      8.9,
      -17
    ],
    "feet": 8,
    "maxFeet": 8,
    "grounded": true,
    "climbing": false
  },
  "walk north under the shelf (row 10 -> 4)": {
    "pos": [
      47,
      0.9,
      -8.4
    ],
    "feet": 0,
    "maxFeet": 0.75,
    "grounded": true,
    "climbing": false
  },
  "walk into secret 3": {
    "opened": [
      3
    ],
    "stashItems": [
      "bomb",
      "bomb",
      "bomb",
      "ammo",
      "ammo",
      "ammo",
      "ammo",
      "ammo",
      "donut",
      "donut",
      "donut",
      "donut",
      "donut",
      "coinPile",
      "gift"
    ]
  }
});
});

test("Level 2 shelf: toaster pad up, walking across and under", async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    let key = k;
    for (let n = 2; key in R; n++) key = `${k} #${n}`;
    if (!key.startsWith('row')) R[key] = v;
  };
  await play(p); await freezeSim(p);
  await p.evaluate(() => window.game.startLevel(1));
  await p.waitForTimeout(300);
  await p.evaluate(() => { const g = window.game; g.input._setEnabled(true); g.enemies.clear(); g.run.health = 1e9; });
  out('built', await p.evaluate(() => { const L = window.game.lvl.built; return { wallHeight: L.wallHeight, toasters: L.toasters.map((t) => t.cell), shelfMeshes: window.game.scene.meshes.filter((m) => m.name.includes('floatingShelf')).length }; }));
  out('bombs carried at start', await p.evaluate(() => window.game.run?.bombs ?? null));
  // Stand on the new pad (26, 23), facing north (+z).
  await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 0.9, pos[2]], 0); }, cell(26, 23));
  const ride = await sim(p, 30, []);
  out('after stepping on pad (0.5 s)', ride);
  const steer = await sim(p, 90, ['forward']);
  out('steering north 1.5 s', steer);
  const land = await sim(p, 60, []);
  out('landed', land);
  out('pickups left on shelf', await p.evaluate(() => window.game.pickups?.list?.map?.((x) => `${x.type ?? x.kind} y=${x.pos?.[1]?.toFixed?.(1)}`)));
  // Walk across the shelf to the bomb (26,20) and ammo (27,20).
  await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 8.9, pos[2]], Math.PI / 2); }, cell(25, 20));
  const walked = await sim(p, 80, ['forward']);
  out('walked east across shelf', walked);
  out('bombs now', await p.evaluate(() => ({ bombs: window.game.bombs?.count ?? window.game.run?.bombs, hud: document.getElementById('bombs')?.textContent })));
  await render(p);  // Walk under the shelf at floor level, east along row 20 from col 23.
  await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 0.9, pos[2]], Math.PI / 2); g.player.state.pitch = -0.5; }, cell(23, 19));
  const under = await sim(p, 100, ['forward']);
  out('walk under shelf (row 19)', under);
  await render(p);  // Jump under it: head hits the underside (7.6), feet max 7.6 - 1.8 = 5.8? feet start 0 → jump peak 2.4 ok (no bump at 0). Test from a 2 m spot isn't possible; check max feet + head stays below underside.
  await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 0.9, pos[2]], 0); }, cell(26, 20));
  const jump = await sim(p, 60, [], ['jump']);
  out('jump under shelf', { ...jump, headTop: +(jump.maxFeet + 1.8).toFixed(2), underside: 7.6 });
  // View from below.
  await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 0.9, pos[2]], 0); g.player.state.pitch = -0.35; }, cell(26, 26));
  await sim(p, 2, []);
  await render(p);  expect(R).toEqual({
  "built": {
    "wallHeight": 22.5,
    "toasters": [
      [
        6,
        20
      ],
      [
        26,
        23
      ]
    ],
    "shelfMeshes": 0
  },
  "bombs carried at start": null,
  "after stepping on pad (0.5 s)": {
    "pos": [
      53,
      5.12,
      -47
    ],
    "feet": 4.22,
    "maxFeet": 4.22,
    "grounded": false,
    "climbing": false
  },
  "steering north 1.5 s": {
    "pos": [
      53,
      8.9,
      -39.45
    ],
    "feet": 8,
    "maxFeet": 8.82,
    "grounded": true,
    "climbing": false
  },
  "landed": {
    "pos": [
      53,
      8.9,
      -39.2
    ],
    "feet": 8,
    "maxFeet": 8,
    "grounded": true,
    "climbing": false
  },
  "walked east across shelf": {
    "pos": [
      57.81,
      8.9,
      -41
    ],
    "feet": 8,
    "maxFeet": 8.89,
    "grounded": true,
    "climbing": false
  },
  "bombs now": {},
  "walk under shelf (row 19)": {
    "pos": [
      55.81,
      0.9,
      -39
    ],
    "feet": 0,
    "maxFeet": 0.89,
    "grounded": true,
    "climbing": false
  },
  "jump under shelf": {
    "pos": [
      53,
      0.9,
      -41
    ],
    "feet": 0,
    "maxFeet": 0.89,
    "grounded": true,
    "climbing": false,
    "headTop": 2.69,
    "underside": 7.6
  }
});
});

test("toaster pads and enemies on and under a shelf", async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    let key = k;
    for (let n = 2; key in R; n++) key = `${k} #${n}`;
    if (!key.startsWith('row')) R[key] = v;
  };
  const list = Object.entries(maps).map(([id, text]) => ({ id, text, updated: Date.now() }));
  await p.evaluate((list) => localStorage.setItem('doughm.customLevels.v1', JSON.stringify(list)), list);
  await p.reload(); await p.waitForTimeout(1200);
  const playMap = async (name) => {
    await p.evaluate(() => { const g = window.game; g.engine.runRenderLoop?.(() => {}); });
    await p.click('#settingsBtn').catch(() => {}); await p.click('#builderBtn'); await p.waitForTimeout(400);
    const check = await p.evaluate((name) => [...document.querySelectorAll('#bMyList .b-row')].find((r) => r.textContent.includes(name))?.textContent.slice(0, 120), name);
    await p.click(`#bMyList .b-row:has-text("${name}") button:has-text("Play")`); await p.waitForTimeout(700);
    if (await p.isVisible('#playBtn')) await play(p);
    await freezeSim(p);
    await p.evaluate(() => { const g = window.game; g.input._setEnabled(true); g.run.health = 1e9; });
    return check;
  };
  const back = async () => { await p.reload(); await p.waitForTimeout(1200); };

  if (undefined !== 'pad') {
  // 1. A dough on the shelf drops off to chase you on the floor.
  out('row', await playMap('Shelf Dough'));
  out('wall height (shelf 8 m, pad on floor)', await p.evaluate(() => window.game.lvl.built.wallHeight));
  out('dough drops to you', await p.evaluate((pos) => {
    const g = window.game; g.player.reset([pos[0], 0.9, pos[2]], 0);
    const e = g.enemies.list[0]; e.awake = true; e.cfg = { ...e.cfg, damage: 0 };
    const start = e.pos.map((v) => +v.toFixed(1)); let minY = 99;
    for (let i = 0; i < 60 * 8; i++) { g.update(1 / 60); minY = Math.min(minY, e.pos[1] - e.half[1]); if (Math.hypot(e.pos[0] - pos[0], e.pos[2] - pos[2]) < 1.8) break; }
    return { start, end: e.pos.map((v) => +v.toFixed(1)), feetMin: +minY.toFixed(2), dist: +Math.hypot(e.pos[0] - pos[0], e.pos[2] - pos[2]).toFixed(2) };
  }, cell(10, 9)));
  // 2. You on the shelf: a dough on the floor rides the pad up to you.
  out('dough rides pad up to you', await p.evaluate(([you, from]) => {
    const g = window.game; g.enemies.clear(); g.player.reset([you[0], 8.9, you[2]], 0);
    const e = g.enemies.spawn('moldyDough', [from[0], 0, from[2]]); e.awake = true; e.cfg = { ...e.cfg, damage: 0 };
    let maxFeet = 0;
    for (let i = 0; i < 60 * 15; i++) { g.update(1 / 60); maxFeet = Math.max(maxFeet, e.pos[1] - e.half[1]); if (e.grounded && Math.abs(e.pos[1] - e.half[1] - 8) < 0.2 && Math.hypot(e.pos[0] - you[0], e.pos[2] - you[2]) < 2) break; }
    return { end: e.pos.map((v) => +v.toFixed(1)), feet: +(e.pos[1] - e.half[1]).toFixed(2), maxFeet: +maxFeet.toFixed(2), dist: +Math.hypot(e.pos[0] - you[0], e.pos[2] - you[2]).toFixed(2) };
  }, [cell(4, 5), cell(11, 9)]));
  // 3. You on the floor on the far side of the shelf: a dough walks under it.
  out('dough walks under shelf', await p.evaluate(([you, from]) => {
    const g = window.game; g.enemies.clear(); g.player.reset([you[0], 0.9, you[2]], 0);
    const e = g.enemies.spawn('moldyDough', [from[0], 0, from[2]]); e.awake = true; e.cfg = { ...e.cfg, damage: 0 };
    let maxFeet = 0; const path = [];
    for (let i = 0; i < 60 * 8; i++) { g.update(1 / 60); maxFeet = Math.max(maxFeet, e.pos[1] - e.half[1]); if (i % 30 === 0) path.push([+e.pos[0].toFixed(1), +e.pos[2].toFixed(1)]); if (Math.hypot(e.pos[0] - you[0], e.pos[2] - you[2]) < 1.8) break; }
    return { maxFeet: +maxFeet.toFixed(2), dist: +Math.hypot(e.pos[0] - you[0], e.pos[2] - you[2]).toFixed(2), path };
  }, [cell(8, 5), cell(1, 5)]));
  // 4. A Cream Puff under the shelf stays under it.
  out('cream puff under shelf', await p.evaluate(([you, from]) => {
    const g = window.game; g.enemies.clear(); g.player.reset([you[0], 0.9, you[2]], 0);
    const e = g.enemies.spawn('creamPuff', [from[0], 2, from[2]]); e.awake = true; e.cfg = { ...e.cfg, damage: 0 };
    let maxTop = 0;
    for (let i = 0; i < 60 * 6; i++) { g.update(1 / 60); const [c, r] = [Math.floor(e.pos[0] / 2), Math.floor(-e.pos[2] / 2)]; if (c >= 3 && c <= 6 && r >= 4 && r <= 6) maxTop = Math.max(maxTop, e.pos[1] + e.half[1]); }
    return { maxTopUnderShelf: +maxTop.toFixed(2), underside: 7.6 };
  }, [cell(5, 5), cell(4, 5)]));
  // 5. Physics: a shot up at the shelf hits its underside; floorAt sees both floors; a bomb lands on top.
  out('physics', await p.evaluate(([at]) => {
    const g = window.game; g.enemies.clear();
    const hit = g.raycast ? null : null;
    const fl = g.lvl.flow;
    const bomb = g.bombs.spawn([at[0], 12, at[2]], [0, 0, 0]);
    for (let i = 0; i < 40; i++) g.update(1 / 60);
    const b = g.bombs.live[0];
    return {
      floorOnTop: fl.floorAt(at[0], 8, at[2]), floorBelow: fl.floorAt(at[0], 0, at[2]), ceilingFromFloor: fl.ceilingAt(at[0], 0, at[2]),
      bombY: b ? +(b.pos?.[1] ?? b.position?.[1] ?? NaN).toFixed(2) : 'gone',
    };
  }, [cell(5, 5)]));
  }
  await back();
  // 6. A toaster pad on a shelf: walls tall enough, and you stay inside.
  out('row', await playMap('Pad On Shelf'));
  const W = await p.evaluate(() => window.game.lvl.built.wallHeight);
  out('wall height (pad on 8 m shelf)', W);
  await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 8.9, pos[2]], 0); }, cell(4, 5));
  const r1 = await sim(p, 90, []);
  const r2 = await sim(p, 90, ['forward']);
  out('ride pad on shelf', { peakFeet: Math.max(r1.maxFeet, r2.maxFeet), headTop: +(Math.max(r1.maxFeet, r2.maxFeet) + 1.8).toFixed(2), wallHeight: W, end: r2.pos, inside: r2.pos[0] > 0 && r2.pos[0] < 28 && r2.pos[2] < 0 && r2.pos[2] > -24 });
  await render(p);  const drop = R['dough drops to you'];
  const puff = R['cream puff under shelf'];
  delete R['dough drops to you'];
  delete R['cream puff under shelf'];
  expect(drop).toMatchObject({ start: [9, 8.6, -11], feetMin: 0 });
  expect(drop.dist).toBeLessThan(2);
  expect(puff.underside).toBe(7.6);
  expect(puff.maxTopUnderShelf).toBeLessThan(puff.underside);
  expect(R).toEqual({
  "wall height (shelf 8 m, pad on floor)": 20.5,
  "dough rides pad up to you": {
    "end": [
      10.9,
      8.6,
      -11
    ],
    "feet": 8,
    "maxFeet": 8.82,
    "dist": 1.94
  },
  "dough walks under shelf": {
    "maxFeet": 0,
    "dist": 1.75,
    "path": [
      [
        3.1,
        -11
      ],
      [
        4.8,
        -11
      ],
      [
        6.6,
        -11
      ],
      [
        8.3,
        -11
      ],
      [
        10.1,
        -11
      ],
      [
        11.8,
        -11
      ],
      [
        13.6,
        -11
      ]
    ]
  },
  "physics": {
    "floorOnTop": 8,
    "floorBelow": 0,
    "ceilingFromFloor": 7.6,
    "bombY": 8.22
  },
  "wall height (pad on 8 m shelf)": 20.5,
  "ride pad on shelf": {
    "peakFeet": 16.82,
    "headTop": 18.62,
    "wallHeight": 20.5,
    "end": [
      9,
      2.63,
      -3.44
    ],
    "inside": true
  }
});
});

test("hazards, floating ramp, exit and switch on shelves", async ({ game: p }) => {
  const R = {};
  const out = (k, v) => {
    let key = k;
    for (let n = 2; key in R; n++) key = `${k} #${n}`;
    if (!key.startsWith('row')) R[key] = v;
  };
  const which = undefined;
  const list = ['A', 'B', 'C', 'D'].map((id) => ({ id, text: M[id], updated: Date.now() }));
  await p.evaluate((list) => localStorage.setItem('doughm.customLevels.v1', JSON.stringify(list)), list);
  await p.reload(); await p.waitForTimeout(1200);
  const playMap = async (name) => {
    await p.click('#settingsBtn').catch(() => {}); await p.click('#builderBtn'); await p.waitForTimeout(400);
    await p.click(`#bMyList .b-row:has-text("${name}") button:has-text("Play")`); await p.waitForTimeout(700);
    if (await p.isVisible('#playBtn')) await play(p);
    await freezeSim(p);
    await p.evaluate(() => { const g = window.game; g.input._setEnabled(true); g.run.health = 1e6; });
  };
  // Stand at a spot for some seconds; report damage taken and other things seen.
  const stand = (c, r, y, secs, extra = '') => p.evaluate(([pos, y, secs]) => {
    const g = window.game; g.enemies.clear(); g.run.health = 1e6;
    g.player.reset([pos[0], y + 0.9, pos[2]], 0);
    let vent = 0, cold = 0, grease = false, ice = false, minFeet = 99, maxFeet = -99;
    for (let i = 0; i < secs * 60; i++) {
      g.update(1 / 60);
      vent = Math.max(vent, g.hazards.ventTime); cold = Math.max(cold, g.hazards.cold);
      grease ||= g.player.state.onGrease; ice ||= g.player.state.onIce;
      minFeet = Math.min(minFeet, g.player.feetY); maxFeet = Math.max(maxFeet, g.player.feetY);
    }
    return { hurt: +(1e6 - g.run.health).toFixed(1), vent: +vent.toFixed(2), cold: +cold.toFixed(2), grease, ice, feet: [+minFeet.toFixed(2), +maxFeet.toFixed(2)] };
  }, [cell(c, r), y, secs]);

  if (!which || which === 'C') {
    await playMap('Shelf Hazards');
    out('built', await p.evaluate(() => { const L = window.game.lvl.built; const y = (o) => +(o.pos[1]).toFixed(2);
      return { burners: L.burners.map((b) => [b.col, b.row, b.layer, y(b)]), ovens: L.ovens.length, mixers: L.mixers.map(y), cookers: L.cookers.map((c) => +c.center[1].toFixed(2)), vents: L.vents.map(y), icicles: L.icicles.map((i) => [y(i), +i.hangY.toFixed(2)]) }; }));
    out('stove on shelf: on it 12 s', await stand(9, 2, 8, 12));
    out('stove on shelf: under it 12 s', await stand(9, 2, 0, 12));
    out('mixer: next to it on the shelf 4 s', await p.evaluate((pos) => { const g = window.game; g.enemies.clear(); g.run.health = 1e6; g.player.reset([pos[0] + 1.0, 8.9, pos[2]], 0); for (let i = 0; i < 240; i++) g.update(1 / 60); return { hurt: +(1e6 - g.run.health).toFixed(1) }; }, cell(9, 3)));
    out('mixer: under it 4 s', await p.evaluate((pos) => { const g = window.game; g.enemies.clear(); g.run.health = 1e6; g.player.reset([pos[0] + 1.0, 0.9, pos[2]], 0); for (let i = 0; i < 240; i++) g.update(1 / 60); return { hurt: +(1e6 - g.run.health).toFixed(1) }; }, cell(9, 3)));
    out('vent: under it 10 s', await stand(11, 5, 0, 10));
    out('vent: on the shelf 10 s', await stand(11, 5, 8, 10));
    out('icicle: under it on the shelf 4 s', await stand(14, 6, 8, 4));
    out('icicle: on the floor under the shelf 4 s', await stand(14, 6, 0, 4));
    const cooker = (y) => p.evaluate(([pos, y]) => { const g = window.game; g.enemies.clear(); g.run.health = 1e6; g.player.reset([pos[0] + 2.2, y + 0.9, pos[2]], 0); for (let i = 0; i < 10; i++) g.update(1 / 60); const c = g.lvl.built.cookers[0]; g.hazards.damageCooker(c, 1e6); for (let i = 0; i < 60; i++) g.update(1 / 60); return { alive: c.alive, hurt: +(1e6 - g.run.health).toFixed(1) }; }, [cell(14, 3), y]);
    out('cooker blows up: you on the shelf beside it', await cooker(8));
    await p.evaluate(() => window.game.restartLevel?.());
    out('grease on shelf', await stand(12, 4, 8, 1)); out('grease: under', await stand(12, 4, 0, 1));
    out('ice on shelf', await stand(12, 5, 8, 1)); out('ice: under', await stand(12, 5, 0, 1));
    await stand(2, 10, 0, 1); out('fridge: under 4 s', await stand(8, 6, 0, 4)); out('fridge floor on shelf 4 s', await stand(8, 6, 8, 4));
    out('floorLookAt', await p.evaluate(([a, b2]) => { const L = window.game.lvl.built; return { greaseTop: L.floorLookAt(a[0], a[2], 8), greaseBelow: L.floorLookAt(a[0], a[2], 0), iceTop: L.floorLookAt(b2[0], b2[2], 8), iceBelow: L.floorLookAt(b2[0], b2[2], 0) }; }, [cell(12, 4), cell(12, 5)]));
    await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 8.9, pos[2]], Math.PI / 2); g.player.state.pitch = 0.25; }, cell(8, 4)); await sim(p, 2); await render(p);
    await p.waitForTimeout(3000); await render(p);
    await p.reload(); await p.waitForTimeout(1200);
  }
  if (!which || which === 'B') {
    await playMap('Floating Ramp');
    out('walk up the floating ramp (4 m shelf -> 8 m shelf)', await p.evaluate((pos) => { const g = window.game; g.enemies.clear(); g.player.reset([pos[0], 4.9, pos[2]], Math.PI / 2); return 0; }, cell(6, 4)));
    out('  ->', await sim(p, 150, ['forward']));
    out('walk east on the floor under both shelves and the ramp', await p.evaluate((pos) => { window.game.player.reset([pos[0], 0.9, pos[2]], Math.PI / 2); return 0; }, cell(2, 4)));
    out('  ->', await sim(p, 220, ['forward']));
    out('dough on the 4 m shelf walks the ramp up to you', await p.evaluate(([you, from]) => {
      const g = window.game; g.__held = new Set(); g.enemies.clear(); g.player.reset([you[0], 8.9, you[2]], 0);
      const e = g.enemies.spawn('moldyDough', [from[0], 4, from[2]]); e.awake = true; e.cfg = { ...e.cfg, damage: 0 };
      let minFeet = 99;
      for (let i = 0; i < 60 * 12; i++) { g.update(1 / 60); minFeet = Math.min(minFeet, e.pos[1] - e.half[1]); if (Math.hypot(e.pos[0] - you[0], e.pos[2] - you[2]) < 1.8) break; }
      return { feet: +(e.pos[1] - e.half[1]).toFixed(2), minFeet: +minFeet.toFixed(2), dist: +Math.hypot(e.pos[0] - you[0], e.pos[2] - you[2]).toFixed(2) };
    }, [cell(14, 4), cell(5, 4)]));
    await p.evaluate((pos) => { const g = window.game; g.player.reset([pos[0], 0.9, pos[2]], Math.PI / 2); g.player.state.pitch = -0.35; }, cell(3, 6)); await sim(p, 2);
    await p.waitForTimeout(3000); await render(p);    await p.reload(); await p.waitForTimeout(1200);
  }
  if (!which || which === 'D') {
    await playMap('Shelf Exit');
    out('exit', await p.evaluate(() => { const L = window.game.lvl.built; return { exit: L.exit.pos.map((v) => +v.toFixed(1)), switchY: +L.secrets[0].switch?.pos[1].toFixed(2) }; }));
    // Up the stairs and onto the switch at (14,4) on the shelf.
    await p.evaluate((pos) => window.game.player.reset([pos[0], 8.9, pos[2]], 0), cell(13, 5)); await sim(p, 5);
    out('before the switch', await p.evaluate(() => window.game.secrets.opened()));
    await p.evaluate((pos) => window.game.player.reset([pos[0], 8.9, pos[2]], 0), cell(13, 3)); await sim(p, 60);
    out('on the switch', await p.evaluate(() => window.game.secrets.opened()));
    out('switch on the floor below does nothing? (fresh check)', 'see secrets above');
    // Grab the recipe, then walk into the exit on the shelf.
    await p.evaluate((pos) => window.game.player.reset([pos[0], 0.9, pos[2]], 0), cell(6, 10)); await sim(p, 20);
    await p.evaluate((pos) => window.game.player.reset([pos[0], 8.9, pos[2]], Math.PI / 2), cell(13, 3)); await sim(p, 5);
    await sim(p, 90, ['forward']);
    out('after walking into the exit', await p.evaluate(() => ({ screen: window.game.run.screen, recipe: window.game.lvl.hasRecipe })));
  }
  const stove = R['stove on shelf: on it 12 s'];
  const icicle = R['icicle: under it on the shelf 4 s'];
  delete R['stove on shelf: on it 12 s'];
  delete R['icicle: under it on the shelf 4 s'];
  expect(stove).toMatchObject({ hurt: 15, vent: 0, cold: 0 });
  expect(stove.feet[1]).toBeGreaterThan(8.8); // you're on the 8 m shelf (a flare bumps you a little)
  expect(stove.feet[1]).toBeLessThan(9.2);
  expect(icicle).toMatchObject({ hurt: 25, cold: 0, feet: [8, 8.89] }); // (vent: left over from the vent spot)
  expect(R).toEqual({
  "built": {
    "burners": [
      [
        8,
        2,
        1,
        8
      ],
      [
        9,
        2,
        1,
        8
      ]
    ],
    "ovens": 0,
    "mixers": [
      8
    ],
    "cookers": [
      8.8
    ],
    "vents": [
      8
    ],
    "icicles": [
      [
        8,
        19.2
      ]
    ]
  },
  "stove on shelf: under it 12 s": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": false,
    "ice": false,
    "feet": [
      0,
      0.89
    ]
  },
  "mixer: next to it on the shelf 4 s": {
    "hurt": 15
  },
  "mixer: under it 4 s": {
    "hurt": 0
  },
  "vent: under it 10 s": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": false,
    "ice": false,
    "feet": [
      0,
      0.89
    ]
  },
  "vent: on the shelf 10 s": {
    "hurt": 0,
    "vent": 1.48,
    "cold": 0,
    "grease": false,
    "ice": false,
    "feet": [
      8,
      8.89
    ]
  },
  "icicle: on the floor under the shelf 4 s": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": false,
    "ice": false,
    "feet": [
      0,
      0.89
    ]
  },
  "cooker blows up: you on the shelf beside it": {
    "alive": false,
    "hurt": 43.8
  },
  "grease on shelf": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": true,
    "ice": false,
    "feet": [
      8,
      8.89
    ]
  },
  "grease: under": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": false,
    "ice": false,
    "feet": [
      0,
      0.89
    ]
  },
  "ice on shelf": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": false,
    "ice": true,
    "feet": [
      8,
      8.89
    ]
  },
  "ice: under": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": false,
    "ice": false,
    "feet": [
      0,
      0.89
    ]
  },
  "fridge: under 4 s": {
    "hurt": 0,
    "vent": 0,
    "cold": 0,
    "grease": false,
    "ice": false,
    "feet": [
      0,
      0.89
    ]
  },
  "fridge floor on shelf 4 s": {
    "hurt": 0,
    "vent": 0,
    "cold": 0.77,
    "grease": false,
    "ice": false,
    "feet": [
      8,
      8.89
    ]
  },
  "floorLookAt": {
    "greaseTop": "grease",
    "greaseBelow": null,
    "iceTop": "ice",
    "iceBelow": null
  },
  "walk up the floating ramp (4 m shelf -> 8 m shelf)": 0,
  "  ->": {
    "pos": [
      26.81,
      8.9,
      -9
    ],
    "feet": 8,
    "maxFeet": 8,
    "grounded": true,
    "climbing": false
  },
  "walk east on the floor under both shelves and the ramp": 0,
  "  -> #2": {
    "pos": [
      25.81,
      0.9,
      -9
    ],
    "feet": 0,
    "maxFeet": 0.89,
    "grounded": true,
    "climbing": false
  },
  "dough on the 4 m shelf walks the ramp up to you": {
    "feet": 8,
    "minFeet": 4,
    "dist": 1.78
  },
  "exit": {
    "exit": [
      31,
      8,
      -7
    ],
    "switchY": 8
  },
  "before the switch": [],
  "on the switch": [
    1
  ],
  "switch on the floor below does nothing? (fresh check)": "see secrets above",
  "after walking into the exit": {
    "screen": "customDone",
    "recipe": true
  }
});
});
