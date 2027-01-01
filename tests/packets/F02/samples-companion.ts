// The line to a person's own computer and to the Chrome extension: each message of companion.ts.
import type {
  Allowed,
  Envelope,
  FromCompanion,
  FromExtension,
  FromGateway,
  ToExtension,
  Yes,
} from '../../../contracts/protocol/companion.ts';
import { AT, anything, HASH, PRESS, record, type Sample, type SamplesOf, ulid, uuid } from './sample.ts';

const SIG = 'c2lnbmF0dXJl';
const deviceId = uuid<'device'>(28);
const epoch = 3;
const yes: Yes = { approvalId: ulid<'approval'>(11), argsHash: HASH, expiresAt: AT, sig: SIG };
const allowed: Allowed = {
  folders: ['/Users/meera/Work'],
  models: true,
  screen: false,
  apps: ['Notes'],
  messages: false,
};
const newest = { version: '1.2.0', url: 'https://files.example/companion', sha256: HASH, sig: SIG };
const welcome = {
  type: 'welcome' as const,
  deviceId,
  workspaceId: uuid<'workspace'>(29),
  handId: uuid<'hand'>(13),
  serverKey: SIG,
};
const model = {
  type: 'model' as const,
  model: 'qwen3',
  messages: [anything({ role: 'user' })],
  tools: [],
  maxTokens: 9,
};

const FROM_GATEWAY: SamplesOf<FromGateway> = {
  welcome: [{ ...welcome, newest: null }, {}, { ...welcome, newest }],
  pair_code: [{ type: 'pair_code', code: 'KXQMPL', expiresAt: AT }, {}],
  exec: [
    { type: 'exec', epoch, line: 'ls', folder: '/Users/meera/Work', timeoutMs: 1, maxBytes: 1, idempotencyKey: PRESS },
    {},
  ],
  exec_stop: [{ type: 'exec_stop', execId: 'e1' }, {}],
  list: [{ type: 'list', epoch, path: '/a' }, {}],
  read: [{ type: 'read', epoch, path: '/a' }, {}],
  write: [{ type: 'write', epoch, path: '/a', data: 'aGk=' }, { baseHash: HASH }],
  remove: [{ type: 'remove', epoch, path: '/a', yes }, {}],
  decided: [{ type: 'decided', approvalNeeded: 'n1', yes: null }, {}, { type: 'decided', approvalNeeded: 'n1', yes }],
  model: [model, {}],
  model_stop: [{ type: 'model_stop', modelId: 'm1' }, {}],
  screen_watch: [{ type: 'screen_watch', epoch, on: true, maxPerSecond: 2, maxWidth: 640 }, {}],
  screen_input: [{ type: 'screen_input', epoch, input: [{ kind: 'text', text: 'hi' }] }, {}],
  message_send: [{ type: 'message_send', to: '+910000000000', text: 'Hi', yes, idempotencyKey: PRESS }, {}],
  bye: [{ type: 'bye', why: 'unpaired' }, {}],
};
const FROM_COMPANION: SamplesOf<FromCompanion> = {
  hello: [
    { type: 'hello', deviceId, program: '1.2.0', system: 'mac', systemVersion: '26.1', name: "Meera's Mac", allowed },
    {},
  ],
  pair: [{ type: 'pair', publicKey: SIG, name: "Meera's Mac", system: 'mac' }, {}],
  allowed_changed: [{ type: 'allowed_changed', allowed }, {}],
  exec_output: [{ type: 'exec_output', n: 0, from: 'stderr', text: 'no' }, {}],
  exec_done: [{ type: 'exec_done', exitCode: 1, cut: false }, { stoppedBy: 'memory' }],
  listed: [{ type: 'listed', items: [{ path: '/a', kind: 'folder', bytes: 0 }] }, {}],
  file: [{ type: 'file', path: '/a', data: 'aGk=', hash: HASH, more: false }, {}],
  written: [{ type: 'written', hash: HASH }, {}],
  approval_needed: [
    { type: 'approval_needed', act: 'delete', paths: ['/a'], line: 'rm /a', argsHash: HASH },
    {},
    { type: 'approval_needed', act: 'overwrite', paths: ['/a'], line: 'cp b a', argsHash: HASH },
  ],
  models: [{ type: 'models', found: [{ from: 'mlx', model: 'qwen3', contextTokens: 32_768, can: ['tools'] }] }, {}],
  model_chunk: [
    { type: 'model_chunk' },
    { text: 'Hi', toolCall: { id: 't', name: 'web.read', args: anything({ a: 1 }) }, done: { input: 1, output: 2 } },
  ],
  screen_picture: [
    { type: 'screen_picture', picture: { n: 1, at: AT, width: 64, height: 64, data: 'UklGRg==' }, app: 'Notes' },
    {},
  ],
  screen_stopped: [{ type: 'screen_stopped', by: 'person' }, {}],
  load: [{ type: 'load', load: { cpuShare: 0.5, memoryBytes: 1, diskBytes: 1, at: AT } }, {}],
  message_in: [{ type: 'message_in', from: 'Lina', thread: 't', group: false, text: 'Hi', externalId: 'x' }, {}],
  message_sent: [{ type: 'message_sent', externalId: 'x' }, {}],
  error: [{ type: 'error', code: 'STALE_LEASE', detail: 'epoch 2, now 3' }, {}],
};
const TO_EXTENSION: SamplesOf<ToExtension> = {
  tab_call: [{ type: 'tab_call', epoch, op: 'click', args: record({ on: anything({ x: 1 }) }) }, {}],
  bye: [{ type: 'bye', why: 'replaced' }, {}],
};
const FROM_EXTENSION: SamplesOf<FromExtension> = {
  hello: [{ type: 'hello', deviceId, program: '1.0.0', name: 'Chrome' }, {}],
  tab_lent: [{ type: 'tab_lent', title: 'Hotels', url: 'https://hotel.example' }, {}],
  tab_back: [{ type: 'tab_back', by: 'closed' }, {}],
  tab_answer: [{ type: 'tab_answer', value: anything({ text: 'Rooms' }), covered: 1 }, {}],
  error: [{ type: 'error', code: 'INTERNAL', detail: 'the tab is gone' }, {}],
};

const inEnvelope = <B extends object>([least, more, ...others]: Sample<B>): Sample<Envelope<B>> => {
  const envelope = (body: B): Envelope<B> => ({ v: 1, id: 'q1', seq: 1, at: AT, body, sig: SIG });
  const whole = [{ ...least, ...more }, ...others] as B[];
  return [envelope(least as B), { re: 'q0' }, ...whole.map(envelope)];
};
type Row = [
  name: 'GatewayMessage' | 'CompanionMessage' | 'ToExtension' | 'FromExtension',
  type: string,
  sample: readonly object[],
];
const inEnvelopes = (name: Row[0], samples: Record<string, readonly object[]>): Row[] =>
  Object.entries(samples).map(([type, sample]) => [name, type, inEnvelope(sample as unknown as Sample<object>)]);
const plain = (name: Row[0], samples: Record<string, readonly object[]>): Row[] =>
  Object.entries(samples).map(([type, sample]) => [name, type, sample]);

export const COMPANION: readonly Row[] = [
  ...inEnvelopes('GatewayMessage', FROM_GATEWAY),
  ...inEnvelopes('CompanionMessage', FROM_COMPANION),
  ...plain('ToExtension', TO_EXTENSION),
  ...plain('FromExtension', FROM_EXTENSION),
];
