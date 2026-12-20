// Doors ('D'): slide up when you get close and shut again a few seconds
// after you leave. Enemies can't open them, but they can walk through one
// you're holding open. A door never closes on you or an enemy standing in
// the doorway.
//
// The meshes and colliders come from buildLevel; this just decides when each
// door moves. Main levels use CONFIG.doors; a custom level's 'doors:' line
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
    doors = built.doors.map((d) => ({ d, want: false, away: Infinity }));
    reset();
  }

  /** Every door shut, right away (new level, respawn). */
  function reset() {
    for (const s of doors) {
      s.want = false;
      s.away = Infinity;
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
  function tick(dt, player, enemies) {
    let changed = false;
    const p = player.state.position;
    const feet = p[1] - player.half[1];
    for (const s of doors) {
      const { d } = s;
      const near = Math.hypot(p[0] - d.pos[0], p[2] - d.pos[2]) <= openDistance && feet > d.floor - d.height && feet < d.floor + d.height;
      s.away = near ? 0 : s.away + dt;
      let blocked = overlaps(p, player.half, d);
      for (let i = 0; !blocked && i < enemies.length; i++) blocked = overlaps(enemies[i].pos, enemies[i].half, d);
      const want = near || s.away < closeDelay || (blocked && d.amount > 0);
      if (want !== s.want) {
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
      return doors.map((s) => ({ col: s.d.col, row: s.d.row, amount: s.d.amount, open: s.want, away: s.away }));
    },
    get timing() {
      return { openDistance, closeDelay };
    },
  };
}
