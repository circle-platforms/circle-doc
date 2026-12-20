// Deterministic draws from a seed string. Every draw names what it is for and each name has its own
// stream, so a draw added under a new name never shifts the values drawn under the others, and
// anyone holding the seed recomputes the same task.
import { createHash } from 'node:crypto';

export function draws(seed, scope) {
  const counters = new Map();
  const word = (label) => {
    const counter = counters.get(label) ?? 0;
    counters.set(label, counter + 1);
    return createHash('sha256').update([seed, scope, label, counter].join('\0')).digest().readUInt32BE(0);
  };
  const int = (label, n) => {
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError(`cannot draw from ${n} values`);
    // Rejection keeps the draw uniform: 2^32 is not a multiple of most n.
    const limit = Math.floor(0x1_0000_0000 / n) * n;
    for (;;) {
      const value = word(label);
      if (value < limit) return value % n;
    }
  };
  const pick = (label, list) => list[int(label, list.length)];
  const shuffle = (label, list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(label, i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  // k distinct members of list, in draw order.
  const sample = (label, list, k) => {
    if (k > list.length) throw new RangeError(`cannot draw ${k} distinct values from ${list.length}`);
    return shuffle(label, list).slice(0, k);
  };
  return { int, pick, shuffle, sample };
}
