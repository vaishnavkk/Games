/**
 * Deterministic PRNG and seed helpers for Algorithm Arena.
 * Pure JS, zero DOM access.
 */

/**
 * Hash a string into a well-distributed unsigned 32-bit integer (FNV-1a + Murmur3 finalizer).
 * @param {string} str
 * @returns {number}
 */
export function hashSeed(str) {
  const s = String(str ?? '');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Create a deterministic PRNG function returning floats in [0, 1).
 * @param {number|string} seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let a = (typeof seed === 'string' ? hashSeed(seed) : Number(seed) || 0) >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Derive a deterministic 32-bit seed for a calendar date string (YYYY-MM-DD).
 * @param {string|Date} yyyyMmDd
 * @returns {number}
 */
export function dailySeedForDate(yyyyMmDd) {
  const normalized =
    yyyyMmDd instanceof Date
      ? yyyyMmDd.toISOString().slice(0, 10)
      : String(yyyyMmDd ?? '').trim();
  return hashSeed(`algorithm-arena:daily:${normalized}`);
}

/**
 * Return a deterministic integer in [min, max] inclusive.
 * @param {() => number} rng
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function randInt(rng, min, max) {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi < lo) {
    throw new RangeError(`randInt: max (${max}) must be >= min (${min})`);
  }
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/**
 * Pick a deterministic element from a non-empty array.
 * @template T
 * @param {() => number} rng
 * @param {readonly T[]} arr
 * @returns {T}
 */
export function pick(rng, arr) {
  if (!Array.isArray(arr) || arr.length === 0) {
    throw new RangeError('pick: array must be non-empty');
  }
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * Return a deterministically shuffled shallow copy of an array.
 * @template T
 * @param {() => number} rng
 * @param {readonly T[]} arr
 * @returns {T[]}
 */
export function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
