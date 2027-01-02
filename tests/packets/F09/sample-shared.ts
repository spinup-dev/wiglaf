// How the sample blocks are written: each command takes its risk, its callers, its right and its shapes from the shared list.
import {
  type BlockManifest,
  type Cmd,
  COMMANDS,
  type CommandId,
  type MailDraft,
  type Ref,
  type Result,
  schemas,
} from '../../../packages/protocol/src/index.ts';

type Written<C extends CommandId> = Pick<Cmd<C>, 'title' | 'run' | 'undo' | 'effect'>;
export const command = <C extends CommandId>(id: C, written: Written<C>): Cmd<C> => {
  const { risk, usedBy, right } = COMMANDS[id];
  const shapes = schemas.server.commands[id] as unknown as Pick<Cmd<C>, 'input' | 'output'>;
  return { id, version: '1', risk, usedBy, right, input: shapes.input, output: shapes.output, ...written } as Cmd<C>;
};
export const block = (given: Partial<BlockManifest> & Pick<BlockManifest, 'id' | 'stores'>): BlockManifest => ({
  version: '1.0.0',
  name: given.id,
  icon: 'check',
  pages: [],
  items: [],
  commands: [],
  events: [],
  ...given,
});
export const done: Result<void> = { ok: true, value: undefined };
export const notThere = (ref: string): { ok: false; error: { code: 'NOT_FOUND'; detail: string } } => ({
  ok: false,
  error: { code: 'NOT_FOUND', detail: ref },
});
export const idIn = (ref: Ref): string => ref.split('/').at(-1) ?? '';

export const MAIL: MailDraft = {
  connectionId: 'conn-gmail' as MailDraft['connectionId'],
  to: ['kiran@glasshouse.example'],
  cc: ['dev@lantern.example'],
  bcc: [],
  subject: 'A visit on Friday',
  body: 'Can we see the hall on Friday at three?',
  files: [],
};
