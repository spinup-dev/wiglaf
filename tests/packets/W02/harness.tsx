// A page as plain as can be that uses the four hooks the way a block does. It shows what they say, and nothing of its own.

import { ClientProvider, createClient, useCommand, useConnection, useRead, useWire } from 'virtual:client';
import { browserNeeds } from 'virtual:client/web';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Id, InputOf, PressState, WorkspaceId, WriteId } from '../../../packages/protocol/src/index.ts';
import type { OpenClient, Refused } from './built.ts';

const id = <K extends string>(text: string): Id<K> => text as Id<K>;
const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
/** Every state a part was ever in, so that a moment too short to see is caught too. */
const seen: Record<string, string[]> = {};
const useSeen = (name: string, state: string): void => {
  useEffect(() => {
    const before = seen[name] ?? [];
    if (before.at(-1) !== state) seen[name] = [...before, state];
  }, [name, state]);
};

const Line = () => <p data-testid="line">{useConnection().line}</p>;
const Contacts = () => {
  const found = useRead('contacts.find', { words: 'kiran' });
  useSeen('contacts', found.state);
  const people = 'value' in found ? (found.value ?? []) : [];
  return (
    <section data-testid="contacts" data-state={found.state}>
      {found.state === 'offline' && found.at !== undefined && (
        <p data-testid="from">{`This is from ${clock.format(found.at)}`}</p>
      )}
      <ul>
        {people.map((person) => (
          <li key={person.ref}>{person.name}</li>
        ))}
      </ul>
    </section>
  );
};
const Answer = () => {
  const [text, setText] = useState('');
  useWire('token_delta', (event) => setText((before) => before + event.delta));
  useWire('message_snapshot', (event) =>
    setText(event.body.map((part) => (part.kind === 'text' ? part.text : '')).join('')),
  );
  return <p data-testid="answer">{text}</p>;
};
const Composer = () => {
  const { send } = useConnection();
  const [sent, setSent] = useState<Record<string, string>>({});
  const press = (text: string): void => {
    const become = (state: string) => setSent((before) => ({ ...before, [text]: state }));
    become('waits');
    send({ type: 'send_turn', text }).then(
      () => become('sent'),
      () => become('refused'),
    );
  };
  return (
    <section>
      {['one', 'two', 'three'].map((text) => (
        <button type="button" key={text} data-testid={`say-${text}`} onClick={() => press(text)}>
          {sent[text] ?? 'new'}
        </button>
      ))}
    </section>
  );
};
const wordOf = (press: PressState<unknown>): string => {
  if (press.state === 'needs_yes') return `needs_yes ${press.approvalId}`;
  return press.state === 'failed' ? `failed ${press.error.code}` : press.state;
};
const Act = <C extends WriteId>({ command, input }: { command: C; input: InputOf<C> }) => {
  const press = useCommand(command);
  const { line } = useConnection();
  useSeen(command, press.state);
  const isLeaving = command !== 'tasks.set_done';
  return (
    <section>
      <button type="button" data-testid={command} onClick={() => void press.run(input)}>
        {isLeaving && line === 'offline' ? 'Needs a connection' : 'Go'}
      </button>
      <p data-testid={`state ${command}`}>{wordOf(press)}</p>
    </section>
  );
};
const Yes = () => {
  const { send, line } = useConnection();
  const [state, setState] = useState('asks');
  useSeen('yes', state);
  const press = (): void => {
    setState('sending');
    const card = { approvalId: id<'approval'>('card-1'), decision: 'approve', argsHash: 'a'.repeat(64) } as const;
    send({ type: 'decide_approval', ...card }).then(
      () => setState('done'),
      (error: Refused) => setState(`refused ${error.replacedBy ?? ''}`),
    );
  };
  return (
    <section>
      <button type="button" data-testid="yes" onClick={press}>
        {line === 'offline' ? 'Needs a connection' : 'Yes'}
      </button>
      <p data-testid="state yes">{state}</p>
    </section>
  );
};
const VENUES = 'item://docs/doc/venues';
const Page = () => (
  <main>
    <Line />
    <Contacts />
    <Answer />
    <Composer />
    <Yes />
    <Act command="files.share" input={{ ref: VENUES, with: 'anyone_with_the_link', may: 'see' }} />
    <Act command="library.remove" input={{ ref: VENUES }} />
    <Act command="people.invite" input={{ email: 'dev@example.test', role: 'member' }} />
    <Act command="tasks.set_done" input={{ taskId: id<'task'>('task-1'), done: true }} />
  </main>
);

const root = createRoot(document.getElementById('root') as HTMLElement);
let client: OpenClient | undefined;
const open = async (): Promise<string> => {
  const made = await createClient(browserNeeds({ address: location.origin, open: () => undefined }));
  if (!made.ok) return made.error.code;
  client = made.value;
  root.render(
    <ClientProvider client={client}>
      <Page />
    </ClientProvider>,
  );
  return 'open';
};
const close = async (): Promise<void> => {
  root.render(null);
  await client?.close();
};
const harness = {
  open,
  close,
  seen,
  signOut: async () => client?.signOut(),
  switchTo: async (ws: WorkspaceId) => client?.switchTo(ws),
};
declare global {
  interface Window {
    harness: typeof harness;
  }
}
window.harness = harness;
