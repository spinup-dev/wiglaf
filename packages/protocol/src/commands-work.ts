/** Commands of today, chat, approvals, tasks, helpers, schedule, search, live screens, channels and computers.
 *  The words in quotes are what the buttons say on the screens. */

import { change, consequential, draft, type Nothing, type Page, type PageAsk, read } from './command-spec.ts';
import type { Computer, ComputerFile, ComputerStep, TerminalTab } from './computer.ts';
import type { AgentId, ApprovalId, ChannelId, CopyId, HabitId, HandId, HelperId, Line, LiveScreenId, MessageId, Millis, Ref, RunId, TaskId, TurnId, Usd, UserId, WatchId } from './ids.ts';
import type { Approval, ApprovalStatus, Risk, StandingRule } from './policy.ts';
import type { CardModel, Habit, LiveScreen } from './screen.ts';
import type { Chat, ChatMessage, Helper, HelperRun, MemoryItem, Task, TaskCounts, Watch } from './work.ts';

type __ContractImports = "import type { Line, AgentId, ApprovalId, ChannelId, CopyId, HabitId, HandId, HelperId, LiveScreenId, MessageId, Millis, Ref, RunId, TaskId, TurnId, Usd, UserId, WatchId } from './ids.ts'; import type { ApprovalStatus, Approval, Risk, StandingRule } from './policy.ts'; import type { Chat, ChatMessage, Helper, HelperRun, MemoryItem, Task, TaskCounts, Watch } from './work.ts'; import type { CardModel, Habit, LiveScreen } from './screen.ts'; import type { Computer, ComputerFile, ComputerStep, TerminalTab } from './computer.ts'; import { change, consequential, draft, read, type Nothing, type Page, type PageAsk } from './command-spec.ts';";

/** The morning line, and under it at most 5 things, each with its source and one press. */
export interface Brief { day: string; title: string; line: string; items: readonly { id: string; text: string; detail?: string; from: Ref; card?: CardModel; done: boolean }[]; late?: Millis; madeAt: Millis }
export interface Today { brief: Brief | null; waiting: readonly Approval[]; unclear: readonly Task[]; toDecide: readonly Task[]; runs: readonly HelperRun[]; moreRuns: number; counts: TaskCounts; spentToday: Usd; dayCap: Usd }
/** One block of the week, from the calendar or from something that runs by itself. */
export interface DayItem { ref: Ref; title: string; from: Millis; until: Millis; kind: 'event' | 'run'; helperId?: HelperId; line?: Line; state?: 'done' | 'now' | 'next' | 'asks_first' }
/** What a sentence turned into, before anything starts. The person sees it and may change it. */
export interface HelperPlan { helper: Omit<Helper, 'id' | 'owner' | 'paused'>; why: Readonly<Record<string, string>>; when?: Omit<Watch, 'id' | 'enabled'> }
export interface Found { best?: FoundItem; items: readonly FoundItem[]; commands: readonly { command: string; label: string }[] }
export interface FoundItem { ref: Ref; title: string; line: string; kind: 'message' | 'file' | 'row' | 'record' | 'task' | 'page' }
/** The table behind "Asks before sending": what goes ahead alone, and what always asks. */
export interface WhatItDoes { what: string; risk: Risk; alone: boolean }

export interface Channel {
  id: AgentId; name: string; purpose: string; who: 'only_me' | 'people'; instructions: string;
  guests: boolean;                                                                   // "Guests from outside". Off: none can be invited, and one who is in sees nothing
  speaks: 'mentioned' | 'when_useful'; people: readonly { id: UserId; name: string }[]; helpers: readonly Helper[];
  files: readonly Ref[]; unread: number; updatedAt: Millis;
}

