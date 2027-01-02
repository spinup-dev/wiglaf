// A yes is bound to this hash, so it's held against Node's own, and against the words of the standard.
import { createHash, hash } from 'node:crypto';
import { expect, it } from 'vitest';
import { argsHash } from './args-hash.ts';
import { sha256 } from './sha256.ts';

const nodes = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

// NIST's examples for FIPS 180-4, so that it doesn't lean on Node alone.
it.each([
  ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  [
    'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  ],
  ['a'.repeat(1_000_000), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0'],
])('gives the hash that the standard gives (%#)', (text, known) => {
  expect(sha256(text)).toBe(known);
});

// 55, 56, 63, 64, 65, 119 and 120 are where the padding takes one more block.
it('agrees with Node at every length from 0 to 260 bytes', () => {
  for (let size = 0; size <= 260; size += 1) {
    const text = 'x'.repeat(size);
    expect(sha256(text), `${size} bytes`).toBe(nodes(text));
  }
});

it.each([
  ['Hindi', 'किरण, क्या आप 14 मार्च के लिए 120 बैज छाप सकते हैं? ₹140'],
  ['emoji', '😀👩‍👩‍👧‍👦🇮🇳 ok'],
  ['composed and decomposed letters', 'é e\u0301'],
  ['a zero, and a byte order mark', '\0a\0\ufeffb'],
])('agrees with Node on %s', (_, text) => {
  expect(sha256(text)).toBe(nodes(text));
});

it.each(['a\ud800b', '\udc00\ud800', '\ud800'])('reads half of a surrogate pair as Node does (%#)', (text) => {
  expect(sha256(text)).toBe(nodes(text));
});

/** Mulberry32: the same numbers on every run, so a failure comes back. */
const numbers = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    const first = Math.imul(state ^ (state >>> 15), 1 | state);
    const second = (first + Math.imul(first ^ (first >>> 7), 61 | first)) ^ first;
    return (second ^ (second >>> 14)) >>> 0;
  };
};
const WIDTHS = [0x80, 0x800, 0x10000] as const;

it('agrees with Node on 5000 random texts of any UTF-16 letters', () => {
  const next = numbers(20_260_102);
  for (let round = 0; round < 5000; round += 1) {
    const width = WIDTHS[round % WIDTHS.length] ?? 0x80;
    const text = Array.from({ length: next() % 400 }, () => String.fromCharCode(next() % width)).join('');
    if (sha256(text) !== nodes(text)) throw new Error(`Another hash than Node's for ${JSON.stringify(text)}`);
  }
});

it('agrees with Node on three million bytes', () => {
  const text = 'नमस्ते, '.repeat(150_000);
  expect(sha256(text)).toBe(hash('sha256', text));
});

it('hashes no arguments that hold half of a surrogate pair: they have no canonical form', () => {
  expect(() => argsHash('mail.send', '1', { body: 'a\ud800' })).toThrow('Lone surrogate');
  expect(() => argsHash('mail.send', '1', { 'a\udc00': 1 })).toThrow('Lone surrogate');
});
