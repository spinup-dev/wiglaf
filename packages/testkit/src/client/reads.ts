import type { CommandAnswer, CommandId, Millis, ServerEvent, WorkspaceId } from '../../../protocol/src/index.ts';
import { touches } from './touches.ts';
import type { Line } from './types.ts';

type Fault = Extract<CommandAnswer, { kind: 'failed' }>['error'];
/** ReadState of client.ts, before anyone knows which command it is of. */
type State =
  | { state: 'loading'; value?: unknown }
  | { state: 'ready'; value: unknown; at: Millis }
  | { state: 'offline'; value?: unknown; at?: Millis }
  | { state: 'not_allowed' }
  | { state: 'failed'; error: Fault; value?: unknown };
type Asked = { ws: WorkspaceId; command: CommandId; input: unknown };
type Ask = (asked: Asked) => { answer: CommandAnswer | 'never'; at: Millis };
type Entry = Asked & {
  /** The last good answer. */
  kept?: { value: unknown; at: Millis } | undefined;
  refused?: Fault | undefined;
  /** Something changed since it was answered, or it never was. */
  isOld: boolean;
  shown: State;
};
const LOADING: State = { state: 'loading' };
/** It isn't there any more, or isn't theirs to see. So what was shown of it goes too. */
const GONE: readonly Fault['code'][] = ['NOT_FOUND', 'NOT_ALLOWED'];

/** What useRead keeps: one answer for each question, until someone or something makes it ask again. */
export class Reads {
  readonly #entries = new Map<string, Entry>();
  readonly #listeners = new Set<() => void>();
  readonly #ask: Ask;
  #line: Line;
  #isOver = false;

  constructor(ask: Ask, line: Line) {
    this.#ask = ask;
    this.#line = line;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** Gives the same object until something changed, as React wants it. */
  stateOf(key: string, asked: Asked): State {
    if (this.#isOver) return LOADING;
    const found = this.#entries.get(key);
    if (found) return found.shown;
    const entry: Entry = { ...asked, isOld: true, shown: LOADING };
    this.#look(entry);
    this.#entries.set(key, entry);
    return entry.shown;
  }

  /** Makes them old. They're asked at once when there's a line, and otherwise when it's back. */
  again(wanted: (asked: Asked, key: string) => boolean): void {
    for (const [key, entry] of this.#entries) {
      if (!wanted(entry, key)) continue;
      entry.isOld = true;
      this.#look(entry);
    }
    this.#draw();
  }

  tell(event: ServerEvent): void {
    this.again(({ command, input }) => touches(event, command, input));
  }

  /** Nobody knows what was missed without a line, so then everything is old. After a short break the events say it. */
  setLine(line: Line): void {
    this.#line = line;
    for (const entry of this.#entries.values()) {
      if (line === 'offline') entry.isOld = true;
      this.#look(entry);
    }
    this.#draw();
  }

  /** The person has gone, and with them everything they read. */
  end(): void {
    this.#isOver = true;
    this.#entries.clear();
    this.#draw();
  }

  #draw(): void {
    for (const listener of [...this.#listeners]) listener();
  }

  #look(entry: Entry): void {
    if (entry.isOld && this.#line === 'online') this.#askFor(entry);
    entry.shown = this.#shownOf(entry);
  }

  #askFor(entry: Entry): void {
    const { answer, at } = this.#ask(entry);
    if (answer === 'never') return;
    if (answer.kind === 'waiting') throw new Error(`${entry.command} only looks, so it never waits for a yes`);
    entry.isOld = false;
    entry.refused = answer.kind === 'failed' ? answer.error : undefined;
    if (answer.kind === 'done') entry.kept = { value: answer.output, at };
    else if (GONE.includes(answer.error.code)) entry.kept = undefined;
  }

  #shownOf({ kept, refused, isOld }: Entry): State {
    const had = kept ? { value: kept.value } : {};
    if (refused?.code === 'NOT_ALLOWED') return { state: 'not_allowed' };
    if (this.#line === 'offline') return { state: 'offline', ...had, ...(kept && { at: kept.at }) };
    if (isOld) return { state: 'loading', ...had };
    if (refused) return { state: 'failed', error: refused, ...had };
    return kept ? { state: 'ready', ...kept } : LOADING;
  }
}
