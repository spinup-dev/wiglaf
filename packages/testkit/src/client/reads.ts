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
type Kept = Asked & { state: State };
type Ask = (asked: Asked) => { answer: CommandAnswer | 'never'; at: Millis };

const hadOf = (last: State | undefined): { value?: unknown } =>
  last !== undefined && 'value' in last ? { value: last.value } : {};

/** What useRead keeps: one answer for each question, until someone or something makes it ask again. */
export class Reads {
  readonly #kept = new Map<string, Kept>();
  readonly #listeners = new Set<() => void>();
  readonly #ask: Ask;
  #line: Line;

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
    const found = this.#kept.get(key);
    if (found) return found.state;
    const state = this.#next(asked, undefined);
    this.#kept.set(key, { ...asked, state });
    return state;
  }

  again(wanted: (kept: Asked, key: string) => boolean): void {
    for (const [key, kept] of this.#kept) {
      if (wanted(kept, key)) this.#kept.set(key, { ...kept, state: this.#next(kept, kept.state) });
    }
    for (const listener of [...this.#listeners]) listener();
  }

  tell(event: ServerEvent): void {
    this.again(({ command, input }) => touches(event, command, input));
  }

  setLine(line: Line): void {
    this.#line = line;
    this.again(() => true);
  }

  #next(asked: Asked, last: State | undefined): State {
    const had = hadOf(last);
    if (this.#line === 'offline') {
      return { state: 'offline', ...had, ...(last && 'at' in last && last.at !== undefined ? { at: last.at } : {}) };
    }
    const { answer, at } = this.#ask(asked);
    if (answer === 'never') return { state: 'loading', ...had };
    if (answer.kind === 'done') return { state: 'ready', value: answer.output, at };
    if (answer.kind === 'waiting') throw new Error(`${asked.command} only looks, so it never waits for a yes`);
    return answer.error.code === 'NOT_ALLOWED'
      ? { state: 'not_allowed' }
      : { state: 'failed', error: answer.error, ...had };
  }
}
