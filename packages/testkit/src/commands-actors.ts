import type { ActorDoor, ActorKey, Caller, CommandBus, MailDraft, RequestId } from '../../protocol/src/index.ts';
import { COMMANDS, type CommandId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { CommandDoor, type CommandOptions, failedOf } from './command-door.ts';
import { fail, NOW, ok, okVoid } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { Once } from './once.ts';
import { AGENT, CONNECTION, sampleActorKey, sampleCaller, USER, WS_B } from './samples.ts';

export const busOf = (door: CommandDoor): CommandBus => ({
  run: (caller, id, input, key) => door.run(caller, id, input, key),
  list: () => (Object.keys(COMMANDS) as CommandId[]).map((id) => ({ id, version: '1', ...COMMANDS[id] })),
});
export const fakeCommandBus = (options: CommandOptions = {}): CommandBus => busOf(new CommandDoor(options));

const MAIL: MailDraft = {
  connectionId: CONNECTION,
  to: ['kiran@example.invalid'],
  cc: [],
  bcc: [],
  subject: 'Badges',
  body: 'Can you print 120 badges?',
  files: [],
};
type Run = (id: string, input: unknown, key: string) => ReturnType<CommandBus['run']>;

/** What the bus and an agent's door both promise. */
const runsSafely = async (what: string, run: Run): Promise<void> => {
  const answer = await run('tasks.list', { show: 'now' }, 'suite-1');
  assert(answer.kind === 'done', `${what} must answer a read`);
  const other = await run('tasks.list', { show: 'done' }, 'suite-1');
  assert(other.kind === 'failed' && other.error.code === 'KEY_REUSED', `${what} must refuse a key for another input`);
  const missing = await run('tasks.lisst', {}, 'suite-2');
  assert(missing.kind === 'failed' && missing.error.code === 'NOT_FOUND', `${what} must refuse an unknown command`);
  const wrong = await run('tasks.list', { show: 'never' }, 'suite-3');
  assert(wrong.kind === 'failed' && wrong.error.code === 'BAD_INPUT', `${what} must check the input`);
  const act = await run('mail.send', MAIL, 'suite-4');
  assert(act.kind === 'waiting', `${what} must ask before an act that leaves`);
};

export const commandBusSuite: PortSuite<CommandBus> = async (make) => {
  const bus = await make();
  await runsSafely('CommandBus.run', (id, input, key) => bus.run(sampleCaller(), id, input, key));
  const guest = await bus.run(sampleCaller({ role: 'guest' }), 'billing.get', {}, 'suite-5');
  assert(guest.kind === 'failed' && guest.error.code === 'NOT_ALLOWED', 'CommandBus.run must check the right');
  assert(
    bus.list().some(({ id }) => id === 'tasks.list'),
    'CommandBus.list must return the commands',
  );
};

/** NOT_FOUND also for an actor that is there, so nobody learns that it is. */
const isTheirs = (to: ActorKey, { workspaceId }: Caller): boolean => to[0] !== 'quota' && to[1] === workspaceId;
const notTheirs = { code: 'NOT_FOUND', detail: 'not there, or not theirs' } as const;

export const actorsOf = (door: CommandDoor): ActorDoor => {
  const sent = new Once<{ delivered: true }>();
  return {
    send: async (to, caller, command) => {
      if (!isTheirs(to, caller)) return fail(notTheirs.code, notTheirs.detail);
      if (command.type === 'decide_approval') return door.decide(caller, command);
      if (command.type === 'run_command') {
        return ok(await door.run(caller, command.command, command.input, command.idempotencyKey));
      }
      if (!('idempotencyKey' in command)) return ok({ delivered: true });
      return sent.run(`${to.join('\0')}\0${command.idempotencyKey}`, command, () => ({ delivered: true }));
    },
    run: async (to, caller, ...act) => (isTheirs(to, caller) ? door.run(caller, ...act) : failedOf(notTheirs)),
    request: async () => okVoid(),
    receipt: async () => okVoid(),
    drop: async () => {},
    destroy: async () => okVoid(),
  };
};
export const fakeActorDoor = (options: CommandOptions = {}): ActorDoor => actorsOf(new CommandDoor(options));

export const actorDoorSuite: PortSuite<ActorDoor> = async (make) => {
  const actors = await make();
  const to = sampleActorKey();
  const caller = sampleCaller();
  const elsewhere: ActorKey = ['agent', WS_B, AGENT];
  expectOk(await actors.send(to, caller, { type: 'resume', lastSeq: 0 }), 'ActorDoor.send');
  expectErr(
    await actors.send(elsewhere, caller, { type: 'resume', lastSeq: 0 }),
    'NOT_FOUND',
    'ActorDoor.send elsewhere',
  );
  await runsSafely('ActorDoor.run', (id, input, key) => actors.run(to, caller, id, input, key));
  const other = await actors.run(elsewhere, caller, 'tasks.list', {}, 'suite-6');
  assert(other.kind === 'failed' && other.error.code === 'NOT_FOUND', 'ActorDoor.run must stay in the workspace');
  const id = 'req-1' as RequestId;
  expectOk(
    await actors.request(to, { id, from: AGENT, asker: USER, tool: 'files.share', args: {}, why: 'test' }),
    'ActorDoor.request',
  );
  expectOk(await actors.receipt(to, { requestId: id, outcome: 'done', line: 'done', at: NOW }), 'ActorDoor.receipt');
  await actors.drop(USER, { code: 'INTERNAL', detail: 'suite' });
  expectOk(await actors.destroy(to), 'ActorDoor.destroy');
};
