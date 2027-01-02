import { useCallback, useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from 'react';
import {
  type ActorKey,
  COMMANDS,
  type CommandAnswer,
  type Hooks,
  type InputOf,
  type Me,
  type OutputOf,
  type PressState,
  type ReadId,
  type ReadState,
  type Ref,
  type UseCommand,
  type UseConnection,
  type UseRead,
  type UseWire,
  type WorkspaceId,
  type WriteId,
} from '../../../protocol/src/index.ts';
import type { News } from './news.ts';
import type { Reads } from './reads.ts';
import type { FakeClient, Line } from './types.ts';

/** What the hooks stand on. `press` is run() with a key that undo can name. */
export interface Ground {
  readonly news: News;
  readonly reads: Reads;
  readonly client: Pick<FakeClient, 'send'>;
  press(command: WriteId, input: unknown, on?: ActorKey): { key: string; answer: Promise<CommandAnswer> };
  me(): Me;
  place(): { ws: WorkspaceId; line: Line };
  onPlace(listener: () => void): () => void;
  switchTo(ws: WorkspaceId): void;
  open(ref: Ref): void;
}

const pressedOf = <C extends WriteId>(answer: CommandAnswer<OutputOf<C>>): PressState<OutputOf<C>> => {
  if (answer.kind === 'done') return { state: 'done', output: answer.output };
  if (answer.kind === 'waiting') return { state: 'needs_yes', approvalId: answer.approvalId };
  return { state: 'failed', error: answer.error };
};

const makeUseRead = ({ reads, place, onPlace }: Ground): UseRead => {
  const loading = { state: 'loading' } as const;
  return <C extends ReadId>(command: C, input: InputOf<C>, o?: Parameters<UseRead>[2]) => {
    const { ws } = useSyncExternalStore(onPlace, place, place);
    const key = JSON.stringify([ws, command, input, o?.on]);
    const look = () => (o?.skip ? loading : reads.stateOf(key, { ws, command, input }));
    const state = useSyncExternalStore(reads.subscribe, look, look);
    const again = useCallback(() => reads.again((_, one) => one === key), [key]);
    return useMemo(() => ({ ...(state as ReadState<OutputOf<C>>), again }), [state, again]);
  };
};

const makeUseCommand = (ground: Ground): UseCommand => {
  return <C extends WriteId>(command: C, o?: Parameters<UseCommand>[1]) => {
    const [state, setState] = useState<PressState<OutputOf<C>>>({ state: 'idle' });
    const [key, setKey] = useState('');
    const run = useCallback(
      async (input: InputOf<C>) => {
        const waits = ground.news.line === 'offline' && COMMANDS[command].risk !== 'consequential';
        setState({ state: waits ? 'waiting_offline' : 'sending' });
        const pressed = ground.press(command, input, o?.on);
        setKey(pressed.key);
        const answer = (await pressed.answer) as CommandAnswer<OutputOf<C>>;
        setState(pressedOf<C>(answer));
        return answer;
      },
      [command, o?.on],
    );
    const undo = useCallback(async () => {
      await ground.press('commands.undo', { idempotencyKey: key }).answer;
      setState({ state: 'idle' });
    }, [key]);
    const canUndo = state.state === 'done' && COMMANDS[command].risk === 'change';
    return useMemo(() => ({ ...state, run, ...(canUndo ? { undo } : {}) }), [state, run, undo, canUndo]);
  };
};

const makeUseWire =
  ({ news }: Ground): UseWire =>
  (type, listener) => {
    const hear = useEffectEvent(listener);
    useEffect(
      () =>
        news.on((event) => {
          if (event.type === type) hear(event as Parameters<typeof listener>[0]);
        }),
      [type],
    );
  };

const makeUseConnection =
  ({ place, onPlace, me, switchTo, open, client }: Ground): UseConnection =>
  () => {
    const { ws, line } = useSyncExternalStore(onPlace, place, place);
    return useMemo(() => ({ line, me: me(), workspaceId: ws, switchTo, open, send: client.send }), [line, ws]);
  };

/** The four hooks, on a fake client. They draw again as the real ones do, so they only work inside a component. */
export const makeHooks = (ground: Ground): Hooks => ({
  useRead: makeUseRead(ground),
  useCommand: makeUseCommand(ground),
  useWire: makeUseWire(ground),
  useConnection: makeUseConnection(ground),
});
