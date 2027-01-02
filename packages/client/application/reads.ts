import type { ActorKey, CommandAnswer, Millis, ReadId, ReadState, StoredEvent } from '../../protocol/src/index.ts';
import type { Refusal } from '../domain/answer.ts';
import type { KeptRead } from '../domain/kept.ts';
import type { DeviceClock } from '../domain/ports.ts';
import { touches } from '../domain/touches.ts';
import type { LineState } from './actor-line.ts';
import type { ShelfKeep } from './keep.ts';

export type Question = { readonly command: ReadId; readonly input: unknown; readonly on?: ActorKey | undefined };
type Needs = {
  clock: DeviceClock;
  shelf: ShelfKeep;
  /** null: no connection. */
  look(question: Question): Promise<CommandAnswer | null>;
  state(): LineState;
};
type Entry = {
  readonly question: Question;
  readonly name: string;
  readonly listeners: Set<() => void>;
  kept: KeptRead | null;
  refused: Refusal | null;
  /** Something changed since it was answered, or it never was. */
  isStale: boolean;
  isAsking: boolean;
  askedAt: Millis;
  isPaused: boolean;
  shown: ReadState<unknown>;
};
/** Two questions of the same kind are at least this far apart, however fast the events come. */
const APART: Millis = 300;
const MOST: number = 200;
const LOADING: ReadState<unknown> = { state: 'loading' };
const OFFLINE: ReadState<unknown> = { state: 'offline' };
/** The thing isn't the person's to see, or isn't there any more. So what was shown of it goes too. */
const GONE = new Set<string>(['NOT_ALLOWED', 'NOT_FOUND']);

export const nameOf = ({ command, input, on }: Question): string => JSON.stringify([command, input, on]);

/** What the screens have read: one answer for each question, however many parts ask it, until an event makes it old. */
export class Reads {
  readonly #needs: Needs;
  readonly #entries = new Map<string, Entry>();
  #wasOffline = true;
  #isOver = false;

  constructor(needs: Needs) {
    this.#needs = needs;
  }

  /** Gives the same object until something changed, as React wants it. */
  stateOf(question: Question): ReadState<unknown> {
    const entry = this.#entries.get(nameOf(question));
    return entry?.shown ?? (this.#needs.state() === 'offline' ? OFFLINE : LOADING);
  }
  /** From here on the answer is kept fresh, until the last one who listens has gone. */
  listen(question: Question, listener: () => void): () => void {
    const entry = this.#entryOf(question);
    entry.listeners.add(listener);
    this.#want(entry);
    return () => {
      entry.listeners.delete(listener);
      this.#tidy();
    };
  }
  again(question: Question): void {
    const entry = this.#entryOf(question);
    entry.isStale = true;
    this.#want(entry);
  }
  #entryOf(question: Question): Entry {
    const name = nameOf(question);
    const found = this.#entries.get(name);
    if (found) return found;
    const entry: Entry = {
      question,
      name,
      listeners: new Set(),
      kept: null,
      refused: null,
      isStale: true,
      isAsking: false,
      askedAt: 0,
      isPaused: false,
      shown: LOADING,
    };
    this.#entries.set(name, entry);
    this.#draw(entry);
    void this.#recall(entry);
    return entry;
  }
  /** What the device still has from before. */
  async #recall(entry: Entry): Promise<void> {
    const kept = await this.#needs.shelf.answer(entry.name);
    if (!kept || entry.kept || entry.refused || this.#isOver) return;
    entry.kept = kept;
    this.#draw(entry);
  }

  hear(event: StoredEvent): void {
    this.#makeOld(({ question }) => touches(event, question.command, question.input));
  }
  startOver(): void {
    this.#makeOld(() => true);
  }
  #makeOld(isOld: (entry: Entry) => boolean): void {
    for (const entry of this.#entries.values()) {
      if (!isOld(entry)) continue;
      entry.isStale = true;
      this.#want(entry);
    }
  }
  became(state: LineState): void {
    if (state === 'offline') this.#wasOffline = true;
    // After a short break the events say what changed. After a long one each list is from another time, so each is asked again.
    if (state === 'online' && this.#wasOffline) {
      this.#wasOffline = false;
      for (const entry of this.#entries.values()) entry.isStale = true;
    }
    for (const entry of this.#entries.values()) {
      this.#want(entry);
      this.#draw(entry);
    }
  }

  #want(entry: Entry): void {
    const isIdle = !entry.isStale || entry.isAsking || entry.isPaused || entry.listeners.size === 0;
    if (isIdle || this.#isOver || this.#needs.state() !== 'online') return;
    const { clock } = this.#needs;
    const wait = entry.askedAt + APART - clock.now();
    if (wait <= 0) return void this.#ask(entry);
    entry.isPaused = true;
    clock.after(wait, () => {
      entry.isPaused = false;
      this.#want(entry);
    });
  }
  async #ask(entry: Entry): Promise<void> {
    entry.isAsking = true;
    entry.isStale = false;
    entry.askedAt = this.#needs.clock.now();
    this.#draw(entry);
    const answer = await this.#needs.look(entry.question);
    if (this.#isOver) return;
    entry.isAsking = false;
    if (answer) this.#settle(entry, answer);
    else entry.isStale = true;
    this.#draw(entry);
    this.#want(entry);
  }
  #settle(entry: Entry, answer: CommandAnswer): void {
    if (answer.kind === 'done') {
      entry.kept = { value: answer.output, at: this.#needs.clock.now() };
      entry.refused = null;
      void this.#needs.shelf.putAnswer(entry.name, entry.kept);
      return;
    }
    entry.refused = answer.kind === 'failed' ? answer.error : { code: 'INTERNAL' };
    if (!GONE.has(entry.refused.code)) return;
    entry.kept = null;
    void this.#needs.shelf.putAnswer(entry.name, null);
  }

  #draw(entry: Entry): void {
    const shown = this.#shownOf(entry);
    if (isSame(shown, entry.shown)) return;
    entry.shown = shown;
    for (const listener of [...entry.listeners]) listener();
  }
  #shownOf({ kept, refused, isAsking, isStale }: Entry): ReadState<unknown> {
    const state = this.#needs.state();
    const had = kept ? { value: kept.value } : {};
    if (refused?.code === 'NOT_ALLOWED') return { state: 'not_allowed' };
    if (state === 'offline') return { state: 'offline', ...had, ...(kept && { at: kept.at }) };
    if (isAsking) return { state: 'loading', ...had };
    if (refused) return { state: 'failed', error: refused, ...had };
    return kept && !isStale ? { state: 'ready', value: kept.value, at: kept.at } : { state: 'loading', ...had };
  }
  /** The ones nobody looks at go first, the oldest before the others. */
  #tidy(): void {
    const idle = [...this.#entries.values()].filter(({ listeners, isAsking }) => listeners.size === 0 && !isAsking);
    const old = idle.sort((a, b) => b.askedAt - a.askedAt).slice(MOST);
    for (const { name } of old) {
      this.#entries.delete(name);
      void this.#needs.shelf.putAnswer(name, null);
    }
  }
  /** Nothing is asked, kept or shown any more. */
  end(): void {
    this.#isOver = true;
    this.#entries.clear();
  }
}
const isSame = (one: ReadState<unknown>, other: ReadState<unknown>): boolean => {
  const { value: first, ...rest } = { value: undefined, ...one };
  const { value: second, ...others } = { value: undefined, ...other };
  return first === second && JSON.stringify(rest) === JSON.stringify(others);
};
