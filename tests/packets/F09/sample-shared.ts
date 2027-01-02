// Shared typing, the sample mail and the probes the sample blocks report through.
import type { BlockCommand, CommandId, InputOf, MailDraft, OutputOf } from '../../../packages/protocol/src/index.ts';
import { schemas } from '../../../packages/protocol/src/index.ts';
import { connId } from './fakes.ts';

type TypedIo<C extends CommandId> = {
  input: BlockCommand<InputOf<C>, OutputOf<C>>['input'];
  output: BlockCommand<InputOf<C>, OutputOf<C>>['output'];
};

export const io = <C extends CommandId>(id: C): TypedIo<C> => schemas.server.commands[id] as unknown as TypedIo<C>;

export const SAMPLE_MAIL: MailDraft = {
  connectionId: connId('conn-gmail-1'),
  to: ['kiran@glasshouse.in'],
  cc: [],
  bcc: [],
  subject: 'Confirm venue visit',
  body: 'Can we visit on Friday at 3 PM?',
  files: [],
};

export type SampleProbes = {
  mailSent: number;
  recordsRemoved: number;
  nonPlatformSawStores: boolean;
  lastCrossBlockResult: unknown;
};

export const makeProbes = (): SampleProbes => ({
  mailSent: 0,
  recordsRemoved: 0,
  nonPlatformSawStores: false,
  lastCrossBlockResult: undefined,
});
