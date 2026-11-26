// Sky Courier — a tiny seeded random source, so one seed always builds one world.
// Nothing here needs cryptographic strength: it only has to be repeatable, so the
// screenshot scenes and the autopilot fly the same islands every time.

/** A generator whose next() returns a float in [0, 1), the same stream per seed. */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** A float in [low, high). */
    range(low, high) {
      return low + this.next() * (high - low);
    },
    /** An integer in [low, high]. */
    int(low, high) {
      return low + Math.floor(this.next() * (high - low + 1));
    },
    /** True with the given probability. */
    chance(p) {
      return this.next() < p;
    },
  };
}
