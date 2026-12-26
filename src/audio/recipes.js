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
};

/**
 * How much each sound matters when every voice is busy (see sound.js): a new
 * sound can take the place of one with a lower number. 2: warnings, getting
 * hurt, low health. 1 (the default): guns, hits, pickups. 0: footsteps, clicks.
 */
export const PRIORITY = { hurt: 2, lowHealth: 2, click: 0 };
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
  return out;
}
