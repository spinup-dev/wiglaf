// The hash that ties a yes to one exact act. contracts/protocol/README.md has the formula, and args-hash.example.json has it worked out.
// No rule of SPEC.md stands for it alone. INV-5 and the Rust copy of F13 both lean on it.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERE, protocol } from './built.ts';

type Case = { name: string; tool: string; toolVersion: string; args: unknown; canonical?: string; sha256: string };
const { cases } = JSON.parse(readFileSync(join(HERE, 'contracts/protocol/args-hash.example.json'), 'utf8')) as {
  cases: Case[];
};

const canonicalize = async (value: unknown): Promise<string> => (await protocol('canonicalize'))(value);
const argsHash = async (tool: string, toolVersion: string, args: unknown): Promise<string> =>
  (await protocol('argsHash'))(tool, toolVersion, args);

describe('the argument hash', () => {
  it.each(cases)('$name', async ({ tool, toolVersion, args, canonical, sha256 }) => {
    const text = await canonicalize([tool, toolVersion, args]);
    if (canonical !== undefined) expect(text).toBe(canonical);
    expect(createHash('sha256').update(text, 'utf8').digest('hex')).toBe(sha256);
    expect(await argsHash(tool, toolVersion, args)).toBe(sha256);
  });
  it('is the same whatever order the arguments were written in', async () => {
    const one = await argsHash('mail.send', '1', { to: ['a@lantern.example'], more: { b: 1, a: [2, 1] } });
    const two = await argsHash('mail.send', '1', { more: { a: [2, 1], b: 1 }, to: ['a@lantern.example'] });
    expect(two).toBe(one);
  });
  it('tells the order in a list apart', async () => {
    expect(await argsHash('mail.send', '1', { to: ['a', 'b'] })).not.toBe(
      await argsHash('mail.send', '1', { to: ['b', 'a'] }),
    );
  });
  it('sorts keys by their UTF-16 letters, as RFC 8785 does in section 3.2.3', async () => {
    const keys = { '\u20ac': 1, '\r': 2, '\ufb33': 3, '1': 4, '\ud83d\ude00': 5, '\u0080': 6, '\u00f6': 7 };
    expect(await canonicalize(keys)).toBe(
      '{"\\r":2,"1":4,"\u0080":6,"\u00f6":7,"\u20ac":1,"\ud83d\ude00":5,"\ufb33":3}',
    );
  });
});
