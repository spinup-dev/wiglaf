import type { Mailer, NetGuard, Notifier, Redactor, SpeechWriter, UserId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { expectOk, fail, ok, okVoid } from './core.ts';
import { USER } from './samples.ts';

export const fakeNotifier = (): Notifier => {
  const notices = new Map<string, { userId: UserId; reason: string; ref: string; dedupeKey: string }>();
  return {
    notify: async (n) => {
      notices.set(`${n.userId}\0${n.dedupeKey}`, n);
    },
    clear: async (userId, dedupeKey) => {
      notices.delete(`${userId}\0${dedupeKey}`);
    },
  };
};

export const notifierSuite: PortSuite<Notifier> = async (make) => {
  const notifier = await make();
  await notifier.notify({ userId: USER, reason: 'ready', ref: 'item://docs/doc/1', dedupeKey: 'k1' });
  await notifier.clear(USER, 'k1');
};

export const fakeMailer = (): Mailer => ({
  send: async (mail) => (mail.to ? okVoid() : fail('BAD_INPUT', 'a recipient is required')),
});

export const mailerSuite: PortSuite<Mailer> = async (make) => {
  const mailer = await make();
  expectOk(
    await mailer.send({
      to: 'person@example.invalid',
      template: 'sign_in',
      language: 'en',
      values: { code: '123456' },
      dedupeKey: 'mail-1',
    }),
    'Mailer.send',
  );
};

export const fakeSpeechWriter = (): SpeechWriter => ({
  write: async (p) =>
    p.sound.length === 0
      ? fail('BAD_INPUT', 'sound is empty')
      : ok({ text: 'fake transcript', language: 'en', seconds: 1 }),
});

export const speechWriterSuite: PortSuite<SpeechWriter> = async (make) => {
  const speech = await make();
  const heard = expectOk(
    await speech.write({ sound: new Uint8Array([1, 2, 3]), mime: 'audio/webm', sources: 'private' }),
    'SpeechWriter.write',
  );
  if (!heard.text || !heard.language) throw new Error('SpeechWriter.write must return words and a language');
};

export const fakeNetGuard = (): NetGuard => ({
  fetch: async (url) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return fail('SSRF_BLOCKED', `protocol ${parsed.protocol}`);
      }
      return ok(new Response(`fake response from ${url}`, { status: 200 }));
    } catch {
      return fail('BAD_INPUT', `bad url ${url}`);
    }
  },
});

export const netGuardSuite: PortSuite<NetGuard> = async (make) => {
  const net = await make();
  const response = expectOk(await net.fetch('https://example.invalid/page'), 'NetGuard.fetch');
  if (!(response instanceof Response)) throw new Error('NetGuard.fetch must return a Response');
};

export const fakeRedactor = (): Redactor => ({
  clean: (text) => ({ text, found: [] }),
  stream: () => new TransformStream<string, string>(),
});

export const redactorSuite: PortSuite<Redactor> = async (make) => {
  const redactor = await make();
  const cleaned = redactor.clean('hello');
  if (cleaned.text !== 'hello' || !Array.isArray(cleaned.found)) {
    throw new Error('Redactor.clean must return text and found entries');
  }
  const stream = redactor.stream();
  if (!(stream instanceof TransformStream)) throw new Error('Redactor.stream must return a TransformStream');
};
