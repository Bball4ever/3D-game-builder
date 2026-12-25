// Step 30: every sound effect, made in code (no sound files). Each recipe draws
// one short sound into a plain array of samples, once, when sound starts; the
// game then plays that same buffer every time (see sound.js).
//
// A recipe is a list of layers mixed together. Each layer is one of:
//   { tone: [startHz, endHz], wave, len, attack, decay, vol }  a pitch sweep
//   { noise: true, len, attack, decay, vol, lowpass, highpass } a noise burst
// len, attack and decay are in seconds; decay is how fast it fades (bigger = longer).
// `delay` starts a layer later (s). Waves: 'sine', 'square', 'saw', 'tri'.

const tone = (from, to, len, o = {}) => ({ tone: [from, to], len, wave: 'sine', attack: 0.002, decay: len / 3, vol: 0.6, ...o });
const noise = (len, o = {}) => ({ noise: true, len, attack: 0.001, decay: len / 3, vol: 0.5, ...o });

export const RECIPES = {
  // --- Guns: each one different.
  gun_pistol: [noise(0.09, { lowpass: 3500, vol: 0.55 }), tone(900, 240, 0.07, { wave: 'square', vol: 0.18 })],
  gun_shotgun: [noise(0.32, { lowpass: 1800, decay: 0.09, vol: 0.8 }), tone(140, 50, 0.22, { vol: 0.5 })],
  gun_whisk: [noise(0.05, { highpass: 1500, vol: 0.35 }), tone(1700, 1100, 0.04, { wave: 'tri', vol: 0.2 })],
  gun_sniper: [noise(0.04, { vol: 0.9 }), noise(0.5, { lowpass: 1200, decay: 0.16, vol: 0.35, delay: 0.02 }), tone(2400, 600, 0.06, { wave: 'saw', vol: 0.15 })],
  gun_mortar: [tone(110, 40, 0.35, { vol: 0.8 }), noise(0.2, { lowpass: 600, vol: 0.5 })],
  gun_zapper: [tone(1400, 300, 0.18, { wave: 'saw', vol: 0.25 }), tone(1500, 320, 0.18, { wave: 'square', vol: 0.12 })],
  gun_chili: [tone(500, 1500, 0.08, { wave: 'tri', vol: 0.35 }), noise(0.06, { highpass: 2500, vol: 0.2, delay: 0.03 })],
  gun_croissant: [noise(0.25, { lowpass: 900, highpass: 300, attack: 0.08, decay: 0.08, vol: 0.4 }), tone(300, 520, 0.25, { wave: 'tri', vol: 0.12 })],
  gun_gumdrop: [tone(320, 180, 0.1, { wave: 'sine', vol: 0.5 }), noise(0.05, { lowpass: 1500, vol: 0.25 })],
  gun_baguette: [noise(0.45, { lowpass: 900, attack: 0.03, decay: 0.15, vol: 0.6 }), tone(200, 90, 0.3, { wave: 'saw', vol: 0.18 })],
  gun_frosting: [noise(0.06, { lowpass: 900, decay: 0.02, vol: 0.3 }), tone(420, 300, 0.05, { wave: 'sine', vol: 0.15 })], // (a soft splort: it fires 20 a second)
  gun_cutter: [noise(0.1, { highpass: 2500, attack: 0.02, decay: 0.03, vol: 0.35 }), tone(1100, 1600, 0.1, { wave: 'saw', vol: 0.12 })], // (a spinning whoosh)
  // --- Hits.
  hit: [tone(700, 500, 0.05, { wave: 'tri', vol: 0.35 })],
  hitCenter: [tone(1300, 1300, 0.06, { wave: 'sine', vol: 0.4 }), tone(1950, 1950, 0.08, { wave: 'sine', vol: 0.2, delay: 0.02 })],
  smack: [noise(0.14, { lowpass: 1400, highpass: 400, attack: 0.04, decay: 0.05, vol: 0.4 })],
  smackHit: [tone(160, 70, 0.12, { vol: 0.7 }), noise(0.06, { lowpass: 900, vol: 0.4 })],
  reloadDone: [noise(0.02, { highpass: 2000, vol: 0.5 }), noise(0.02, { highpass: 1500, vol: 0.5, delay: 0.07 })],
  enemyHurt: [noise(0.1, { lowpass: 700, decay: 0.04, vol: 0.4 }), tone(300, 200, 0.08, { vol: 0.2 })],
  enemyDeath: [tone(520, 90, 0.25, { wave: 'tri', vol: 0.4 }), noise(0.3, { lowpass: 900, attack: 0.02, decay: 0.1, vol: 0.45, delay: 0.05 })],
  hurt: [tone(120, 60, 0.2, { vol: 0.8 }), noise(0.12, { lowpass: 400, vol: 0.4 })],
  lowHealth: [tone(70, 55, 0.1, { vol: 0.7 }), tone(70, 55, 0.1, { vol: 0.5, delay: 0.18 })],
  click: [tone(1800, 1200, 0.025, { wave: 'tri', vol: 0.25 })],

  // --- Attack warnings (each played once, when the visual warning starts, panned toward it).
  warn_bite: [tone(220, 330, 0.12, { wave: 'saw', vol: 0.3 }), noise(0.1, { lowpass: 800, vol: 0.2 })], // a dough's gulp-in
  warn_spit: [tone(300, 700, 0.15, { wave: 'tri', vol: 0.35 })], // a Spitter winding up
  warn_fuse: [noise(0.5, { highpass: 3000, attack: 0.02, decay: 0.4, vol: 0.35 }), tone(900, 1400, 0.5, { wave: 'square', vol: 0.06 })], // a fizzing fuse
  warn_rear: [tone(90, 160, 0.35, { wave: 'saw', vol: 0.35 }), noise(0.3, { lowpass: 300, vol: 0.3 })], // a Stale Loaf rearing up: a creak
  warn_dive: [tone(1200, 500, 0.4, { wave: 'sine', vol: 0.35 })], // a Cream Puff's falling whistle
  warn_coil: [tone(150, 450, 0.3, { wave: 'saw', vol: 0.25 }), noise(0.25, { lowpass: 1500, highpass: 500, vol: 0.2 })], // a Pretzel Roller winding up
  warn_shield: [tone(500, 500, 0.06, { wave: 'square', vol: 0.25 }), tone(380, 380, 0.08, { wave: 'square', vol: 0.2, delay: 0.07 })], // a Waffle Guard's shield clank
  warn_rattle: [noise(0.04, { highpass: 1500, vol: 0.35 }), noise(0.04, { highpass: 1500, vol: 0.35, delay: 0.09 }), noise(0.04, { highpass: 1500, vol: 0.35, delay: 0.18 }), noise(0.04, { highpass: 1500, vol: 0.35, delay: 0.27 })], // a Sourdough Starter's jar rattling
  warn_swirl: [tone(400, 900, 0.3, { wave: 'tri', vol: 0.3 }), tone(600, 1300, 0.3, { wave: 'sine', vol: 0.15 })], // a Cinnamon Swirl spinning up
  warn_scoop: [tone(250, 120, 0.3, { wave: 'sine', vol: 0.45 })], // an Ice Cream Scoop gathering a throw
  warn_hop: [tone(200, 600, 0.18, { wave: 'sine', vol: 0.4 })], // a Jelly Bouncer's boing
  warn_crack: [noise(0.03, { highpass: 2000, vol: 0.6 }), noise(0.05, { highpass: 1200, vol: 0.4, delay: 0.06 })], // a Fortune Cookie cracking
  warn_pin: [tone(140, 280, 0.5, { wave: 'saw', vol: 0.35 })], // boss: the rolling pin raised
  warn_slam: [tone(80, 60, 0.6, { wave: 'saw', vol: 0.4 }), noise(0.5, { lowpass: 250, attack: 0.2, vol: 0.3 })], // boss: winding up a slam
  warn_summon: [tone(300, 600, 0.5, { wave: 'tri', vol: 0.3 }), tone(450, 900, 0.5, { wave: 'tri', vol: 0.2 })], // boss: calling helpers
  warn_lob: [tone(500, 250, 0.4, { wave: 'tri', vol: 0.35 })], // boss: winding up a lob
  warn_burner: [noise(0.4, { lowpass: 1200, attack: 0.15, decay: 0.2, vol: 0.35 })], // a burner about to flare: a gas whoosh building
  warn_vent: [noise(0.5, { highpass: 2500, attack: 0.1, decay: 0.3, vol: 0.3 })], // a frost vent's hiss
  warn_icicle: [noise(0.3, { highpass: 3000, vol: 0.25 }), tone(2600, 2400, 0.3, { wave: 'sine', vol: 0.08 })], // an icicle starting to shake

  // --- The world.
  spit: [noise(0.08, { lowpass: 1500, vol: 0.4 }), tone(500, 200, 0.06, { vol: 0.2 })],
  kernels: [noise(0.05, { highpass: 1000, vol: 0.5 }), noise(0.05, { highpass: 1000, vol: 0.4, delay: 0.04 }), noise(0.05, { highpass: 1000, vol: 0.35, delay: 0.09 })],
  blast: [noise(0.7, { lowpass: 700, decay: 0.2, vol: 0.9 }), tone(90, 35, 0.5, { vol: 0.7 })],
  bombFuse: [noise(0.03, { highpass: 3500, vol: 0.4 }), tone(2200, 2200, 0.02, { wave: 'square', vol: 0.08 })], // one fuse tick (they come faster as it burns down)
  bombThrow: [noise(0.15, { lowpass: 1200, highpass: 300, attack: 0.04, decay: 0.05, vol: 0.3 })],
  toaster: [tone(200, 900, 0.15, { wave: 'square', vol: 0.2 }), noise(0.05, { highpass: 2000, vol: 0.3 })],
  coin: [tone(1320, 1320, 0.06, { wave: 'square', vol: 0.15 }), tone(1980, 1980, 0.15, { wave: 'square', vol: 0.12, delay: 0.06 })],
  donut: [tone(500, 800, 0.15, { wave: 'sine', vol: 0.35 }), tone(800, 1100, 0.15, { wave: 'sine', vol: 0.25, delay: 0.1 })],
  pickup: [tone(700, 1000, 0.08, { wave: 'tri', vol: 0.3 })],
  key: [tone(1500, 1500, 0.05, { wave: 'tri', vol: 0.3 }), tone(2000, 2000, 0.05, { wave: 'tri', vol: 0.3, delay: 0.07 }), tone(2500, 2500, 0.12, { wave: 'tri', vol: 0.25, delay: 0.14 })],
  doorOpen: [noise(0.5, { lowpass: 500, attack: 0.08, decay: 0.25, vol: 0.35 }), tone(120, 100, 0.4, { wave: 'saw', vol: 0.08 })],
  doorLocked: [tone(180, 160, 0.08, { wave: 'square', vol: 0.25 }), tone(180, 160, 0.08, { wave: 'square', vol: 0.25, delay: 0.12 })],
  checkpoint: [tone(660, 660, 0.1, { wave: 'tri', vol: 0.3 }), tone(880, 880, 0.1, { wave: 'tri', vol: 0.3, delay: 0.1 }), tone(1320, 1320, 0.25, { wave: 'tri', vol: 0.3, delay: 0.2 })],
  exitOpen: [tone(440, 440, 0.15, { wave: 'tri', vol: 0.3 }), tone(660, 660, 0.15, { wave: 'tri', vol: 0.3, delay: 0.15 }), tone(880, 880, 0.4, { wave: 'tri', vol: 0.3, delay: 0.3 })],
  bossStart: [tone(110, 110, 0.8, { wave: 'saw', vol: 0.3 }), tone(165, 165, 0.8, { wave: 'saw', vol: 0.2 }), noise(0.6, { lowpass: 300, vol: 0.3 })],
  bossDown: [tone(440, 110, 0.9, { wave: 'saw', vol: 0.3 }), noise(0.8, { lowpass: 600, decay: 0.3, vol: 0.5, delay: 0.1 })],
  jump: [tone(250, 400, 0.08, { wave: 'sine', vol: 0.2 })],
  land: [noise(0.08, { lowpass: 400, vol: 0.5 }), tone(90, 60, 0.08, { vol: 0.4 })],
  dash: [noise(0.2, { lowpass: 2500, highpass: 400, attack: 0.02, decay: 0.07, vol: 0.4 })],
  step: [noise(0.05, { lowpass: 600, decay: 0.015, vol: 0.4 })],
  burn: [noise(0.4, { lowpass: 2000, decay: 0.12, vol: 0.5 }), tone(150, 90, 0.2, { wave: 'saw', vol: 0.15 })],
  sizzle: [noise(0.15, { highpass: 4000, decay: 0.05, vol: 0.3 })],
  icicleBreak: [noise(0.25, { highpass: 2500, decay: 0.08, vol: 0.5 }), tone(3000, 1800, 0.1, { wave: 'sine', vol: 0.15 })],
  mixerHit: [tone(300, 200, 0.12, { wave: 'square', vol: 0.3 }), noise(0.1, { lowpass: 1200, vol: 0.4 })],
};

