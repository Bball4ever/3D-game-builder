// Step 30: sound effects, all made in code with Web Audio (see recipes.js).
//
// - Sound starts on the first click or key press (browsers need one). Before
//   that, play() only records the event in `log`.
// - Each sound is drawn once into an AudioBuffer when sound starts, and every
//   play reuses it: a play only makes a BufferSource -> gain -> panner chain,
//   which is let go when it ends.
// - At most CONFIG.sound.maxVoices sounds play at once, and at most perSound of
//   the same one; a new sound past either cap is skipped.
// - Volume chain: each sound -> effects -> master -> speakers. A music gain
//   sits next to effects, ready for music later.
// - Settings (master, effects, mute) are saved with the other settings
//   (input/settings.js); Reset to defaults restores them.
// - Each sound has a priority (PRIORITY): when every voice is busy, a new sound
//   takes the place of the oldest lower-priority one, so gunfire can never
//   drown out an attack warning.
import { CONFIG } from '../config.js';
import { getSound, onChange } from '../input/settings.js';
import { PRIORITY, RECIPES, render } from './recipes.js';

const S = CONFIG.sound;

export function createSound() {
  let ctx = null;
  let master = null;
  let effects = null;
  let music = null;
  const buffers = new Map();
  const playing = []; // { name, src, end }
  const log = [];
  let settings = getSound();
  onChange(() => {
    settings = getSound();
    applyVolumes();
  });
  let listener = { pos: [0, 0, 0], yaw: 0 };

  function applyVolumes() {
    if (!ctx) return;
    master.gain.value = settings.muted ? 0 : settings.master;
    effects.gain.value = settings.effects;
  }

  /** Start sound (on a click or key press). Safe to call more than once. */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    effects = ctx.createGain();
    music = ctx.createGain(); // (nothing plays into it yet: room for music)
    effects.connect(master);
    music.connect(master);
    master.connect(ctx.destination);
    applyVolumes();
    // Draw every sound once.
    for (const [name, layers] of Object.entries(RECIPES)) {
      const data = render(layers, ctx.sampleRate, name.length * 7919);
      const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buf.copyToChannel(data, 0);
      buffers.set(name, buf);
    }
  }
  const onGesture = () => unlock();
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('keydown', onGesture, true);

  function prune(now) {
    for (let i = playing.length - 1; i >= 0; i--) if (playing[i].end <= now) playing.splice(i, 1);
  }

  /**
   * Play a sound by name. `pan` -1 (left) to 1 (right), `volume` 0-1, `rate`
   * pitch (1 = as made). Returns true if it played.
   */
  function play(name, { pan = 0, volume = 1, rate = 1 } = {}) {
    if (!RECIPES[name]) return false;
    const now = ctx ? ctx.currentTime : performance.now() / 1000;
    log.push({ name, pan: Math.round(pan * 100) / 100, t: now });
    if (log.length > S.logSize) log.shift();
    if (!ctx || ctx.state !== 'running' || settings.muted) return false;
    prune(now);
    let same = 0;
    for (const v of playing) if (v.name === name) same++;
    if (same >= S.perSound) return false;
    const prio = PRIORITY[name] ?? 1;
    if (playing.length >= S.maxVoices) {
      // Full: take the place of the oldest sound that matters less, or skip.
      let k = -1;
      for (let i = 0; i < playing.length; i++) if (playing[i].prio < prio && (k < 0 || playing[i].prio < playing[k].prio)) k = i;
      if (k < 0) return false;
      const [old] = playing.splice(k, 1);
      old.src.onended = null;
      try {
        old.src.stop();
      } catch {
        // already stopped
      }
      old.chain.forEach((n) => n.disconnect());
    }
    const buf = buffers.get(name);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = volume;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(g).connect(p).connect(effects);
    const chain = [src, g, p];
    src.onended = () => chain.forEach((n) => n.disconnect());
    src.start();
    playing.push({ name, src, chain, prio, end: now + buf.duration / rate });
    return true;
  }

  /**
   * Pan toward a spot in the world: left or right of where you're facing, a
   * little quieter far away.
   */
  function panTo(pos) {
    const dx = pos[0] - listener.pos[0];
    const dz = pos[2] - listener.pos[2];
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return { pan: 0, dist: 0 };
    // Facing (sin yaw, cos yaw); right is (cos yaw, -sin yaw).
    const right = (dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw)) / len;
    return { pan: Math.max(-1, Math.min(1, right)), dist: len };
  }
  /** Play a sound from a spot in the world (panned toward it, quieter far off; nothing past maxDistance). */
  function playAt(name, pos, o = {}) {
    const { pan, dist } = panTo(pos);
    if (dist > S.maxDistance) return false;
    const fade = 1 / (1 + Math.max(0, dist - S.fullVolumeDistance) / S.halfVolumeDistance);
    return play(name, { ...o, pan: pan * S.panAmount, volume: (o.volume ?? 1) * fade });
  }

  return {
    play,
    playAt,
    unlock,
    /** Where you are and which way you face (for playAt). */
    setListener(pos, yaw) {
      listener = { pos, yaw };
    },
    get settings() {
      return { ...settings };
    },
    /** For tests: the last events played (or tried before sound started). */
    log,
    /** For tests: how many sounds are playing right now. */
    get active() {
      if (!ctx) return 0;
      prune(ctx.currentTime);
      return playing.length;
    },
    /** For tests: how many of this sound are playing right now. */
    playingCount(name) {
      if (!ctx) return 0;
      prune(ctx.currentTime);
      return playing.filter((v) => v.name === name).length;
    },
    get state() {
      return ctx ? ctx.state : 'off';
    },
    get started() {
      return Boolean(ctx);
    },
    /** For tests: the gains as they are now. */
    get gains() {
      return ctx ? { master: master.gain.value, effects: effects.gain.value, music: music.gain.value } : null;
    },
    names: Object.keys(RECIPES),
    _unlock: unlock,
  };
}
