// Doors ('D'): slide up when you get close and shut again a few seconds
// after you leave. Enemies can't open them, but they can walk through one
// you're holding open. A door never closes on you or an enemy standing in
// the doorway.
//
// The meshes and colliders come from buildLevel; this just decides when each
// door moves. Locked doors ('J' 'N' 'Q') work the same, but only open for
// you once you hold their key (a cookie cutter of the same color); until
// then, nobody gets through. Main levels use CONFIG.doors; a custom level's 'doors:' line
// can change how close you get and how long they stay open.
import { CONFIG } from '../config.js';

const DR = CONFIG.doors;

export function createDoors() {
  let doors = [];
  let openDistance = DR.openDistance;
  let closeDelay = DR.closeDelay;

  /** Use a new level's doors (from buildLevel) and its timing, if it has its own. */
  function setLevel(built) {
    const timing = built.level.doorTiming;
    openDistance = timing?.openDistance ?? DR.openDistance;
    closeDelay = timing?.closeDelay ?? DR.closeDelay;
    doors = built.doors.map((d) => ({ d, want: false, away: Infinity, noted: -Infinity }));
    reset();
  }

  /** Every door shut, right away (new level, respawn). */
  function reset() {
    for (const s of doors) {
      s.want = false;
      s.away = Infinity;
      s.noted = -Infinity; // a fresh life gets the "Locked" banner again
      s.d.setAmount(0);
      s.d.setPassable(false);
    }
  }

  const overlaps = (pos, half, d) =>
    pos[0] + half[0] > d.min[0] &&
    pos[0] - half[0] < d.max[0] &&
    pos[2] + half[2] > d.min[2] &&
    pos[2] - half[2] < d.max[2] &&
    pos[1] + half[1] > d.min[1] &&
    pos[1] - half[1] < d.max[1];

  /**
   * Move the doors. `player` has state.position and half; `enemies` is the
   * enemy list (each with pos and half). Returns true if any door changed
   * whether enemies can path through it (so the flow field needs redoing).
   */
  let time = 0;
  /**
   * The color of a locked door you just walked up to without its key, if any
   * (set by tick, at most once every CONFIG.keys.lockedNote seconds per door).
   */
  let lockedNear = null;
  /** Where doors started opening this tick (Step 30: their sound). */
  const opened = [];

  function tick(dt, player, enemies, hasKey = () => true) {
    let changed = false;
    opened.length = 0;
    time += dt;
    lockedNear = null;
    const p = player.state.position;
    const feet = p[1] - player.half[1];
    for (const s of doors) {
      const { d } = s;
      let near = Math.hypot(p[0] - d.pos[0], p[2] - d.pos[2]) <= openDistance && feet > d.floor - d.height && feet < d.floor + d.height;
      if (near && d.lock && !hasKey(d.lock)) {
        near = false; // locked: it won't open for you
        if (time - s.noted >= CONFIG.keys.lockedNote) lockedNear = d.lock;
        s.noted = time;
      }
      s.away = near ? 0 : s.away + dt;
      let blocked = overlaps(p, player.half, d);
      for (let i = 0; !blocked && i < enemies.length; i++) blocked = overlaps(enemies[i].pos, enemies[i].half, d);
      const want = near || s.away < closeDelay || (blocked && d.amount > 0);
      if (want !== s.want) {
        if (want) opened.push([d.pos[0], d.floor + 1, d.pos[2]]);
        s.want = want;
        d.setPassable(want);
        changed = true;
      }
      const step = dt / DR.slideTime;
      if (want && d.amount < 1) d.setAmount(d.amount + step);
      else if (!want && d.amount > 0) d.setAmount(d.amount - step);
    }
    return changed;
  }

  return {
    setLevel,
    reset,
    tick,
    /** For tests. */
    get list() {
      return doors.map((s) => ({ col: s.d.col, row: s.d.row, lock: s.d.lock, amount: s.d.amount, open: s.want, away: s.away }));
    },
    get lockedNear() {
      return lockedNear;
    },
    /** Doors that started opening on the last tick: [x, y, z] each. */
    get opened() {
      return opened;
    },
    get timing() {
      return { openDistance, closeDelay };
    },
  };
}
