import type { ActorDoor, CommandBus, RequestId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectOk, NOW, ok, okVoid } from './core.ts';
import { AGENT, sampleActorKey, sampleCaller, USER } from './samples.ts';

export const fakeCommandBus = (): CommandBus => ({
  run: async (_caller, commandId, input) => ({ kind: 'done', output: { commandId, input } }),
  list: () => [],
});

export const commandBusSuite: PortSuite<CommandBus> = async (make) => {
  const bus = await make();
  const answer = await bus.run(sampleCaller(), 'docs.get', {}, 'suite-key');
  assert(answer.kind === 'done', 'CommandBus.run must answer');
  assert(Array.isArray(bus.list()), 'CommandBus.list must return commands');
};

export const fakeActorDoor = (): ActorDoor => ({
  send: async () => ok({ delivered: true }),
  run: async (_to, _caller, commandId, input) => ({ kind: 'done', output: { commandId, input } }),
  request: async () => okVoid(),
  receipt: async () => okVoid(),
  drop: async () => {},
  destroy: async () => okVoid(),
});

export const actorDoorSuite: PortSuite<ActorDoor> = async (make) => {
  const actors = await make();
  const to = sampleActorKey();
  const caller = sampleCaller();
  expectOk(await actors.send(to, caller, { type: 'resume', lastSeq: 0 }), 'ActorDoor.send');
  const answer = await actors.run(to, caller, 'docs.get', {}, 'suite-key');
  assert(answer.kind === 'done', 'ActorDoor.run must answer');
  const id = 'req-1' as RequestId;
  expectOk(
    await actors.request(to, { id, from: AGENT, asker: USER, tool: 'files.share', args: {}, why: 'test' }),
    'ActorDoor.request',
  );
  expectOk(await actors.receipt(to, { requestId: id, outcome: 'done', line: 'done', at: NOW }), 'ActorDoor.receipt');
  await actors.drop(USER, { code: 'INTERNAL', detail: 'suite' });
  expectOk(await actors.destroy(to), 'ActorDoor.destroy');
};
