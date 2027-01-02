// Who and what these tests know. Every word of the first workspace that may not be left behind holds MARK.
import type { Me } from '../../../contracts/protocol/client.ts';
import type { Id, Millis, Ref, WorkspaceId } from '../../../contracts/protocol/ids.ts';

/** In the name of every private thing, and nowhere else. */
export const MARK = 'Saffron';
export const OTHER_MARK = 'Indigo';
/** Tuesday, January 5, 2027, 9:12 AM in Kolkata. */
export const NINE_TWELVE: Millis = Date.UTC(2027, 0, 5, 3, 42);
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;

export const id = <K extends string>(text: string): Id<K> => text as Id<K>;
export const LANTERN = id<'workspace'>('ws-lantern');
export const HOME = id<'workspace'>('ws-home');
export const KAVERI = id<'workspace'>('ws-kaveri');
/** The person's own agent in a workspace, as the gateway calls it. */
export const agentOf = (ws: WorkspaceId): string => `agent/${ws}/agent-of-${ws}`;

const agreed = { mustAgree: [], language: 'en' } as const;
export const MEERA: Me = {
  ...agreed,
  id: id<'user'>('user-meera'),
  name: `Meera ${MARK}`,
  email: `meera@${MARK}.example`,
  workspaces: [
    { id: LANTERN, name: `Lantern ${MARK}`, type: 'team', role: 'owner' },
    { id: HOME, name: `Home ${OTHER_MARK}`, type: 'personal', role: 'owner' },
  ],
};
export const KABIR: Me = {
  ...agreed,
  id: id<'user'>('user-kabir'),
  name: 'Kabir',
  email: 'kabir@kaveri.example',
  workspaces: [{ id: KAVERI, name: 'Kaveri', type: 'team', role: 'owner' }],
};

export const KIRAN: Ref = 'item://contacts/person/kiran';
/** What contacts.find gives in a workspace: a list that's easy to read, and private. */
export const contactsOf = (ws: WorkspaceId, name = 'Kiran'): { ref: Ref; name: string }[] => [
  { ref: KIRAN, name: `${name} ${ws === LANTERN ? MARK : OTHER_MARK}` },
];

const TURN = id<'turn'>('turn-1');
const ANSWER = id<'message'>('message-1');
/** A piece of the answer that's being written, and what it says so far after a break. */
export const delta = (text: string) =>
  ({ type: 'token_delta', turnId: TURN, messageId: ANSWER, delta: text }) as const;
export const snapshot = (text: string, state: 'streaming' | 'complete' = 'streaming') =>
  ({ type: 'message_snapshot', messageId: ANSWER, body: [{ kind: 'text', text }], state }) as const;
