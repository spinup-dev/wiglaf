import type { ClientCommand } from '../../protocol/src/index.ts';

type Watch = Extract<ClientCommand, { type: 'watch_run' | 'watch_hand' | 'unwatch_hand' }>;
export const isWatch = (message: { type: ClientCommand['type'] }): message is Watch =>
  message.type === 'watch_run' || message.type === 'watch_hand' || message.type === 'unwatch_hand';

/** Which live windows are on the screen. The actor forgets that with each line, so a new line is told again. */
export class Watching {
  readonly #open = new Map<string, Watch>();
  note(watch: Watch): void {
    const name = watch.type === 'watch_run' ? `run ${watch.runId}` : `hand ${watch.handId}`;
    const isOn = watch.type === 'watch_hand' || (watch.type === 'watch_run' && watch.on);
    if (isOn) this.#open.set(name, watch);
    else this.#open.delete(name);
  }
  all(): readonly Watch[] {
    return [...this.#open.values()];
  }
}
