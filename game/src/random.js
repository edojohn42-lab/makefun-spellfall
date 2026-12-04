// A small seeded random number generator (mulberry32): the same seed always
// rains the same letters, which is what makes the Daily Tide identical for
// everyone and the screenshot scenes repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The Daily Tide seed: one integer per calendar day, YYYYMMDD. */
export function dailySeed(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** An integer in [0, n) from a random source — one draw, like the source itself. */
export function randomInt(random, n) {
  return Math.floor(random() * n);
}
