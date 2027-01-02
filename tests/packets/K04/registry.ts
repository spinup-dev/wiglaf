// The commands that are there in a test: one for each risk, or every one of contracts/protocol.
import {
  COMMANDS,
  type CommandId,
  type CommandSpec,
  type Result,
  type Right,
  type Risk,
  schemas,
} from '../../../packages/protocol/src/index.ts';
import { fail, ok } from './people.ts';
import { ALL_IDS, chanceFrom, outputFor } from './samples.ts';

export interface Entry extends CommandSpec<unknown, unknown> {
  id: string;
  version: string;
  fits(input: unknown): boolean;
  answer(input: unknown): Result<unknown>;
}

const isText = (input: unknown): input is { text: string } =>
  typeof input === 'object' &&
  input !== null &&
  Object.keys(input).join() === 'text' &&
  typeof (input as { text: unknown }).text === 'string';
const small = (id: string, risk: Risk, right: Right = 'use'): Entry => ({
  ...{ id, risk, right, usedBy: 'both', version: '1', fits: isText },
  answer: (input) => ok({ said: (input as { text: string }).text }),
});
/** None of them is in `COMMANDS`, as a plugin's aren't. So only the registry can say that they're there. */
export const ONE_FOR_EACH: readonly Entry[] = [
  small('test.look', 'read'),
  small('test.sketch', 'draft'),
  small('test.mend', 'change'),
  small('test.post', 'consequential'),
  small('test.manage', 'change', 'manage'),
  { ...small('test.hush', 'change'), answer: () => ok(undefined) },
];

const chance = chanceFrom(4);
const real = (id: CommandId): Entry => ({
  ...COMMANDS[id],
  id,
  version: '1',
  fits: (input) => schemas.server.commands[id].input.safeParse(input).success,
  answer: () => ok(outputFor(id, chance)),
});
/** Every command of contracts/protocol, with an answer that fits its schema. */
export const ALL_COMMANDS: readonly Entry[] = ALL_IDS.map(real);
export const failing = (entry: Entry, answer: Entry['answer'] = () => fail('PROVIDER_DOWN')): Entry => ({
  ...entry,
  answer,
});
