/** Screens that form around a person and a moment. A model picks parts and fills them: it never draws, and never acts. */

import type { Result } from './errors.ts';
import type { ApprovalId, HabitId, LiveScreenId, Millis, Ref, TaskId, UserId, WorkspaceId } from './ids.ts';
import type { PrivacyTier } from './policy.ts';
import type { Trade } from './work.ts';

type __ContractImports = "import type { ApprovalId, HabitId, LiveScreenId, Millis, Ref, TaskId, UserId, WorkspaceId } from './ids.ts'; import type { Result } from './errors.ts'; import type { PrivacyTier } from './policy.ts'; import type { Trade } from './work.ts';";

/** What's true right now, worked out by code from things this person may see. No mail text goes in, only what it's about. */
export interface Moment {
  userId: UserId; workspaceId: WorkspaceId;
  at: Millis; timeZone: string; partOfDay: 'early' | 'morning' | 'afternoon' | 'evening' | 'night';
  on: 'web' | 'phone' | 'desktop'; width: number; hands: 'free' | 'busy';          // busy: driving mode or a headset
  why: MomentReason;
  waiting: ApprovalId[];                                                             // these always show
  working: TaskId[];
  habits: Habit[];                                                                   // only what the person said yes to
}
export type MomentReason =
  | { kind: 'opened' }
  | { kind: 'asked'; text: string }
  | { kind: 'changed'; screen: LiveScreenId; text: string }
  | { kind: 'event_soon'; event: Ref; minutes: number }
  | { kind: 'arriving'; event: Ref; minutes: number }
  | { kind: 'something_broke'; ref: Ref }
  | { kind: 'ready'; task: TaskId }
  | { kind: 'day_over' };
/** "Always get me ready for calls". Only from the person's own press or words, and shown in Settings. */
export interface Habit { id: HabitId; why: MomentReason['kind']; rule: 'always' | 'never' | 'only_when_asked'; about?: Ref; text: string; saidAt: Millis }

/** Where a value on a live screen comes from. The renderer runs it, as this person, each time. */
export interface ScreenQuery { command: `${string}.${string}`; args: Record<string, unknown> }   // a command with risk 'read'
export type FromData = { query: string; path: string };                                            // '/rows/0/amount'

/** The only things a button may do. 'command' goes through the policy gate like any other caller.
 *  'call' opens the phone's own dialler. The number comes from contacts.phone, read as this person and never shown to a model. No number, no button. */
export type ScreenAction =
  | { kind: 'say'; text: string }
  | { kind: 'open'; ref: Ref }
  | { kind: 'call'; ref: Ref }
  | { kind: 'command'; command: `${string}.${string}`; args: Record<string, unknown> };
export interface ScreenButton { label: string; action: ScreenAction }
/** The same button on each row of a list. The renderer fills in the row's own value: { fromRow: '/vendor/ref' }. */
export type FromRow = { fromRow: string };
export type RowAction =
  | { kind: 'say'; text: readonly (string | FromRow)[] }                            // ["Nudge ", { fromRow: '/name' }]
  | { kind: 'open' | 'call'; ref: FromRow }
  | { kind: 'command'; command: `${string}.${string}`; args: Record<string, unknown> };        // any value in it may be a FromRow
export interface RowButton { label: string; action: RowAction }

/** What a card says, apart from how it's drawn. The web, the phone, Telegram and Slack each draw it their own way. Every block makes one for each of its items. */
export interface CardModel {
  ref: Ref; title: string; lines: readonly string[]; picture?: string;                // a file key
  state?: { words: string; tone: 'quiet' | 'working' | 'needs_you' | 'good' | 'bad' };
  buttons: readonly ScreenButton[];
}

/** The parts, each in packages/parts for the web and the phone. A new part is a new file there, and a new line here. */
export type ScreenPart =
  | { part: 'choices'; title: string; items: { id: string; ask: string; hint?: string | FromData; options: { label: string; detail?: string | FromData; picture?: Ref; picked?: boolean }[] }[] }
  | { part: 'who'; ref: Ref; lastWord?: FromData; facts?: Ref[]; button?: ScreenButton }
  | { part: 'table'; title?: string; rows: FromData; columns: { label: string; path: string; as?: 'text' | 'money' | 'when' | 'who' | 'state' }[]; rowButton?: RowButton }
  | { part: 'chart'; title: string; rows: FromData; x: string; y: string; as: 'bars' | 'line' | 'share'; note?: string }
  | { part: 'number'; label: string; value: FromData; compare?: FromData }
  | { part: 'check_list'; title: string; items: { id: string; text: string; detail?: string; from: Ref }[] }
  | { part: 'list'; title: string; items: { ref: Ref; line?: string; button?: ScreenButton }[] }   // different things under one title: "Also yours"
  | { part: 'done_list'; refs: Ref[] }
  | { part: 'before_after'; before: Ref; after: Ref; change?: Ref }
  | { part: 'way'; to: Ref; buttons: ScreenButton[] }                               // the phone draws the map and works out the minutes itself. Neither leaves it
  | { part: 'next'; label: string; ref: Ref; text?: string }
  | { part: 'file'; ref: Ref }
  | { part: 'item'; ref: Ref; button?: ScreenButton }
  | { part: 'note'; trade: Trade; text: string; from?: Ref; button?: ScreenButton }
  | { part: 'yes'; approvalId: ApprovalId }                                          // drawn by the approvals block, never by a model
  | { part: 'working' };
export type PartName = ScreenPart['part'];

export interface LiveScreen {
  id: LiveScreenId; catalog: string;                                                 // 'parts@1'
  why: MomentReason['kind']; title: string; line?: string;
  queries: Record<string, ScreenQuery>;
  parts: { id: string; size: 'main' | 'side'; body: ScreenPart }[];                  // 7 at most
  chips: string[];                                                                   // 3 at most, each is said for the person
  madeFrom: { text: string; ref: Ref }[];                                            // "Why this?" is made by code from the queries that ran
  picks: Record<string, Record<string, number | true>>;                              // what the person picked and ticked: { partId: { itemId: option or true } }. It wins over `picked`, which is only a start
  privacy: PrivacyTier; madeBy: 'rules' | 'model'; madeAt: Millis;
  kept: boolean; route?: string;                                                     // '/l/unanswered-vendors', once it's kept as a page
  previousId?: LiveScreenId; lastChange?: { text: string };                          // the frame draws "Last change" with its Undo. No part can
}

/** Strategy pattern. Rules come first and cost nothing. With no rule that fits, plain Today opens. A model is asked only when the person said something. */
export interface ScreenMaker {
  /** Gives null when nothing fits and nobody asked: the app then shows plain Today. */
  make(moment: Moment, onPart: (part: LiveScreen['parts'][number]) => void): Promise<Result<LiveScreen | null>>;
  /** Changes only the parts the sentence is about. The others keep their ids, and don't move. */
  change(screen: LiveScreen, sentence: string): Promise<Result<LiveScreen>>;
}
/** What the model writes, turned into a LiveScreen and back. Ours is OpenUI Lang. A second adapter reads A2UI from other people's agents. */
export interface ScreenLanguage {
  readonly id: 'openui' | 'a2ui';
  prompt(parts: readonly PartName[]): string;
  parse(text: string): { screen: Partial<LiveScreen>; faults: { part?: string; code: 'unknown_part' | 'missing' | 'wrong_type' | 'not_in_data' | 'not_allowed' }[] };
}
