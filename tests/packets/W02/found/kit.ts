// What the second look at the client needs beside ../kit.ts: a line that dies without a word, and a tab that's gone from one moment to the next.
import type { Me } from '../../../../packages/protocol/src/index.ts';
import type { ClientNeeds, Line, LineListener, OpenClient } from '../built.ts';
import { openDoor } from '../built.ts';
import { type Stage, settle } from '../kit.ts';
import { KAVERI, MEERA } from '../people.ts';

/** Meera, in one more workspace. */
export const IN_THREE: Me = {
  ...MEERA,
  workspaces: [...MEERA.workspaces, { id: KAVERI, name: 'Kaveri', type: 'team', role: 'member' }],
};
export const openWith = async (needs: ClientNeeds): Promise<OpenClient> => {
  const made = await (await openDoor()).createClient(needs);
  if (!made.ok) throw new Error(made.error.code);
  await settle();
  return made.value;
};
/** The needs of a client whose lines so far can be made deaf: nothing gets through any more, and neither end is told. */
export const deafable = (on: Stage): { needs: ClientNeeds; deafen(): void; lines(): number } => {
  const needs = on.needs();
  const lines: { isDeaf: boolean }[] = [];
  const connect = (path: string, protocols: readonly string[], listener: LineListener): Line => {
    const own = { isDeaf: false };
    lines.push(own);
    const line = needs.connect(path, protocols, {
      opened: () => listener.opened(),
      heard: (text) => own.isDeaf || listener.heard(text),
      closed: (code) => own.isDeaf || listener.closed(code),
    });
    return { send: (text) => own.isDeaf || line.send(text), close: () => line.close() };
  };
  const deafen = (): void => {
    for (const line of lines) line.isDeaf = true;
  };
  return { needs: { ...needs, connect }, deafen, lines: () => lines.length };
};
/** The needs of a tab that can be killed: from then on it does nothing more, neither to the server nor to the device. */
export const mortal = (on: Stage): { needs: ClientNeeds; kill(): void } => {
  let isAlive = true;
  const wire = deafable(on);
  const never = <T>(): Promise<T> => new Promise(() => undefined);
  const { store } = on;
  return {
    needs: {
      ...wire.needs,
      ask: (asked) => (isAlive ? wire.needs.ask(asked) : never()),
      clock: { now: on.clock.now, after: (ms, run) => on.clock.after(ms, () => isAlive && run()) },
      store: {
        read: store.read,
        keys: store.keys,
        write: (changes) => (isAlive ? store.write(changes) : never()),
        clear: () => (isAlive ? store.clear() : never()),
      },
    },
    kill: () => {
      isAlive = false;
      wire.deafen();
    },
  };
};
export const keptOn = async ({ store }: Stage): Promise<string> => {
  const keys = await store.keys();
  return [...keys, ...(await Promise.all(keys.map(store.read)))].join('\n');
};
