// SHA-256, written from FIPS 180-4. A browser's own one (WebCrypto) is asynchronous, `node:crypto` is only in Node, and argsHash has to
// answer at once in both and on the phone. It hashes what is public anyway, so it takes no care to hide how long it runs.

const BLOCK = 64;
/** Section 4.2.2: the first 32 bits of the fractions of the cube roots of the first 64 primes. */
const ROUND = Uint32Array.of(
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
);
type State = readonly [number, number, number, number, number, number, number, number];
/** Section 5.3.3: the same of the square roots of the first 8 primes. */
const START: State = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

/** A word that isn't there is a bug, and a hash that a yes is bound to may not go on past it. */
const at = (words: Uint32Array, index: number): number => {
  const word = words[index];
  if (word === undefined) throw new RangeError(`sha256: there is no word ${index}`);
  return word;
};
const turn = (word: number, by: number): number => (word >>> by) | (word << (32 - by));

/** Section 5.1.1: a 1 bit, zeros, and the length in bits as 64 bits, so that it fills whole blocks. */
const padded = (bytes: Uint8Array): DataView => {
  const size = Math.ceil((bytes.length + 9) / BLOCK) * BLOCK;
  const all = new Uint8Array(size);
  all.set(bytes);
  all[bytes.length] = 0x80;
  const view = new DataView(all.buffer);
  view.setUint32(size - 8, Math.floor(bytes.length / 2 ** 29));
  view.setUint32(size - 4, (bytes.length * 8) % 2 ** 32);
  return view;
};

/** Section 6.2.2, step 1: the 16 words of a block, made into 64. */
const spread = (words: Uint32Array, view: DataView, block: number): void => {
  for (let i = 0; i < 16; i += 1) words[i] = view.getUint32(block + i * 4);
  for (let i = 16; i < 64; i += 1) {
    const near = at(words, i - 2);
    const far = at(words, i - 15);
    const nearMix = turn(near, 17) ^ turn(near, 19) ^ (near >>> 10);
    const farMix = turn(far, 7) ^ turn(far, 18) ^ (far >>> 3);
    words[i] = nearMix + at(words, i - 7) + farMix + at(words, i - 16);
  }
};

/** Section 6.2.2, steps 2 to 4. The letters are the standard's. */
const mix = (state: State, words: Uint32Array): State => {
  let [a, b, c, d, e, f, g, h] = state;
  for (let i = 0; i < 64; i += 1) {
    const choice = (e & f) ^ (~e & g);
    const t1 = h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + choice + at(ROUND, i) + at(words, i);
    const majority = (a & b) ^ (a & c) ^ (b & c);
    const t2 = (turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + majority;
    [h, g, f, e, d, c, b, a] = [g, f, e, (d + t1) >>> 0, c, b, a, (t1 + t2) >>> 0];
  }
  const [a0, b0, c0, d0, e0, f0, g0, h0] = state;
  return [
    (a0 + a) >>> 0, (b0 + b) >>> 0, (c0 + c) >>> 0, (d0 + d) >>> 0,
    (e0 + e) >>> 0, (f0 + f) >>> 0, (g0 + g) >>> 0, (h0 + h) >>> 0,
  ];
};

/** sha256(utf8(text)), as 64 lowercase hex letters. Half of a surrogate pair counts as U+FFFD, as in `node:crypto`. */
export const sha256 = (text: string): string => {
  const view = padded(new TextEncoder().encode(text));
  const words = new Uint32Array(64);
  let state = START;
  for (let block = 0; block < view.byteLength; block += BLOCK) {
    spread(words, view, block);
    state = mix(state, words);
  }
  return state.map((word) => word.toString(16).padStart(8, '0')).join('');
};
