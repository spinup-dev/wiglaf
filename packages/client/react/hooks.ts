import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  COMMANDS,
  type CommandAnswer,
  type OutputOf,
  type PressState,
  type ReadState,
  type UseCommand,
  type UseConnection,
  type UseRead,
  type UseWire,
  type WorkspaceId,
  type WriteId,
} from '../../protocol/src/index.ts';
import type { Waiting } from '../application/outbox.ts';
import type { Question } from '../application/reads.ts';
import { wayOfCommand } from '../domain/way.ts';
import { useClient } from './provider.tsx';

const NOTHING = (): (() => void) => () => undefined;
const LOADING = { state: 'loading' } as const;

export const useRead: UseRead = (command, input, o) => {
  const { ground } = useClient();
  const isSkipped = o?.skip ?? false;
  // A new object with the same content is the same question.
  const text = JSON.stringify([command, input, o?.on]);
  const question = useMemo((): Question => {
    const [same, given, on] = JSON.parse(text);
    return { command: same, input: given, on: on ?? undefined };
  }, [text]);
  const listen = useCallback((changed: () => void) => ground.listen(question, changed), [ground, question]);
  const look = () => (isSkipped ? LOADING : ground.stateOf(question));
  const state = useSyncExternalStore(isSkipped ? NOTHING : listen, look, look);
  const again = useCallback(() => ground.again(question), [ground, question]);
  return useMemo(() => ({ ...(state as ReadState<OutputOf<typeof command>>), again }), [state, again]);
};

type Settled<O> = Exclude<PressState<O>, { state: 'waiting_offline' }>;
const settledOf = <O>(answer: CommandAnswer<O>): Settled<O> => {
  if (answer.kind === 'done') return { state: 'done', output: answer.output };
  if (answer.kind === 'waiting') return { state: 'needs_yes', approvalId: answer.approvalId };
  return { state: 'failed', error: answer.error };
};
const WAITS = { state: 'waiting_offline' } as const;

export const useCommand: UseCommand = <C extends WriteId>(command: C, o?: Parameters<UseCommand>[1]) => {
  type O = OutputOf<C>;
  const { ground } = useClient();
  const on = useSameKey(o?.on);
  const { line } = useSyncExternalStore(ground.onHere, ground.here, ground.here);
  const [settled, setSettled] = useState<Settled<O>>({ state: 'idle' });
  /** The last press. What an earlier one gives doesn't count any more. */
  const last = useRef('');
  const run = useCallback(
    async (input: unknown) => {
      const { key, answer } = ground.press(command, input, on);
      last.current = key;
      setSettled({ state: 'sending' });
      const given = (await answer) as CommandAnswer<O>;
      if (last.current === key) setSettled(settledOf(given));
      return given;
    },
    [ground, command, on],
  );
  const undo = useCallback(async () => {
    const key = last.current;
    const given = await ground.press('commands.undo', { idempotencyKey: key }, on).answer;
    if (last.current === key)
      setSettled(given.kind === 'failed' ? { state: 'failed', error: given.error } : { state: 'idle' });
  }, [ground, on]);
  const isWaiting = settled.state === 'sending' && line === 'offline' && wayOfCommand(command) === 'row';
  const canUndo = settled.state === 'done' && COMMANDS[command].risk === 'change' && command !== 'commands.undo';
  return useMemo(
    () => ({ ...(isWaiting ? WAITS : settled), run, ...(canUndo && { undo }) }),
    [isWaiting, settled, run, undo, canUndo],
  );
};
/** A key written out in a component is a new array each time it draws. */
const useSameKey = <K extends readonly string[]>(key: K | undefined): K | undefined => {
  const text = JSON.stringify(key);
  return useMemo(() => (text === undefined ? undefined : (JSON.parse(text) as K)), [text]);
};

export const useWire: UseWire = (type, listener) => {
  const client = useClient();
  const hear = useEffectEvent(listener);
  useEffect(
    () =>
      client.on((event) => {
        if (event.type === type) hear(event as Parameters<typeof listener>[0]);
      }),
    [client, type],
  );
};

export const useConnection: UseConnection = () => {
  const client = useClient();
  const { ground, send, open } = client;
  const here = useSyncExternalStore(ground.onHere, ground.here, ground.here);
  const switchTo = useCallback((ws: WorkspaceId) => ground.goTo(ws), [ground]);
  return useMemo(() => ({ ...here, send, open, switchTo }), [here, send, open, switchTo]);
};

/** What was pressed and isn't there yet, also before the tab was closed, and what was refused since. */
export const useWaiting = (): { waiting: readonly Waiting[]; forget(key: string): void } => {
  const client = useClient();
  const { ground } = client;
  const waiting = useSyncExternalStore(ground.onHere, ground.waiting, ground.waiting);
  return useMemo(() => ({ waiting, forget: (key) => client.forget(key) }), [waiting, client]);
};