export const WORK = {
  // "Undo", of any command with risk 'change' that ran in the last 7 days. It runs that command's undo() with its input and output, kept in done_commands.undo_json: F09
  'commands.undo': change<{ idempotencyKey: string }>('person'),

  // ---------------------------------------------------------------- today: B02, and brief.*: B38
  'today.get': read<Nothing, Today>('person'),
  'brief.get': read<{ day?: string }, Brief | null>(),
  'brief.now': change<Nothing, Brief>('person'),                                     // "Show me now", in quiet hours
  'brief.set_done': change<{ day: string; itemId: string; done: boolean }>('person'),

  // ---------------------------------------------------------------- chat: B01. Sending, adding and stopping are on the wire (wire.ts)
  'chat.chats': read<Nothing, readonly Chat[]>('person'),
  'chat.messages': read<{ channelId: ChannelId } & PageAsk, Page<ChatMessage>>(),
  'chat.around': read<{ channelId: ChannelId }, { files: readonly Ref[]; people: readonly Ref[]; tasks: readonly Task[] }>('person'),   // "In this chat"
  'chat.start_temporary': change<Nothing, Chat>('person'),                           // "Don't remember this"
  'chat.end_temporary': change<{ channelId: ChannelId }>('person'),
  'chat.try_again': change<{ turnId: TurnId }, { turnId: TurnId }>('person'),        // after a model failed. Nothing that left is sent again
  'chat.rate_answer': change<{ messageId: MessageId; good: boolean | null }>('person'),   // "Good answer", "Not good". It stays here unless "Help make Wiglaf better" is on
  'chat.report_answer': change<{ messageId: MessageId; why: string; withText: boolean }>('person'),   // "Report this answer". The text goes along only if they tick it

  // ---------------------------------------------------------------- approvals: B03. Yes, no and edit are on the wire
  'approvals.waiting': read<Nothing, readonly Approval[]>(),
  'approvals.get': read<{ approvalId: ApprovalId }, Approval>(),
  'approvals.past': read<{ status?: ApprovalStatus } & PageAsk, Page<Approval>>('person'),
  'approvals.what_it_does': read<Nothing, { alone: readonly WhatItDoes[]; asks: readonly WhatItDoes[] }>('person'),   // "Asks before sending"
  'approvals.standing_rules': read<Nothing, readonly StandingRule[]>('person'),
  'approvals.forget_rule': change<{ id: string }>('person'),

  // ---------------------------------------------------------------- tasks: B04. Pause, stop and "Tell Ledger something" are on the wire
  'tasks.list': read<{ show?: 'now' | 'up_next' | 'done' } & PageAsk, Page<Task> & { counts: TaskCounts }>(),
  'tasks.get': read<{ taskId: TaskId }, Task & { runs: readonly HelperRun[] }>(),
  'tasks.talk': read<{ taskId: TaskId } & PageAsk, Page<ChatMessage>>(),             // the task's own conversation, which chat.messages leaves out. Writing in it is `steer` on the socket
  'tasks.create': change<{ title: string; from?: Ref; helperId?: HelperId; start: boolean; dueAt?: Millis }, Task>(),     // "New task", "Make a task", "Give it a task"
  'tasks.start': change<{ taskId: TaskId }, Task>(),
  'tasks.set_done': change<{ taskId: TaskId; done: boolean }>(),                     // "Done"
  'tasks.set_cap': change<{ taskId: TaskId; usd: Usd }>('person'),                   // "Change limit"
  'tasks.dismiss': change<{ taskId: TaskId }>('person'),                             // a suggestion they don't want

  // ---------------------------------------------------------------- helpers: B08
  'helpers.list': read<Nothing, readonly (Helper & { run?: HelperRun })[]>(),
  'helpers.get': read<{ helperId: HelperId }, Helper & { runs: readonly HelperRun[]; memory: readonly MemoryItem[] }>(),
  'helpers.runs': read<{ live?: boolean; taskId?: TaskId }, readonly HelperRun[]>(),
  'helpers.run': read<{ runId: RunId }, HelperRun & { task: Task }>(),
  'helpers.plan': draft<{ sentence: string }, HelperPlan>(),                         // "Make a helper": shown before it starts
  'helpers.create': change<{ plan: HelperPlan }, Helper>('person'),
  'helpers.update': change<{ helperId: HelperId; to: Partial<Pick<Helper, 'name' | 'job' | 'short' | 'instructions' | 'tools' | 'connections' | 'capUsd' | 'paused'>> }, Helper>('person'),
  'helpers.copy': change<{ helperId: HelperId }, Helper>('person'),                  // "Make a copy"
  'helpers.archive': change<{ helperId: HelperId }>('person'),                       // "Remove". Its open tasks go to the main agent

  // ---------------------------------------------------------------- schedule: B05. "Pause everything" is on the wire
  'schedule.day': read<{ from: string; days: number }, readonly DayItem[]>(),        // the person's week beside what runs by itself
  'schedule.list': read<Nothing, { runs: readonly Watch[]; paused: boolean; quiet: { from: string; until: string } | null }>(),
  'schedule.plan': draft<{ sentence: string }, Omit<Watch, 'id' | 'enabled'>>(),     // "Every Friday at 2..."
  'schedule.create': change<{ plan: Omit<Watch, 'id' | 'enabled'> }, Watch>('person'),   // "Add something"
  'schedule.update': change<{ watchId: WatchId; to: Partial<Omit<Watch, 'id' | 'personId'>> }, Watch>('person'),
  'schedule.remove': change<{ watchId: WatchId }>('person'),
  'schedule.run_now': change<{ watchId: WatchId }, { taskId: TaskId }>('person'),

  // ---------------------------------------------------------------- search: B11
  'search.find': read<{ words: string; limit?: number }, Found>(),

  // ---------------------------------------------------------------- live screens: B32. Opening, changing, keeping and ticking are on the wire
  'screens.get': read<{ screenId: LiveScreenId } | { route: string }, LiveScreen>('person'),
  'screens.kept': read<Nothing, readonly { id: LiveScreenId; title: string; route: string; updatedAt: Millis }[]>('person'),
  'screens.habits': read<Nothing, readonly Habit[]>('person'),
  'screens.set_habit': change<Omit<Habit, 'id' | 'saidAt'>, Habit>(),               // "Always get me ready for calls". From a press, or from the person's own words in chat
  'screens.forget_habit': change<{ habitId: HabitId | 'all' }>('person'),            // "Forget my habits"

  // ---------------------------------------------------------------- channels: B25. Messages are sent on the wire, to the room or to the channel's agent
  'rooms.list': read<Nothing, readonly Channel[]>(),
  'rooms.get': read<{ channel: AgentId }, Channel>(),
  'rooms.messages': read<{ channel: AgentId } & PageAsk, Page<ChatMessage>>(),
  'rooms.create': change<{ name: string; purpose: string; who: Channel['who']; guests?: boolean; instructions?: string; files?: readonly Ref[] }, Channel>('person'),   // the plus beside "Channels"
  'rooms.update': change<{ channel: AgentId; to: Partial<Pick<Channel, 'name' | 'purpose' | 'instructions' | 'speaks' | 'guests'>> }, Channel>('person'),
  'rooms.share': consequential<{ channel: AgentId; people: readonly UserId[] }>('person'),     // "Add people". They can read everything from before
  'rooms.take_out': change<{ channel: AgentId; person: UserId }>('person'),
  'rooms.add_helper': change<{ channel: AgentId; helperId: HelperId }>('person'),
  'rooms.take_out_helper': change<{ channel: AgentId; helperId: HelperId }>('person'),
  'rooms.add_file': change<{ channel: AgentId; ref: Ref }>(),
  'rooms.take_out_file': change<{ channel: AgentId; ref: Ref }>('person'),
  'rooms.react': change<{ channel: AgentId; messageId: MessageId; mark: string; on: boolean }>('person'),   // "Vote for the Glasshouse" is the mark 'vote:glasshouse'
  'rooms.mark_read': change<{ channel: AgentId; lastSeq: number }>('person'),
  'rooms.remove_message': change<{ channel: AgentId; messageId: MessageId }>('person'),       // their own, or any as an admin. Undo within 30 seconds
  'rooms.archive': change<{ channel: AgentId; archived: boolean }>('person'),

  // ---------------------------------------------------------------- computers: B37, D06 for a person's own. Taking control and watching are on the wire
  'computers.list': read<Nothing, { computers: readonly Computer[]; used: { computerMs: number; browserMs: number }; limits: { computerMs: number | null; browserMs: number | null } }>(),
  'computers.get': read<{ handId: HandId }, Computer & { tabs: readonly TerminalTab[] }>(),
  'computers.start': change<{ handId: HandId } | { from: CopyId | 'empty' }, Computer>(),     // "Start", "Start a computer". An id of a stopped one starts that one again
  'computers.copies': read<Nothing, readonly { id: CopyId; name: string; repo?: string; bytes: number; createdAt: Millis }[]>(),   // what "Start a computer" offers
  'computers.stop': change<{ handId: HandId }>(),                                    // the disk stays
  'computers.pause': change<{ handId: HandId; paused: boolean }>('person'),          // the work waits, and the machine stops when it's idle
  'computers.copy': change<{ handId: HandId; name: string }, { copyId: CopyId }>(),  // "Save a copy"
  'computers.empty': consequential<{ handId: HandId }>('person'),                    // deletes what's on its disk
  'computers.files': read<{ handId: HandId; path: string }, readonly ComputerFile[]>(),
  'computers.read': read<{ handId: HandId; path: string }, { text?: string; fileKey?: string; hash: string; bytes: number }>(),
  'computers.write': change<{ handId: HandId; path: string; from: { text: string } | { upload: Ref }; baseHash?: string }, { hash: string }>(),   // "Drop a file here", "Send a file"
  'computers.run': change<{ handId: HandId; line: string; tab?: string }, { tab: string }>(),   // "Type a command of your own". Output comes as hand_terminal
  'computers.output': read<{ handId: HandId; tab: string; from: number }, { at: number; text: string }>(),
  'computers.frames': read<{ handId: HandId } & PageAsk, Page<ComputerStep & { pictureUrl: string | null }>>(),   // the time line
  'computers.open_port': read<{ handId: HandId; port: number }, { url: string; expiresAt: Millis }>('person'),    // "Website preview", "See the page". For 15 minutes, for people who may see this computer
  'computers.allow': change<{ handId: HandId; to: Partial<Pick<NonNullable<Computer['allowed']>, 'folders' | 'models' | 'screen' | 'apps'>> }, Computer>('person'),   // "Choose folders". More rights than before are confirmed on that computer
} as const;
