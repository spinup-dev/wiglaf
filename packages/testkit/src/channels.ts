import type { ChannelAdapter, InboundEvent, OutboundMessage } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, NOW, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectOk } from './expect.ts';
import { APPROVAL } from './samples.ts';
import { isSigned, type SignedOptions, signedRequest } from './signed.ts';

type Card = Extract<OutboundMessage, { kind: 'approval' }>;
const ADDRESS = 'x-fake-chat';
const MOST_LETTERS = 4096;
const KINDS = new Set(['message', 'press', 'link', 'signed_out']);

/** What the fake chat app sends, signed as it signs it. Without `chat` it names no address. */
export const fakeChannelRequest = (
  events: readonly InboundEvent[],
  { chat, ...signing }: SignedOptions & { chat?: string },
): Request =>
  signedRequest('/hooks/fake', { events }, { ...signing, headers: chat === undefined ? {} : { [ADDRESS]: chat } });

const isEvent = (value: unknown): value is InboundEvent =>
  typeof value === 'object' &&
  value !== null &&
  KINDS.has(String(Reflect.get(value, 'kind'))) &&
  typeof Reflect.get(value, 'externalMessageId') === 'string';

const MONEY = /\p{Sc}\s?\d|\b(?:Rs\.?|INR|USD|EUR|GBP)\s?\d|\d\s?(?:INR|USD|EUR|GBP)\b/u;

/** AD-22: the whole act, and both buttons with their own words. */
const drawCard = ({ kind, threadId, yesLabel, noLabel, approvalId, argsHash, ...shown }: Card) => ({
  kind,
  thread: threadId,
  ...shown,
  buttons: [
    { label: yesLabel, decision: 'approve', approvalId, argsHash },
    { label: noLabel, decision: 'deny', approvalId, argsHash },
  ],
});
/** AD-23: a card that doesn't fit is never made shorter. It becomes a link. */
const renderCard = (card: Card): ReturnType<ChannelAdapter['render']> => {
  const payload = drawCard(card);
  const text = JSON.stringify([card.title, card.lines, card.recipients, card.body, card.yesLabel, card.noLabel]);
  return text.length > MOST_LETTERS || MONEY.test(text) ? { fits: false } : { fits: true, payload };
};

export const fakeChannelAdapter = (options: Timed = {}): ChannelAdapter => {
  const now = nowOf(options);
  const sent = new Set<string>();
  return {
    provider: 'telegram',
    verify: (request, secret) => isSigned(request, secret, now()),
    externalId: async (request) => request.headers.get(ADDRESS),
    parse: async (request) => {
      const content: unknown = await request.json().catch(() => null);
      const events: unknown = content && typeof content === 'object' ? Reflect.get(content, 'events') : undefined;
      const isRight = Array.isArray(events) && events.every(isEvent);
      return isRight ? ok(events) : fail('BAD_INPUT', 'expected { events: [...] }');
    },
    render: (message) => {
      if (message.kind === 'approval') return renderCard(message);
      const { kind, threadId, ...shown } = message;
      if (kind === 'decided') return { fits: true, payload: { kind, thread: threadId, ...shown } };
      if (message.text.length > MOST_LETTERS || (message.files?.length ?? 0) > 0) return { fits: false };
      return { fits: true, payload: { thread: threadId, text: message.text } };
    },
    send: async (_payload, credentials) => {
      if (!credentials) return fail('NOT_ALLOWED', 'missing credentials');
      const externalId = `sent-${sent.size + 1}`;
      sent.add(externalId);
      return ok({ externalId });
    },
    replace: async (externalId, _payload, credentials) => {
      if (!credentials) return fail('NOT_ALLOWED', 'missing credentials');
      return sent.has(externalId) ? okVoid() : fail('NOT_FOUND', `${externalId} was never sent`);
    },
  };
};

const HI: InboundEvent = {
  kind: 'message',
  externalMessageId: 'm1',
  externalThreadId: 't1',
  externalUserId: 'u1',
  text: 'hi',
  files: [],
  group: false,
  mentioned: false,
};
const CARD: Card = {
  kind: 'approval',
  threadId: 't1',
  title: 'Send this email?',
  lines: [{ label: 'From', value: 'meera@example.invalid' }],
  recipients: [{ address: 'kiran@example.invalid', as: 'bcc' }],
  body: 'The hall is free.',
  yesLabel: 'Send to 1 person',
  noLabel: "Don't send",
  approvalId: APPROVAL,
  argsHash: '0'.repeat(64),
  cardUrl: 'https://app.example.invalid/a/1',
};

const showsWholeCards = (adapter: ChannelAdapter): void => {
  const drawn = JSON.stringify(adapter.render(CARD));
  for (const part of ['kiran@example.invalid', CARD.body, CARD.yesLabel, CARD.noLabel]) {
    assert(drawn.includes(part), `ChannelAdapter.render must show "${part}" on the card`);
  }
  const unfit: Card[] = [
    { ...CARD, body: 'a'.repeat(100_000) },
    { ...CARD, lines: [{ label: 'Amount', value: 'INR 420000' }] },
  ];
  for (const card of unfit) assert(!adapter.render(card).fits, 'ChannelAdapter.render must never shorten a card');
};

export const channelAdapterSuite: PortSuite<ChannelAdapter> = async (make) => {
  const adapter = await make();
  const providers = ['telegram', 'whatsapp', 'slack', 'discord', 'email', 'imessage', 'voice'];
  assert(providers.includes(adapter.provider), 'ChannelAdapter.provider must be a known provider');
  const signed = (o: { chat?: string; at?: number } = {}): Request =>
    fakeChannelRequest([HI], { secret: 'secret', chat: 'chat-1', ...o });
  const request = signed();
  assert(await adapter.verify(request, 'secret'), 'ChannelAdapter.verify must accept the right secret');
  assert(!(await adapter.verify(request, 'wrong')), 'ChannelAdapter.verify must reject a wrong secret');
  assert(
    !(await adapter.verify(signed({ at: NOW - 600_000 }), 'secret')),
    'ChannelAdapter.verify must reject an old one',
  );
  const changed = new Request(request.url, { method: 'POST', headers: request.headers, body: '{"events":[]}' });
  assert(!(await adapter.verify(changed, 'secret')), 'ChannelAdapter.verify must reject a changed body');
  assert((await adapter.externalId(request)) === 'chat-1', 'ChannelAdapter.externalId must name the account');
  const nowhere = fakeChannelRequest([HI], { secret: 'secret' });
  assert((await adapter.externalId(nowhere)) === null, 'ChannelAdapter.externalId must say null without an address');
  const events = expectOk(await adapter.parse(request), 'ChannelAdapter.parse');
  assert(events.length === 1, 'ChannelAdapter.parse must return the events');
  const text = adapter.render({ kind: 'text', threadId: 't1', text: 'hello' });
  assert(text.fits, 'ChannelAdapter.render must fit short text');
  showsWholeCards(adapter);
  const sent = expectOk(await adapter.send(text.fits && text.payload, 'token'), 'ChannelAdapter.send');
  assert(sent.externalId.length > 0, 'ChannelAdapter.send must return an external id');
  if (adapter.replace) expectOk(await adapter.replace(sent.externalId, {}, 'token'), 'ChannelAdapter.replace');
};
