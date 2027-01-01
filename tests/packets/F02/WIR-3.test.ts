// WIR-3: every message in wire.ts has a schema, and both sides check it.
//
// The samples lie beside this file, and the compiler checks that each message of wire.ts has one, with each of its fields.
// On both sides each comes out as it went in, and is refused when a field is missing or holds something else. With a field that nobody knows yet, also deep
// inside, the server refuses it, and the client reads the rest.
import { describe, expect, it } from 'vitest';
import { compile, doorOf, PROTOCOL, SIDES, type Side, schemaOf } from './built.ts';
import { schemaFaults } from './sample.ts';
import { LIVE } from './samples-live.ts';
import { SENT } from './samples-sent.ts';
import { STORED } from './samples-stored.ts';

type Row = [type: string, sample: readonly object[]];
const COMMANDS: Row[] = Object.entries(SENT);
const EVENTS: Row[] = [...Object.entries(STORED), ...Object.entries(LIVE)];
const firstOf = (rows: Row[], type: string, n = 0): object => rows.find(([name]) => name === type)?.[1][n] ?? {};

/** The right form, and a word, a number or an address that the type doesn't allow. */
const WRONG_WORDS: [name: 'ClientCommand' | 'ServerEvent', what: string, value: object][] = [
  ['ClientCommand', 'a message nobody knows', { ...firstOf(COMMANDS, 'undo_screen'), type: 'burn_screen' }],
  ['ClientCommand', 'a yes that is neither', { ...firstOf(COMMANDS, 'decide_approval'), decision: 'maybe' }],
  ['ClientCommand', 'an outcome nobody knows', { ...firstOf(COMMANDS, 'reconcile'), resolution: 'rolled_back' }],
  ['ClientCommand', 'a command without its dot', { ...firstOf(COMMANDS, 'run_command'), command: 'tasks' }],
  [
    'ClientCommand',
    'a web address for an item',
    { ...firstOf(COMMANDS, 'send_turn'), attachments: ['https://files.example/a/b/c'] },
  ],
  [
    'ClientCommand',
    'a reason that only the server has',
    { ...firstOf(COMMANDS, 'open_screen'), why: { kind: 'day_over' } },
  ],
  ['ClientCommand', 'nobody to steer', { ...firstOf(COMMANDS, 'steer'), to: {} }],
  ['ServerEvent', 'an event without its number', { type: 'message_removed', messageId: 'm', at: 1 }],
  ['ServerEvent', 'a closed card that still waits', { ...firstOf(EVENTS, 'approval_closed'), status: 'pending' }],
  ['ServerEvent', 'an error code nobody knows', { ...firstOf(EVENTS, 'error'), code: 'OOPS' }],
  ['ServerEvent', 'a privacy nobody knows', { ...firstOf(EVENTS, 'turn_started'), taint: 'private' }],
  ['ServerEvent', 'a kind of file nobody knows', { ...firstOf(EVENTS, 'artifact_updated'), kind: 'spreadsheet' }],
];

const AGREES = (door: string): string => `import { type ClientCommand, type ServerEvent, schemas } from '${door}';
export const sent: ClientCommand = schemas.server.ClientCommand.parse(null);
export const told: ServerEvent = schemas.client.ServerEvent.parse(null);
`;

describe('WIR-3', () => {
  describe.each(SIDES)('on the %s', (side: Side) => {
    it.each(COMMANDS)('%s, from a device', async (_, sample) => {
      expect(schemaFaults(await schemaOf(side, 'ClientCommand'), side, sample)).toEqual([]);
    });
    it.each(EVENTS)('%s, from the server', async (_, sample) => {
      expect(schemaFaults(await schemaOf(side, 'ServerEvent'), side, sample)).toEqual([]);
    });
    it.each(WRONG_WORDS)('%s: refuses %s', async (name, _, value) => {
      expect((await schemaOf(side, name)).safeParse(value).success).toBe(false);
    });
    it.each([null, undefined, 'resume', 7, [], {}])('refuses %j, which is no message at all', async (value) => {
      expect((await schemaOf(side, 'ClientCommand')).safeParse(value).success).toBe(false);
      expect((await schemaOf(side, 'ServerEvent')).safeParse(value).success).toBe(false);
    });
  });

  it('keeps the two ways apart', async () => {
    const sent = firstOf(COMMANDS, 'abort_turn');
    const told = firstOf(EVENTS, 'turn_completed');
    expect((await schemaOf('server', 'ServerEvent')).safeParse(sent).success).toBe(false);
    expect((await schemaOf('server', 'ClientCommand')).safeParse(told).success).toBe(false);
  });
  it('lets no inside details of an error out to a person', async () => {
    const error = { code: 'INTERNAL', detail: 'relation "turns" does not exist' };
    const answer = { type: 'command_answer', idempotencyKey: 'k', answer: { kind: 'failed', error } };
    expect((await schemaOf('server', 'ServerEvent')).safeParse(answer).success).toBe(false);
  });
  it('gives back the type that wire.ts has', () => {
    expect(compile({ agrees: AGREES(doorOf(PROTOCOL)) })).toEqual({ agrees: [] });
  });
});
