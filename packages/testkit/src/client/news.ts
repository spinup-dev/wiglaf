import type { ServerEvent } from '../../../protocol/src/index.ts';
import type { Line } from './types.ts';

/** The line to the server: whether it's there, and what comes in over it. */
export class News {
  readonly #listeners = new Set<(event: ServerEvent) => void>();
  readonly #lineChanges = new Set<(line: Line) => void>();
  line: Line;

  constructor(line: Line) {
    this.line = line;
  }

  on(listener: (event: ServerEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  emit(event: ServerEvent): void {
    for (const listener of [...this.#listeners]) listener(event);
  }

  onLine(listener: (line: Line) => void): () => void {
    this.#lineChanges.add(listener);
    return () => {
      this.#lineChanges.delete(listener);
    };
  }

  setLine(line: Line): void {
    this.line = line;
    for (const listener of [...this.#lineChanges]) listener(line);
  }

  /** Resolves when something can go out. */
  async whenThere(): Promise<void> {
    if (this.line !== 'offline') return;
    const { promise, resolve } = Promise.withResolvers<void>();
    const stop = this.onLine((line) => {
      if (line !== 'offline') resolve();
    });
    await promise;
    stop();
  }
}
