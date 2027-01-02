// What stands around the sign-in in these tests: a Postgres of its own, a clock that stands still, a mailbox, and Google and Apple
// on localhost. It starts when the first test asks for it, and only once K03 and packages/db are there.
import { afterAll, vi } from 'vitest';
import type { Mailer } from '../../../contracts/protocol/ports.ts';
import { type Db, openDbPackage } from '../F03/built.ts';
import { APP_WEB_PASS, oncePostgres } from '../F03/pg.ts';
import { APP_URL } from './browser.ts';
import { type Gateway, openAuth, type Paper } from './built.ts';
import { Provider } from './provider.ts';

// The first test of each file also waits for Postgres, and this Mac or CI may be busy with others.
vi.setConfig({ testTimeout: 90_000 });

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;

const paper = (document: Paper['document'], version: string): Paper => ({
  document,
  version,
  url: `${APP_URL}/${document}`,
});
export const PAPERS = [paper('terms', '2027-01-01'), paper('privacy', '2027-01-01')] as const;
export const NEW_TERMS = [paper('terms', '2027-03-01'), PAPERS[1]] as const;

type Mail = Parameters<Mailer['send']>[0];
/** Nothing is sent. Each mail stays here, and a test that waits for one is told at once. */
export class Mailbox implements Mailer {
  readonly mails: Mail[] = [];
  #waiting: (() => void)[] = [];

  async send(mail: Mail): Promise<{ ok: true; value: undefined }> {
    this.mails.push(mail);
    for (const tell of this.#waiting.splice(0)) tell();
    return { ok: true, value: undefined };
  }

  to(email: string): readonly Mail[] {
    return this.mails.filter((mail) => mail.to.toLowerCase() === email.toLowerCase());
  }

  /** The link in the n-th mail to this address, counted from 0. Undefined when none comes in time. */
  async link(email: string, n: number, waitMs = 3000): Promise<string | undefined> {
    const late = new Promise<'late'>((done) => setTimeout(done, waitMs, 'late').unref());
    for (;;) {
      const mail = this.to(email)[n];
      if (mail) return Object.values(mail.values).find((value) => value.startsWith(`${APP_URL}/`));
      const next = new Promise<'mail'>((tell) => this.#waiting.push(() => tell('mail')));
      if ((await Promise.race([next, late])) === 'late') return undefined;
    }
  }
}

export type World = {
  /** The program that answers. */
  gateway: Gateway;
  /** Starts one more on the same database: a second machine, or the same one after a new version of the papers came out. */
  start: (papers?: readonly Paper[]) => Gateway;
  mailbox: Mailbox;
  google: Provider;
  apple: Provider;
  /** Runs SQL as the owner, whom no row rule stops. */
  sql: (text: string) => string;
  /** One value, made by Postgres as JSON. */
  look: <T>(query: string) => T;
};

const QUIET = '\\set QUIET on\n\\pset tuples_only on\n\\pset format unaligned\n';
const postgres = oncePostgres();

const startWorld = async (): Promise<World> => {
  const createSessions = await openAuth();
  const { createDb, migrate } = await openDbPackage();
  const server = postgres();
  const { name, ownerUrl, appWebUrl } = server.createDb('k03');
  await migrate({ connectionString: ownerUrl, appWebPassword: APP_WEB_PASS });
  const db: Db = createDb({ connectionString: appWebUrl, max: 10 });
  const mailbox = new Mailbox();
  const google = new Provider('google');
  const apple = new Provider('apple');
  await Promise.all([google.start(), apple.start()]);
  afterWorld.push(() => Promise.all([db.close(), google.stop(), apple.stop()]));

  // Only Date stands still. Timers and the network go on, so nothing hangs.
  vi.useFakeTimers({ toFake: ['Date'], now: Math.ceil(Date.now() / SECOND) * SECOND });

  const sql = (text: string): string => {
    const ran = server.psql(name, `${QUIET}${text}`);
    if (!ran.ok) throw new Error(`The test's own SQL failed: ${ran.out}`);
    return ran.out.trim();
  };
  const start = (papers: readonly Paper[] = PAPERS): Gateway =>
    createSessions({
      ...{ db, mailer: mailbox, clock: { now: () => Date.now() }, papers },
      ...{ appUrl: APP_URL, secret: 'only for the tests of K03, and nowhere else' },
      ...{ google: google.app(), apple: apple.app() },
    });
  return { gateway: start(), start, mailbox, google, apple, sql, look: (query) => JSON.parse(sql(query)) };
};

const afterWorld: (() => Promise<unknown>)[] = [];
afterAll(async () => {
  for (const end of afterWorld.splice(0)) await end();
  vi.useRealTimers();
});

let started: Promise<World> | undefined;
export const world = (): Promise<World> => {
  started ??= startWorld();
  return started;
};

export const wait = (ms: number): void => {
  vi.setSystemTime(Date.now() + ms);
};
