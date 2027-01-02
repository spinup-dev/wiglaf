// What is written down when something is refused or breaks. Never a key, a token, or what a person sent in.
import type { Clock, Redactor } from '@app/protocol';
import { type Refusal, statusOf } from './refusals.ts';

/** What one request leaves behind while it goes through. */
export interface Trail {
  /** The pattern of the address, never the address itself: a state or a code can stand in that. */
  readonly route: string;
  traceId?: string;
  /** What the person sent in, so that it can be taken out of a detail that repeats it. */
  sent?: unknown;
}

interface JournalNeeds {
  redactor: Pick<Redactor, 'clean'>;
  clock: Clock;
  log(line: Readonly<Record<string, unknown>>): void;
}

const SHORTEST = 4;
const PLAIN_NAME = /^[A-Za-z_]\w{0,40}$/;
/** Every text in it, and every field's name that isn't an ordinary one. */
const wordsIn = (sent: unknown): string[] => {
  if (typeof sent === 'string') return [sent];
  if (Array.isArray(sent)) return sent.flatMap(wordsIn);
  if (typeof sent !== 'object' || sent === null) return [];
  return Object.entries(sent).flatMap(([name, value]) => [...(PLAIN_NAME.test(name) ? [] : [name]), ...wordsIn(value)]);
};
const withoutSent = (text: string, sent: unknown): string =>
  wordsIn(sent)
    .filter((word) => word.length >= SHORTEST)
    .sort((a, b) => b.length - a.length)
    .flatMap((word) => [word, JSON.stringify(word).slice(1, -1)])
    .reduce((left, word) => left.replaceAll(word, '…'), text);

const fieldOf = (why: unknown, name: string): unknown =>
  typeof why === 'object' && why !== null ? Reflect.get(why, name) : undefined;
const wordOf = (why: unknown, name: string): string | undefined => {
  const found = fieldOf(why, name) ?? fieldOf(fieldOf(why, 'cause'), name);
  return typeof found === 'string' && /^[\w.-]{1,80}$/.test(found) ? found : undefined;
};
/** Where it broke. An error's own words may repeat what a person wrote, and they stand first in the stack, so they're left out. */
const placesOf = (why: unknown): string[] => {
  if (!(why instanceof Error) || !why.stack) return [];
  const from = why.stack.indexOf(why.message);
  if (from < 0) return [];
  return why.stack
    .slice(from + why.message.length)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at '));
};

export class Journal {
  readonly #needs: JournalNeeds;

  constructor(needs: JournalNeeds) {
    this.#needs = needs;
  }

  refused(trail: Trail, error: Refusal): void {
    const detail = this.#clean(withoutSent(error.detail, trail.sent));
    this.#write(trail, { code: error.code, status: statusOf(error), detail });
  }

  broke(trail: Trail, why: unknown): void {
    const error = { name: wordOf(why, 'name'), code: wordOf(why, 'code'), constraint: wordOf(why, 'constraint') };
    this.#write(trail, { code: 'INTERNAL', status: 500, error, places: this.#clean(placesOf(why).join('\n')) });
  }

  /** A line that can't be cleaned isn't written. */
  #clean(text: string): string {
    try {
      return this.#needs.redactor.clean(text).text;
    } catch {
      return 'left out: it could not be cleaned';
    }
  }

  #write({ route, traceId }: Trail, line: Readonly<Record<string, unknown>>): void {
    try {
      this.#needs.log({ at: this.#needs.clock.now(), route, traceId, ...line });
    } catch {
      // The person still gets their answer when the log is down, and there's no other place to say so.
    }
  }
}
