import type { Artifact, ArtifactId, ChannelAdapter, Exporter, InboundEvent, Sites } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, expectOk, fail, NOW, ok, okVoid } from './core.ts';
import { APPROVAL } from './samples.ts';

export const fakeChannelAdapter = (): ChannelAdapter => {
  let seq = 0;
  return {
    provider: 'telegram',
    verify: async (request, secret) => secret.length > 0 && request.headers.get('x-fake-signature') === secret,
    externalId: async (request) => request.headers.get('x-fake-chat') ?? 'chat-1',
    parse: async (request) => {
      const payload: unknown = await request.json().catch(() => null);
      const data = payload as { events?: InboundEvent[] } | null;
      if (!data || !Array.isArray(data.events)) return fail('BAD_INPUT', 'expected { events: [...] }');
      return ok(data.events);
    },
    render: (message) => {
      if (message.kind !== 'text') return { fits: true, payload: { kind: message.kind, thread: message.threadId } };
      if (message.text.length > 4096 || (message.files?.length ?? 0) > 0) return { fits: false };
      return { fits: true, payload: { thread: message.threadId, text: message.text } };
    },
    send: async (_payload, credentials) => {
      if (!credentials) return fail('NOT_ALLOWED', 'missing credentials');
      seq += 1;
      return ok({ externalId: `sent-${seq}` });
    },
    replace: async () => okVoid(),
  };
};

const channelRequest = (): Request =>
  new Request('https://gateway.fake/hook', {
    method: 'POST',
    headers: { 'x-fake-signature': 'secret', 'x-fake-chat': 'chat-1' },
    body: JSON.stringify({
      events: [
        {
          kind: 'message',
          externalMessageId: 'm1',
          externalThreadId: 't1',
          externalUserId: 'u1',
          text: 'hi',
          files: [],
          group: false,
          mentioned: false,
        },
      ],
    }),
  });

export const channelAdapterSuite: PortSuite<ChannelAdapter> = async (make) => {
  const adapter = await make();
  const providers = ['telegram', 'whatsapp', 'slack', 'discord', 'email', 'imessage', 'voice'];
  assert(providers.includes(adapter.provider), 'ChannelAdapter.provider must be a known provider');
  const request = channelRequest();
  assert(await adapter.verify(request, 'secret'), 'ChannelAdapter.verify must accept the right secret');
  assert(!(await adapter.verify(request, 'wrong')), 'ChannelAdapter.verify must reject a wrong secret');
  assert((await adapter.externalId(request)) !== null, 'ChannelAdapter.externalId must name the account');
  const events = expectOk(await adapter.parse(request), 'ChannelAdapter.parse');
  assert(events.length === 1, 'ChannelAdapter.parse must return the events');
  const fits = adapter.render({ kind: 'text', threadId: 't1', text: 'hello' });
  assert(fits.fits, 'ChannelAdapter.render must fit short text');
  const sent = expectOk(await adapter.send({ thread: 't1' }, 'token'), 'ChannelAdapter.send');
  assert(sent.externalId.length > 0, 'ChannelAdapter.send must return an external id');
  if (adapter.replace) expectOk(await adapter.replace(sent.externalId, {}, 'token'), 'ChannelAdapter.replace');
};

const sampleArtifact = (): Artifact => ({
  id: 'art-1' as ArtifactId,
  kind: 'doc',
  title: 'Fake doc',
  hash: '0'.repeat(64),
  version: 1,
  privacy: 'private_no_train',
  madeBy: 'fake',
  pinned: false,
  updatedAt: NOW,
});

export const fakeExporter = (): Exporter => ({
  as: 'docx',
  kinds: ['doc'],
  write: async (_file, body) => ok(body),
  read: async (body) => ok(body),
});

export const exporterSuite: PortSuite<Exporter> = async (make) => {
  const exporter = await make();
  assert(exporter.as.length > 0, 'Exporter.as must name a format');
  assert(exporter.kinds.length > 0, 'Exporter.kinds must name kinds');
  const file = sampleArtifact();
  const body = new TextEncoder().encode('hello');
  const written = expectOk(await exporter.write(file, body), 'Exporter.write');
  assert(written.length > 0, 'Exporter.write must return bytes');
  if (exporter.read) expectOk(await exporter.read(written), 'Exporter.read');
};

export const fakeSites = (): Sites => {
  const live = new Map<string, string>();
  let seq = 0;
  return {
    publish: async (p) => {
      seq += 1;
      const url = `https://sites.fake/${p.slug}/${seq}`;
      live.set(String(p.id), url);
      return ok({ url });
    },
    takeDown: async (id) => {
      live.delete(String(id));
      return okVoid();
    },
  };
};

export const sitesSuite: PortSuite<Sites> = async (make) => {
  const sites = await make();
  const id = 'art-site' as ArtifactId;
  const published = expectOk(
    await sites.publish({ id, version: 1, slug: 'lantern', for: 'public', approvalId: APPROVAL }),
    'Sites.publish',
  );
  assert(published.url.length > 0, 'Sites.publish must return a url');
  expectOk(await sites.takeDown(id), 'Sites.takeDown');
};
