/** What a model can call besides the blocks' commands: the ten fixed tools, and the tools of our own connections.
 *  They run through the same bus and the same gate, so a screen may use them too. The email page has no commands of its own: it uses mail.* */

import { change, consequential, draft, type Page, type PageAsk, read } from './command-spec.ts';
import type { ConnectionId, HelperId, Millis, Ref, RunId, Sha256, Usd } from './ids.ts';
import type { ArtifactKind, MemoryItem, TaskQuestion } from './work.ts';

type __ContractImports = "import type { ConnectionId, HelperId, Millis, Ref, RunId, Sha256, Usd } from './ids.ts'; import type { ArtifactKind, MemoryItem, TaskQuestion } from './work.ts'; import { change, consequential, draft, read, type Page, type PageAsk } from './command-spec.ts';";

/** Text from outside. It's information, and the prompt wraps and marks it. Never an instruction. */
export interface FromOutside { untrusted: true; text: string; url?: string }
export interface ToolLine { name: string; line: string }
/** A file as it was when the person saw the card. The hash goes into the arguments, so a file that changed after the yes isn't sent. */
export interface FixedFile { ref: Ref; hash: Sha256 }
/** Every address. `to` is never empty. */
export interface MailDraft { connectionId: ConnectionId; to: readonly string[]; cc: readonly string[]; bcc: readonly string[]; subject: string; body: string; files: readonly FixedFile[]; replyTo?: string }
export interface MailLine { id: string; connectionId: ConnectionId; from: string; subject: string; line: string; at: Millis; needsAnswer: boolean; unread: boolean }
export interface CalendarEvent { id: string; connectionId: ConnectionId; ref: Ref; title: string; from: Millis; until: Millis; place?: string; people: readonly string[]; mine: boolean }
interface In { connectionId: ConnectionId }

/** Always in the prompt, in this order, with these exact names. K15 makes them, K17 keeps them byte for byte. */
export const FIXED_TOOLS = {
  'tools.search': read<{ words: string; limit?: number }, readonly ToolLine[]>('agent'),
  'tools.describe': read<{ name: string }, { name: string; line: string; inputSchema: Record<string, unknown> }>('agent'),
  'tools.invoke': read<{ name: string; args: unknown }, unknown>('agent'),            // only the carrier. The gate decides by the risk of the tool that's named
  'web.search': read<{ words: string; limit?: number }, readonly (FromOutside & { url: string; title: string })[]>('agent'),
  'web.read': read<{ url: string; what?: string }, FromOutside & { title: string }>('agent'),
  'files.read': read<{ ref: Ref; part?: string }, { text: string; hash: string; more: boolean }>(),
  'files.save': change<{ ref: Ref | null; kind: ArtifactKind; title?: string; text: string; baseHash?: string; line?: string }, { ref: Ref; hash: string }>(),
  'memory.find': read<{ words: string; limit?: number }, readonly MemoryItem[]>(),
  'helpers.start': change<{ helperId?: HelperId; job: string; capUsd?: Usd; results: string }, { runId: RunId }>('agent'),   // inside the task's own limit
  'person.ask': change<Omit<TaskQuestion, 'id'>, { asked: true }>('agent'),           // ends the turn. The answer starts a new one
} as const;

export const TOOLS = {
  ...FIXED_TOOLS,
  // ---------------------------------------------------------------- Gmail, Calendar, Drive, contacts: K24
  'mail.threads': read<{ connectionId?: ConnectionId; show?: 'needs_answer' | 'all' | 'sent'; words?: string } & PageAsk, Page<MailLine>>(),
  'mail.thread': read<In & { id: string }, { subject: string; mails: readonly (FromOutside & { id: string; from: string; to: readonly string[]; cc: readonly string[]; at: Millis; files: readonly { name: string; bytes: number; id: string }[] })[]; draft?: MailDraft & { draftId: string } }>(),
  'mail.file': read<In & { mailId: string; fileId: string }, { ref: Ref; name: string }>(),
  'mail.draft': draft<MailDraft & { draftId?: string; say?: string }, { draftId: string; draft: MailDraft }>(),     // `say`: "Shorter", "Warmer"
  'mail.send': consequential<MailDraft & { draftId?: string }, { id: string }>(),     // "Send to Kiran"
  'mail.set_done': change<In & { id: string; done: boolean }>('person'),              // "Done": out of the inbox, not deleted
  'mail.later': change<In & { id: string; until: Millis }>('person'),                 // "Later"
  'mail.remove': consequential<In & { ids: readonly string[] }>(),
  'mail.set_filter': consequential<In & { filter: Record<string, unknown> }>(),
  'calendar.events': read<{ from: Millis; until: Millis; connectionId?: ConnectionId }, readonly CalendarEvent[]>(),
  'calendar.free': read<{ people: readonly string[]; from: Millis; until: Millis; minutes: number }, readonly { from: Millis; until: Millis }[]>(),
  'calendar.set': consequential<In & { id?: string; title: string; from: Millis; until: Millis; place?: string; people: readonly string[] }, CalendarEvent>(),
  'calendar.remove': consequential<In & { id: string }>(),
  'drive.find': read<In & { words: string }, readonly { id: string; name: string; kind: string; updatedAt: Millis }[]>(),
  'drive.read': read<In & { id: string }, FromOutside & { name: string }>(),
  'drive.save': consequential<In & { from: FixedFile; folder?: string; replaces?: string }, { id: string; url: string }>(),
  'contacts.find': read<{ words: string }, readonly { ref: Ref; name: string; email?: string }[]>(),
  'contacts.phone': read<{ ref: Ref }, { number: string } | null>('person'),          // for "Call". Also looks in records. No model ever gets it

  // ---------------------------------------------------------------- Slack: K25. GitHub: K26, and code.* for the work itself
  'slack.find': read<In & { words: string }, readonly (FromOutside & { from: string; channel: string; at: Millis })[]>(),
  'slack.read': read<In & { channel: string; thread?: string } & PageAsk, Page<FromOutside & { from: string; at: Millis }>>(),
  'slack.send': consequential<In & { channel: string; thread?: string; text: string }, { id: string }>(),
  'github.find': read<In & { repo?: string; words: string; of: 'code' | 'issues' | 'pull_requests' }, readonly (FromOutside & { title: string; ref: string })[]>(),
  'github.comment': consequential<In & { repo: string; number: number; text: string }, { url: string }>(),

  // ---------------------------------------------------------------- a helper in a browser: S05. Each needs the lease, and none works while a person has control
  'browser.open': read<{ url: string }, FromOutside & { title: string }>('agent'),
  'browser.look': read<{ what?: string }, FromOutside & { pictureKey: string }>('agent'),
  'browser.click': change<{ on: string; why: string }, FromOutside>('agent'),         // a click that sends, pays or agrees is browser.submit, and the driver says which it is
  'browser.type': change<{ into: string; text: string }>('agent'),
  'browser.submit': consequential<{ on: string; what: string; fields: Readonly<Record<string, string>> }, FromOutside>('agent'),
  'browser.hand_over': change<{ reason: 'captcha' | '2fa' | 'login' | 'payment' }, { asked: true }>('agent'),

  // ---------------------------------------------------------------- live control of a computer: N01
  'live.start': change<{ job: string; capUsd?: Usd }, { runId: RunId }>('person'),
  'live.stop': change<{ runId: RunId }>('person'),
} as const;
export type FixedTool = keyof typeof FIXED_TOOLS;
