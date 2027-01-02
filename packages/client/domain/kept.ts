import { z } from 'zod';
import {
  type ActorKey,
  type ClientCommand,
  type Me,
  type Millis,
  schemas,
  type UserId,
  type WorkspaceId,
} from '../../protocol/src/index.ts';
import type { Refusal } from './answer.ts';
import { readJson } from './answer.ts';
import { readMe } from './person.ts';

/** Under which names things lie on the device. Each row but the first says whose it is and of which workspace. */
export const PERSON = 'me';
type Kind = 'read' | 'out';
export type Shelf = { readonly user: UserId; readonly ws: WorkspaceId };
const shelfName = (kind: Kind, { user, ws }: Shelf): string =>
  `${kind}/${encodeURIComponent(user)}/${encodeURIComponent(ws)}/`;
export const readName = (shelf: Shelf, question: string): string => `${shelfName('read', shelf)}${question}`;
export const outName = (shelf: Shelf, { n, key }: { n: number; key: string }): string =>
  `${shelfName('out', shelf)}${String(n).padStart(16, '0')}/${key}`;
export const isOut = (shelf: Shelf, name: string): boolean => name.startsWith(shelfName('out', shelf));
export const isRead = (shelf: Shelf, name: string): boolean => name.startsWith(shelfName('read', shelf));
export const isOn = (shelf: Shelf, name: string): boolean => isOut(shelf, name) || isRead(shelf, name);
const partOf = (name: string, index: number): string => decodeURIComponent(name.split('/')[index] ?? '');
/** Everything but the first row that isn't this person's, or is of a workspace they're no longer in. */
export const isForeign = (name: string, { id, workspaces }: Me): boolean =>
  name !== PERSON && (partOf(name, 1) !== id || !workspaces.some((ws) => ws.id === partOf(name, 2)));
export const isOf = (name: string, user: UserId): boolean => name !== PERSON && partOf(name, 1) === user;

export type KeptPerson = { readonly me: Me; readonly ws: WorkspaceId };
export const readPerson = (text: string | null): KeptPerson | null => {
  const row = z.object({ me: z.unknown(), ws: z.string() }).safeParse(readJson(text ?? ''));
  const me = row.success ? readMe(row.data.me) : null;
  return me && row.success ? { me, ws: row.data.ws as WorkspaceId } : null;
};

/** An answer, and when it was given. */
export type KeptRead = { readonly value?: unknown; readonly at: Millis };
const keptRead = z.object({ value: z.unknown().optional(), at: z.number() });
export const readKept = (text: string | null): KeptRead | null => keptRead.safeParse(readJson(text ?? '')).data ?? null;

export type Keyed = Extract<ClientCommand, { idempotencyKey: string }>;
/** What a person pressed, until the actor has it. `n` is its place in the row. */
export type KeptMessage = {
  readonly n: number;
  readonly message: Keyed;
  readonly on?: ActorKey | undefined;
  readonly pressedAt: Millis;
  /** When it went out for the first time. From then on it may have been done. */
  readonly sentAt?: Millis | undefined;
  /** It was refused, and whoever wrote it was no longer there to be told. */
  readonly refused?: Refusal | undefined;
};
const keptMessage = z.object({
  n: z.number(),
  message: schemas.client.ClientCommand.refine((message) => 'idempotencyKey' in message),
  on: z.array(z.string()).optional(),
  pressedAt: z.number(),
  sentAt: z.number().optional(),
  refused: z.looseObject({ code: z.string() }).optional(),
}) as unknown as z.ZodType<KeptMessage>;
export const readMessage = (text: string | null): KeptMessage | null =>
  keptMessage.safeParse(readJson(text ?? '')).data ?? null;
