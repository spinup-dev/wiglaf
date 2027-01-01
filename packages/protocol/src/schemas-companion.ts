import type { ZodType } from 'zod';
import { z } from 'zod';
import { errorCode, handInput, screenPicture } from './schemas-core.ts';
import { id, type Mode, o, u } from './schemas-kit.ts';

const system = () => z.enum(['mac', 'windows', 'linux']);
const why = () => z.enum(['turned_off', 'unpaired', 'replaced']);

const yes = (m: Mode): ZodType =>
  o(m, { approvalId: z.string(), argsHash: z.string(), expiresAt: z.number(), sig: z.string() });

const allowed = (m: Mode): ZodType =>
  o(m, {
    folders: z.array(z.string()), models: z.boolean(), screen: z.boolean(),
    apps: z.array(z.string()), messages: z.boolean(),
  });

const fromGateway = (m: Mode): ZodType =>
  u([
    o(m, {
      type: z.literal('welcome'), deviceId: id<'device'>(), workspaceId: id<'workspace'>(), handId: id<'hand'>(),
      serverKey: z.string(),
      newest: u([z.null(), o(m, { version: z.string(), url: z.string(), sha256: z.string(), sig: z.string() })]),
    }),
    o(m, { type: z.literal('pair_code'), code: z.string(), expiresAt: z.number() }),
    o(m, {
      type: z.literal('exec'), epoch: z.number(), line: z.string(), folder: z.string(), timeoutMs: z.number(),
      maxBytes: z.number(), idempotencyKey: z.string(),
    }),
    o(m, { type: z.literal('exec_stop'), execId: z.string() }),
    o(m, { type: z.literal('list'), epoch: z.number(), path: z.string() }),
    o(m, { type: z.literal('read'), epoch: z.number(), path: z.string() }),
    o(m, { type: z.literal('write'), epoch: z.number(), path: z.string(), data: z.string(), baseHash: z.string().optional() }),
    o(m, { type: z.literal('remove'), epoch: z.number(), path: z.string(), yes: yes(m) }),
    o(m, { type: z.literal('decided'), approvalNeeded: z.string(), yes: u([yes(m), z.null()]) }),
    o(m, {
      type: z.literal('model'), model: z.string(), messages: z.array(z.unknown()), tools: z.array(z.unknown()),
      maxTokens: z.number(),
    }),
    o(m, { type: z.literal('model_stop'), modelId: z.string() }),
    o(m, {
      type: z.literal('screen_watch'), epoch: z.number(), on: z.boolean(), maxPerSecond: z.number(), maxWidth: z.number(),
    }),
    o(m, { type: z.literal('screen_input'), epoch: z.number(), input: z.array(handInput(m)) }),
    o(m, {
      type: z.literal('message_send'), to: z.string(), text: z.string(), yes: yes(m), idempotencyKey: z.string(),
    }),
    o(m, { type: z.literal('bye'), why: why() }),
  ]);

const fromCompanion = (m: Mode): ZodType =>
  u([
    o(m, {
      type: z.literal('hello'), deviceId: id<'device'>(), program: z.string(), system: system(),
      systemVersion: z.string(), name: z.string(), allowed: allowed(m),
    }),
    o(m, { type: z.literal('pair'), publicKey: z.string(), name: z.string(), system: system() }),
    o(m, { type: z.literal('allowed_changed'), allowed: allowed(m) }),
    o(m, { type: z.literal('exec_output'), n: z.number(), from: z.enum(['stdout', 'stderr']), text: z.string() }),
    o(m, { type: z.literal('exec_done'), exitCode: z.number(), cut: z.boolean(), stoppedBy: z.enum(['timeout', 'signal', 'memory']).optional() }),
    o(m, { type: z.literal('listed'), items: z.array(o(m, { path: z.string(), kind: z.enum(['file', 'folder', 'link']), bytes: z.number() })) }),
    o(m, { type: z.literal('file'), path: z.string(), data: z.string(), hash: z.string(), more: z.boolean() }),
    o(m, { type: z.literal('written'), hash: z.string() }),
    o(m, {
      type: z.literal('approval_needed'), act: z.enum(['delete', 'overwrite', 'run']), paths: z.array(z.string()),
      line: z.string(), argsHash: z.string(),
    }),
    o(m, {
      type: z.literal('models'),
      found: z.array(o(m, {
        from: z.enum(['ollama', 'lm_studio', 'mlx']), model: z.string(), contextTokens: z.number(),
        can: z.array(z.string()),
      })),
    }),
    o(m, {
      type: z.literal('model_chunk'), text: z.string().optional(),
      toolCall: o(m, { id: z.string(), name: z.string(), args: z.unknown() }).optional(),
      done: o(m, { input: z.number(), output: z.number() }).optional(),
    }),
    o(m, { type: z.literal('screen_picture'), picture: screenPicture(m), app: z.string() }),
    o(m, { type: z.literal('screen_stopped'), by: z.enum(['person', 'app_not_allowed']) }),
    o(m, { type: z.literal('load'), load: o(m, { cpuShare: z.number(), memoryBytes: z.number(), diskBytes: z.number(), at: z.number() }) }),
    o(m, {
      type: z.literal('message_in'), from: z.string(), thread: z.string(), group: z.boolean(), text: z.string(),
      externalId: z.string(),
    }),
    o(m, { type: z.literal('message_sent'), externalId: z.string() }),
    o(m, { type: z.literal('error'), code: errorCode(), detail: z.string() }),
  ]);

const envelope = (m: Mode, body: ZodType): ZodType =>
  o(m, { v: z.literal(1), id: z.string(), re: z.string().optional(), seq: z.number(), at: z.number(), body, sig: z.string() });

export const gatewayMessage = (m: Mode): ZodType => envelope(m, fromGateway(m));
export const companionMessage = (m: Mode): ZodType => envelope(m, fromCompanion(m));

export const toExtension = (m: Mode): ZodType =>
  u([
    o(m, {
      type: z.literal('tab_call'), epoch: z.number(),
      op: z.enum(['open', 'text', 'screenshot', 'click', 'type', 'press', 'scroll', 'back']),
      args: z.record(z.string(), z.unknown()),
    }),
    o(m, { type: z.literal('bye'), why: why() }),
  ]);

export const fromExtension = (m: Mode): ZodType =>
  u([
    o(m, { type: z.literal('hello'), deviceId: id<'device'>(), program: z.string(), name: z.string() }),
    o(m, { type: z.literal('tab_lent'), title: z.string(), url: z.string() }),
    o(m, { type: z.literal('tab_back'), by: z.enum(['person', 'closed']) }),
    o(m, { type: z.literal('tab_answer'), value: z.unknown(), covered: z.number() }),
    o(m, { type: z.literal('error'), code: errorCode(), detail: z.string() }),
  ]);