/**
 * How much each sound matters when every voice is busy (see sound.js): a new
 * sound can take the place of one with a lower number. 2: warnings, getting
 * hurt, low health. 1 (the default): guns, hits, pickups. 0: footsteps, clicks.
 */
export const PRIORITY = { hurt: 2, lowHealth: 2, click: 0, step: 0, sizzle: 0 };
for (const name of Object.keys(RECIPES)) if (name.startsWith('warn_')) PRIORITY[name] = 2;

/** Draw one recipe at `rate` samples per second: returns a Float32Array. */
export function render(layers, rate, seed = 1) {
  const len = Math.max(...layers.map((l) => (l.delay ?? 0) + l.len));
  const out = new Float32Array(Math.ceil(len * rate));
  let s = seed >>> 0 || 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (const l of layers) {
    const start = Math.floor((l.delay ?? 0) * rate);
    const n = Math.floor(l.len * rate);
    let phase = 0;
    let lp = 0;
    let hpIn = 0;
    let hpOut = 0;
    const lpK = l.lowpass ? 1 - Math.exp((-2 * Math.PI * l.lowpass) / rate) : 1;
    const hpK = l.highpass ? Math.exp((-2 * Math.PI * l.highpass) / rate) : 0;
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / rate;
      const env = Math.min(1, t / l.attack) * Math.exp(-Math.max(0, t - l.attack) / l.decay) * Math.min(1, (n - i) / (0.004 * rate));
      let v;
      if (l.noise) {
        v = rand();
        lp += (v - lp) * lpK;
        v = lp;
        if (l.highpass) {
          hpOut = hpK * (hpOut + v - hpIn);
          hpIn = v;
          v = hpOut;
        }
      } else {
        const f = l.tone[0] * Math.pow(l.tone[1] / l.tone[0], t / l.len);
        phase += f / rate;
        const p = phase % 1;
        v = l.wave === 'square' ? (p < 0.5 ? 1 : -1) : l.wave === 'saw' ? 2 * p - 1 : l.wave === 'tri' ? 1 - 4 * Math.abs(p - 0.5) : Math.sin(2 * Math.PI * p);
      }
      out[start + i] += v * env * l.vol;
    }
  }
  // Never louder than 0.9 at its peak (so layers adding up can't clip).
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0.9) for (let i = 0; i < out.length; i++) out[i] *= 0.9 / peak;
  return out;
}
