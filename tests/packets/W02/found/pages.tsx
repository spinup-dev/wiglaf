// A few small pages as a block would write them, for what harness.tsx doesn't have: a part that saves when it goes, one that says what was
// refused, many parts with one question, and parts that come and go. visit.ts puts them into the page of ../page.ts, with the same server.
import * as client from 'virtual:client';
import { browserNeeds } from 'virtual:client/web';
import { type ReactNode, StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { WorkspaceId } from '../../../../packages/protocol/src/index.ts';
import type { OpenClient, Refused } from '../built.ts';

const { ClientProvider, createClient, useCommand, useConnection, useRead, useWire } = client;
/** The builder's fifth one, which ../built.ts doesn't name. */
const { useWaiting } = client as unknown as { useWaiting(): { waiting: readonly { refused?: Refused }[] } };
const counts = { drawn: 0, shown: 0, thrown: 0 };
const FIND = { words: 'kiran' };
const DOC = 'item://docs/doc/venues';

const Names = ({ name = 'names' }: { name?: string }) => {
  const found = useRead('contacts.find', FIND);
  counts.drawn += 1;
  const people = 'value' in found ? (found.value ?? []) : [];
  return <p data-testid={name}>{`${found.state} ${people.map((person) => person.name).join()}`}</p>;
};
/** What was typed last is saved when the page goes, as an editor does it that saves after a pause. */
const Editor = () => {
  const { run } = useCommand('docs.change');
  const { workspaceId } = useConnection();
  const [text] = useState(`plans of ${workspaceId}`);
  const last = useRef(run);
  last.current = run;
  useEffect(() => {
    const save = () => void last.current({ ref: DOC, ops: [{ op: 'insert', after: null, blocks: [text] }] });
    return save;
  }, [text]);
  return <p>{text}</p>;
};
/** It says what was refused, in each way the package has for it. */
const Composer = () => {
  const { send } = useConnection();
  const { waiting } = useWaiting();
  const [why, setWhy] = useState('');
  useWire('error', (event) => setWhy(event.code));
  const press = () => void send({ type: 'send_turn', text: 'one' }).catch((error: Refused) => setWhy(error.code));
  return (
    <section>
      <button type="button" data-testid="say" onClick={press}>
        Send
      </button>
      <p data-testid="refused">{[why, ...waiting.map(({ refused }) => refused?.code ?? 'waits')].join(' ').trim()}</p>
    </section>
  );
};
const Press = () => {
  const { run } = useCommand('tasks.set_done');
  useEffect(() => void Object.assign(window, { pressLate: run }), [run]);
  return null;
};
const Breaks = () => {
  useWire('token_delta', () => {
    counts.thrown += 1;
    throw new Error('a broken part');
  });
  return null;
};
const Hears = () => {
  useWire('token_delta', () => {
    counts.shown += 1;
  });
  return null;
};
const PAGES: Record<string, ReactNode> = {
  names: <Names />,
  many: Array.from({ length: 200 }, (_, n) => <Names key={`n${n + 1}`} name={`names ${n}`} />),
  editor: <Editor />,
  composer: <Composer />,
  press: <Press />,
  breaks: [<Breaks key="a" />, <Hears key="b" />],
  nothing: null,
};

let root: Root | undefined;
let opened: OpenClient | undefined;
const show = (page: string): void => {
  if (!opened) throw new Error('open() comes first');
  root?.render(
    <StrictMode>
      <ClientProvider client={opened}>{PAGES[page]}</ClientProvider>
    </StrictMode>,
  );
};
const open = async (page: string): Promise<string> => {
  const made = await createClient(browserNeeds({ address: location.origin, open: () => undefined }));
  if (!made.ok) return made.error.code;
  opened = made.value;
  const place = document.createElement('div');
  document.body.append(place);
  root = createRoot(place);
  show(page);
  return 'open';
};
const visit = {
  open,
  show,
  counts,
  close: async () => {
    root?.unmount();
    await opened?.close();
  },
  signOut: async () => opened?.signOut(),
  switchTo: async (ws: WorkspaceId) => opened?.switchTo(ws),
  here: () => opened?.connection(),
};
declare global {
  interface Window {
    visit: typeof visit;
    pressLate(input: { taskId: string; done: boolean }): Promise<unknown>;
    pressOld: Window['pressLate'];
  }
}
window.visit = visit;
