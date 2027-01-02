import type { Audit, Mailer, Notifier, SpeechWriter } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, ok, okVoid } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { Rows } from './rows.ts';
import { USER } from './samples.ts';

type Notice = Parameters<Notifier['notify']>[0];
type Mail = Parameters<Mailer['send']>[0];
type AuditLine = Parameters<Audit['append']>[0];

export interface FakeNotifier extends Notifier {
  /** What still stands on the person's devices. */
  shown(): readonly Notice[];
}
export const fakeNotifier = (): FakeNotifier => {
  const notices = new Rows<Notice>();
  return {
    notify: async (n) => {
      notices.put(`${n.userId}\0${n.dedupeKey}`, n);
    },
    clear: async (userId, dedupeKey) => {
      notices.remove(`${userId}\0${dedupeKey}`);
    },
    shown: () => notices.all(),
  };
};

export const notifierSuite: PortSuite<Notifier> = async (make) => {
  const notifier = await make();
  await notifier.notify({ userId: USER, reason: 'ready', ref: 'item://docs/doc/1', dedupeKey: 'k1' });
  await notifier.clear(USER, 'k1');
};

export interface FakeMailer extends Mailer {
  /** Every mail that went out, each once. */
  sent(): readonly Mail[];
}
export const fakeMailer = (): FakeMailer => {
  const mails = new Rows<Mail>();
  return {
    send: async (mail) => {
      if (!mail.to.includes('@')) return fail('BAD_INPUT', 'an address is required');
      if (!mails.get(mail.dedupeKey)) mails.put(mail.dedupeKey, mail);
      return okVoid();
    },
    sent: () => mails.all(),
  };
};

export const mailerSuite: PortSuite<Mailer> = async (make) => {
  const mailer = await make();
  const mail: Mail = {
    to: 'person@example.invalid',
    template: 'sign_in',
    language: 'en',
    values: { code: '123456' },
    dedupeKey: 'mail-1',
  };
  expectOk(await mailer.send(mail), 'Mailer.send');
  assert(!(await mailer.send({ ...mail, to: '', dedupeKey: 'mail-2' })).ok, 'Mailer.send must refuse an empty address');
};

export interface FakeAudit extends Audit {
  lines(): readonly AuditLine[];
}
export const fakeAudit = (): FakeAudit => {
  const lines = new Rows<AuditLine>();
  let seq = 0;
  return {
    append: async (line) => {
      seq += 1;
      lines.put(String(seq), line);
      return seq;
    },
    lines: () => lines.all(),
  };
};

export const auditSuite: PortSuite<Audit> = async (make) => {
  const audit = await make();
  const one = await audit.append({ by: { type: 'person', id: 'user-1' }, action: 'suite.one' });
  const two = await audit.append({ by: { type: 'person', id: 'user-1' }, action: 'suite.two' });
  assert(two > one, 'Audit.append must give rising numbers');
};

export const fakeSpeechWriter = (): SpeechWriter => ({
  write: async (p) =>
    p.sound.length === 0
      ? fail('BAD_INPUT', 'sound is empty')
      : ok({ text: 'fake transcript', language: 'en', seconds: 1 }),
});

export const speechWriterSuite: PortSuite<SpeechWriter> = async (make) => {
  const speech = await make();
  const sound = new Uint8Array([1, 2, 3]);
  const heard = expectOk(await speech.write({ sound, mime: 'audio/webm', sources: 'private' }), 'SpeechWriter.write');
  assert(heard.text && heard.language, 'SpeechWriter.write must return words and a language');
  const empty = await speech.write({ sound: new Uint8Array(), mime: 'audio/webm', sources: 'private' });
  expectErr(empty, 'BAD_INPUT', 'SpeechWriter.write without sound');
};
