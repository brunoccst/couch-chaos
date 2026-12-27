/**
 * Random numbers that follow from one seed. A host hands a game only so many of its own for
 * each event, too few to shuffle a long list with.
 */
export function seeded(random: () => number): () => number {
  let state = Math.floor(random() * 0x100000000) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}
