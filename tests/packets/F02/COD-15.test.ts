// COD-15: the shared shapes change only by adding.
//
// brokenShapes(last, now) compares the JSON Schema of two releases. Faults are planted in the real one, in the message with which a person says yes,
// so what's compared here is what's compared on the day of a release.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ClientCommand, ServerEvent } from '../../../contracts/protocol/wire.ts';
import { HERE, PROTOCOL, protocol, schemaOf } from './built.ts';
import {
  add,
  aMessageLess,
  aMessageMore,
  aWordLess,
  aWordMore,
  change,
  mustHave,
  type Plant,
  rename,
  take,
} from './plants.ts';
import { AT, HASH, PRESS, ulid } from './sample.ts';
import { LIVE } from './samples-live.ts';
import { SENT } from './samples-sent.ts';
import { STORED } from './samples-stored.ts';

const today = async (): Promise<unknown> => structuredClone((await protocol('jsonSchema'))());
const compare = async (plant: Plant): Promise<readonly string[]> =>
  (await protocol('brokenShapes'))(await today(), plant(await today()));

const BROKEN: [what: string, named: string, plant: Plant][] = [
  ['a field that is gone', 'argsHash', take('argsHash')],
  ['a field that may be left out, and is gone', 'dontAskAgain', take('dontAskAgain')],
  ['a field with another name', 'argsHash', rename('argsHash', 'hash')],
  ['a field of another type', 'dontAskAgain', change('dontAskAgain', { type: 'string' })],
  ['a word that is gone', 'deny', aWordLess('deny')],
  ['a field that could be left out and no longer can', 'dontAskAgain', mustHave('dontAskAgain')],
  ['a new field that has to be there', 'reason', (doc) => mustHave('reason')(add('reason', { type: 'string' })(doc))],
  ['a message that is gone', 'decide_approval', aMessageLess],
  ['a message with another name', 'decide_approval', change('type', { type: 'string', const: 'settle_approval' })],
];
const ADDED: [what: string, plant: Plant][] = [
  ['nothing new', (doc) => doc],
  ['a new field that may be left out', add('reason', { type: 'string' })],
  ['a new word', aWordMore('deny', 'later')],
  ['a new message', aMessageMore('doubt_approval')],
  ['words that explain a field', change('dontAskAgain', { type: 'boolean', description: 'Only for reads' })],
];

const RELEASES = join(HERE, PROTOCOL, 'releases');
const releases = (): { name: string; schema: unknown }[] => {
  const names = existsSync(RELEASES) ? readdirSync(RELEASES).filter((name) => /^\d+\.json$/.test(name)) : [];
  if (!names.length) throw new Error(`not built: F02. There is no ${PROTOCOL}/releases/1.json`);
  return names
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10))
    .map((name) => ({ name, schema: JSON.parse(readFileSync(join(RELEASES, name), 'utf8')) }));
};

/** The words of a file without its comments. */
const wordsOf = (path: string): string[] =>
  readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/[^\n]*/gm, '')
    .match(/[\w$]+|[^\s\w]/g) ?? [];
/** The first word of the given file that isn't in ours any more, with the few before it. Ours may have more in between. */
const firstGone = (given: string[], ours: string[]): string | undefined => {
  let at = 0;
  for (const [i, word] of given.entries()) {
    at = ours.indexOf(word, at) + 1;
    if (at === 0) return given.slice(Math.max(0, i - 8), i + 1).join(' ');
  }
  return undefined;
};
const GIVEN = readdirSync(join(HERE, 'contracts/protocol')).filter((name) => name.endsWith('.ts'));

describe('COD-15', () => {
  it.each(BROKEN)('finds %s', async (_, named, plant) => {
    const faults = await compare(plant);
    expect(faults.join('\n')).toContain(named);
  });
  it.each(ADDED)('lets %s through', async (_, plant) => {
    expect(await compare(plant)).toEqual([]);
  });

  it('has every message of wire.ts in the JSON Schema', async () => {
    const text = JSON.stringify(await today());
    const types = [SENT, STORED, LIVE].flatMap((samples) => Object.keys(samples));
    expect(types.filter((type) => !text.includes(`"${type}"`))).toEqual([]);
  });
  it('has only added since the last release, and so has each release before', async () => {
    const brokenShapes = await protocol('brokenShapes');
    const all = [...releases(), { name: 'today', schema: await today() }];
    const faults = all.slice(1).map(({ name, schema }, i) => [name, brokenShapes(all[i]?.schema, schema)]);
    expect(faults).toEqual(all.slice(1).map(({ name }) => [name, []]));
  });
  it.each(GIVEN)('still has everything of contracts/protocol/%s', (name) => {
    const ours = join(HERE, PROTOCOL, 'src', name);
    if (!existsSync(ours)) throw new Error(`not built: F02. There is no ${PROTOCOL}/src/${name}`);
    expect(firstGone(wordsOf(join(HERE, 'contracts/protocol', name)), wordsOf(ours))).toBeUndefined();
  });

  it('a server refuses the field of a newer client', async () => {
    const yes: ClientCommand = {
      type: 'decide_approval',
      approvalId: ulid<'approval'>(11),
      decision: 'approve',
      argsHash: HASH,
      idempotencyKey: PRESS,
    };
    const schema = await schemaOf('server', 'ClientCommand');
    expect(schema.safeParse(yes).success).toBe(true);
    expect(schema.safeParse({ ...yes, reason: 'It fits' }).success).toBe(false);
  });
  it('a client ignores the field of a newer server', async () => {
    const event: ServerEvent = { type: 'message_removed', messageId: ulid<'message'>(20), seq: 41, at: AT };
    const schema = await schemaOf('client', 'ServerEvent');
    expect(schema.safeParse({ ...event, by: 'Dev' })).toMatchObject({ success: true, data: event });
  });
});
