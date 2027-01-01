// The schemas that contracts/protocol/README.md asks of F02 beside those of wire.ts (WIR-3): the companion's line, the parts of a live screen,
// and what goes into and comes out of every command. They keep the same promises.
import { describe, expect, it } from 'vitest';
import { COMMANDS, type CommandId, type InputOf, type OutputOf } from '../../../contracts/protocol/commands.ts';
import { protocol, type Schemas, SIDES, type Side, schemaOf } from './built.ts';
import { AT, HASH, type Sample, schemaFaults, ulid, uuid } from './sample.ts';
import { COMPANION } from './samples-companion.ts';
import { PARTS } from './samples-live.ts';

const ref = 'item://docs/doc/d1';
/** Some of each kind: one with nothing in it, one with a choice of forms, one that looks, one that writes, one that leaves. */
const INPUTS: { [C in CommandId]?: Sample<InputOf<C>> } = {
  'search.find': [{ words: 'badges' }, { limit: 20 }],
  'tasks.list': [{}, { show: 'now', cursor: 'c', limit: 50 }],
  'tasks.create': [
    { title: 'Order badges', start: true },
    { from: ref, helperId: uuid<'helper'>(22), dueAt: AT },
  ],
  'files.comment': [
    { ref, anchor: { kind: 'sheet', sheet: 'Budget', a1: 'B2' }, body: 'Too high' },
    { replyTo: ulid<'comment'>(30) },
  ],
  'people.set_cap': [{ id: uuid<'user'>(26), monthUsd: null }, {}],
  'mail.send': [
    {
      connectionId: uuid<'connection'>(27),
      to: ['kiran@northgate.example'],
      cc: [],
      bcc: [],
      subject: 'Badges',
      body: 'Hi',
      files: [{ ref, hash: HASH }],
    },
    { replyTo: 'm1', draftId: 'd1' },
  ],
};
const OUTPUTS: { [C in CommandId]?: Sample<OutputOf<C>> } = {
  'chat.try_again': [{ turnId: ulid<'turn'>(18) }, {}],
  'files.save': [{ ref, hash: HASH }, {}],
  'web.read': [{ untrusted: true, text: 'Rooms from ₹6,000', title: 'Hotel' }, { url: 'https://hotel.example' }],
  'people.invite_again': [
    {
      id: uuid<'invitation'>(31),
      email: 'lina@lantern.example',
      role: 'guest',
      invitedBy: uuid<'user'>(26),
      expiresAt: AT,
    },
    { channel: uuid<'agent'>(24) },
  ],
};
type Row = [id: CommandId, sample: readonly object[]];
const inputs = Object.entries(INPUTS) as unknown as Row[];
const outputs = Object.entries(OUTPUTS) as unknown as Row[];
const IDS = Object.keys(COMMANDS).sort() as CommandId[];

const commandsOf = async (side: Side): Promise<Schemas['commands']> => {
  const { commands } = (await protocol('schemas'))[side];
  if (!commands) throw new Error(`not built: F02. schemas.${side} has no commands`);
  return commands;
};

describe.each(SIDES)('the other schemas on the %s', (side: Side) => {
  it.each(COMPANION)('%s %s', async (name, _, sample) => {
    expect(schemaFaults(await schemaOf(side, name), side, sample)).toEqual([]);
  });
  it.each(Object.entries(PARTS))('the part %s', async (_, whole) => {
    const schema = await schemaOf(side, 'ScreenPart');
    // Nothing is known of which fields may be left out, so only the whole ones are tried. `part` itself always has to be there.
    const [first] = whole;
    expect(schema.safeParse({ ...first, part: undefined }).success).toBe(false);
    expect(schema.safeParse({ ...first, part: 'html' }).success).toBe(false);
    for (const one of whole) expect(schema.safeParse(one)).toMatchObject({ success: true, data: one });
  });

  it('has the input and the output of every command, and of no other', async () => {
    const commands = await commandsOf(side);
    expect(Object.keys(commands).sort()).toEqual(IDS);
    const halves = IDS.filter((id) => !commands[id].input?.safeParse || !commands[id].output?.safeParse);
    expect(halves).toEqual([]);
  });
  it.each(inputs)('the input of %s', async (id, sample) => {
    expect(schemaFaults((await commandsOf(side))[id].input, side, sample)).toEqual([]);
  });
  it.each(outputs)('the output of %s', async (id, sample) => {
    expect(schemaFaults((await commandsOf(side))[id].output, side, sample)).toEqual([]);
  });
  it('knows a command that takes nothing, and one that gives nothing back', async () => {
    const commands = await commandsOf(side);
    expect(commands['today.get'].input.safeParse({}).success).toBe(true);
    expect(commands['today.get'].input.safeParse('now').success).toBe(false);
    expect(commands['tasks.dismiss'].output.safeParse(undefined).success).toBe(true);
    expect(commands['tasks.dismiss'].output.safeParse({ dismissed: 1 }).success).toBe(false);
  });
});
