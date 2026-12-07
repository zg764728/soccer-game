// Seeded random numbers (mulberry32) so screenshot scenes and kickoff
// layouts are reproducible from a seed. The live match uses Math.random;
// the deterministic shot scenes use a fixed seed instead.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandom(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
