import type { ServerEvent } from '../../../protocol/src/index.ts';
import type { Line } from './types.ts';

/** What comes in over the line to the server. */
export class News {
  readonly #listeners = new Set<(event: ServerEvent) => void>();

  on(listener: (event: ServerEvent) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  emit(event: ServerEvent): void {
    for (const listener of [...this.#listeners]) listener(event);
  }

  /** Nobody is signed in any more, so nobody hears. */
  end(): void {
    this.#listeners.clear();
  }
}

/** Whether the line is there, and who waits for it. */
export class Lines {
  #waiting: (() => void)[] = [];
  now: Line;

  constructor(line: Line) {
    this.now = line;
  }

  become(line: Line): void {
    this.now = line;
    for (const look of this.#waiting.splice(0)) look();
  }

  /** true: it can go out now. 'now' gives up once it's sure that there's no line, and nobody waits on after a switch or a sign-out. */
  async isThere(way: 'row' | 'now', isStillMeant: () => boolean): Promise<boolean> {
    while (isStillMeant()) {
      if (this.now === 'online') return true;
      if (this.now === 'offline' && way === 'now') return false;
      await new Promise<void>((look) => this.#waiting.push(look));
    }
    return false;
  }
}
