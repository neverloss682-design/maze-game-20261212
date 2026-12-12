// Small deterministic PRNG (mulberry32). Every chamber is generated from a
// seed, so a run is reproducible: the same seed always carves the same maze,
// which is also what makes the screenshot states exact renders of real play.

export function createSeededRng(seed) {
  let state = (seed >>> 0) || 1;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    nextFloat,
    nextInt(minInclusive, maxInclusive) {
      return minInclusive + Math.floor(nextFloat() * (maxInclusive - minInclusive + 1));
    },
    chance(probability) {
      return nextFloat() < probability;
    },
    pick(items) {
      return items[Math.floor(nextFloat() * items.length)];
    },
    shuffle(items) {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(nextFloat() * (i + 1));
        const held = copy[i];
        copy[i] = copy[j];
        copy[j] = held;
      }
      return copy;
    },
  };
}

export function seedForChamber(baseSeed, chamberIndex) {
  return (baseSeed + chamberIndex * 1013904223) >>> 0;
}
