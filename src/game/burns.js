import { CONFIG } from '../config.js';

const CC = CONFIG.guns.chili;

/**
 * Chili Pepper Popper burns. One burn per target (an enemy or the boss): a new
 * direct hit sets it back to the full time and never stacks. Damage lands in
 * whole ticks (`burnTicks` a second), never every frame.
 *
 * A burn from a direct hit can light one unburnt enemy nearby every
 * `spreadEvery` seconds, at most `spreadMax` times; a spread burn is shorter
 * and can't spread again, so burns can't chain round a level. The boss burns
 * at `bossBurnScale` and never catches or passes on a spread.
 *
 * Callbacks:
 * - damage(ref, amount): hurt it (through the game's damage code, so kills,
 *   coins and Stats numbers work as for any gun);
 * - neighbor(ref, range): the nearest living enemy within `range` of `ref` that
 *   isn't burning (not the boss), or null;
 * - puff(ref): flame bits off it, at most every `puffEvery`;
 * - gone(ref): true once it's dead or removed.
 */
export function createBurns({ damage, neighbor, puff, gone }) {
  const burning = new Map(); // ref -> { age, time, rate, ticks, spreads, canSpread, puffIn }

  /** A pepper hit it (`rate` is the gun's burn per second after upgrades). */
  function ignite(ref, rate, isBoss = false) {
    start(ref, { time: CC.burnTime, rate: isBoss ? rate * CC.bossBurnScale : rate, canSpread: !isBoss });
  }

  function start(ref, { time, rate, canSpread }) {
    burning.set(ref, { age: 0, time, rate, ticks: 0, spreads: 0, canSpread, puffIn: 0 });
  }

  function tick(dt) {
    for (const [ref, b] of burning) {
      if (gone(ref)) {
        burning.delete(ref);
        continue;
      }
      b.age += dt;
      // Whole ticks: at 1/4 s, 2/4 s, ... up to the burn's time.
      const step = 1 / CC.burnTicks;
      while ((b.ticks + 1) * step <= Math.min(b.age, b.time) + 1e-9) {
        b.ticks++;
        damage(ref, b.rate * step);
        if (gone(ref)) break;
      }
      if (gone(ref)) {
        burning.delete(ref);
        continue;
      }
      // Spreading to one unburnt enemy close by.
      while (b.canSpread && b.spreads < CC.spreadMax && b.age >= (b.spreads + 1) * CC.spreadEvery) {
        b.spreads++;
        const n = neighbor(ref, CC.spreadRange);
        if (n && !burning.has(n)) start(n, { time: CC.spreadTime, rate: b.rate, canSpread: false });
      }
      b.puffIn -= dt;
      if (b.puffIn <= 0) {
        b.puffIn = CC.puffEvery;
        puff(ref);
      }
      if (b.age >= b.time - 1e-9) burning.delete(ref);
    }
  }

  return {
    ignite,
    tick,
    /** Seconds of burn left on it (0 = not burning). */
    left: (ref) => {
      const b = burning.get(ref);
      return b ? Math.max(0, b.time - b.age) : 0;
    },
    isBurning: (ref) => burning.has(ref),
    clear: () => burning.clear(),
    get size() {
      return burning.size;
    },
  };
}
