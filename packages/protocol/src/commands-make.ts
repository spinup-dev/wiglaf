/** Commands of the library and everything that's made: documents, sheets, slides, apps, boards, films, code, records, workflows.
 *  The words in quotes are what the buttons say on the screens. */

import { change, consequential, draft, type Page, type PageAsk, read } from './command-spec.ts';
import type { AgentId, BaseId, CommentId, HandId, HelperId, Millis, RecordId, Ref, TaskId, UserId, WorkflowId, WorkflowRunId } from './ids.ts';
import type { PrivacyTier } from './policy.ts';
import type { Anchor, Artifact, ArtifactComment, ArtifactKind, ArtifactVersion, TaskStep } from './work.ts';
import type { Workflow, WorkflowRun, WorkflowStepRun } from './workflow.ts';

type __ContractImports = "import type { AgentId, BaseId, CommentId, HandId, HelperId, Millis, RecordId, Ref, TaskId, UserId, WorkflowId, WorkflowRunId } from './ids.ts'; import type { PrivacyTier } from './policy.ts'; import type { Anchor, Artifact, ArtifactComment, ArtifactKind, ArtifactVersion, TaskStep } from './work.ts'; import type { Workflow, WorkflowRun, WorkflowStepRun } from './workflow.ts'; import { change, consequential, draft, read, type Page, type PageAsk } from './command-spec.ts';";

/** One row of `library_items`. Everything the list draws is in it, so no agent wakes up for it. */
export interface LibraryItem { ref: Ref; title: string; kind: ArtifactKind | 'page' | 'record'; line?: string; madeBy?: string; thumbUrl?: string; liveUrl?: string; updatedAt: Millis }
export type ShareWith = { people: readonly UserId[] } | { channel: AgentId } | 'workspace' | 'anyone_with_the_link';
export type ExportAs = 'docx' | 'pdf' | 'md' | 'xlsx' | 'csv' | 'pptx' | 'svg' | 'png' | 'html' | 'mp4' | 'gif' | 'zip' | 'original';
/** What a helper wants to change at the place someone pointed at. Nothing is changed yet. */
export interface ProposedChange { commentId: CommentId; anchor: Anchor; before: string; after: string }
/** One small change, so two writers don't undo each other. The same shape from a person's editor and from a helper. */
export type DocOp = { op: 'insert'; after: string | null; blocks: readonly unknown[] } | { op: 'replace'; blockId: string; block: unknown } | { op: 'remove'; blockId: string };
export type CellValue = string | number | boolean | null;
export type NodeOp = { op: 'put'; node: { id: string } & Record<string, unknown> } | { op: 'remove'; id: string };

export interface CodeChange {
  taskId: TaskId; repo: string; branch: string; handId?: HandId; line: string;
  files: readonly { path: string; added: number; removed: number; isNew: boolean }[]; added: number; removed: number;
  checks: { state: 'none' | 'running' | 'passed' | 'failed'; passed: number; total: number; at?: Millis }; steps: readonly TaskStep[];
  pullRequest?: { number: number; url: string; state: 'open' | 'merged' | 'closed' };
}

export type FieldType = 'text' | 'number' | 'money' | 'date' | 'choice' | 'person' | 'link' | 'file' | 'yes_no';
export interface Field { id: string; name: string; type: FieldType; options?: readonly string[]; agentAccess: 'write' | 'propose' | 'read' | 'hidden' }
/** A field that's hidden from helpers is left out of their answers, filters, sorting and counts. Its name too. */
export interface RecordRow { id: RecordId; ref: Ref; values: Readonly<Record<string, unknown>>; revision: number; updatedAt: Millis }
export interface Base { id: BaseId; name: string; template?: string; tables: readonly { id: string; name: string; fields: readonly Field[]; views: readonly RecordView[] }[] }
export interface RecordView { id: string; name: string; kind: 'table' | 'board' | 'calendar' | 'form'; query: RecordQuery }
export interface RecordQuery { where?: readonly { field: string; is: 'equal' | 'not' | 'more' | 'less' | 'contains' | 'empty'; value?: unknown }[]; sort?: readonly { field: string; down: boolean }[]; groupBy?: string }

interface At { ref: Ref; baseHash?: string }                                          // baseHash is what the change was made on. Someone else's newer one: CONFLICT
interface Saved { hash: string; version: number }

export const MAKE = {
  // ---------------------------------------------------------------- library: B14, K13
  'library.list': read<{ kind?: LibraryItem['kind']; words?: string; from?: 'me' | 'helpers' } & PageAsk, Page<LibraryItem>>(),
  'library.rename': change<{ ref: Ref; title: string }>(),
  'library.pin': change<{ ref: Ref; pinned: boolean }>('person'),
  'library.remove': consequential<{ ref: Ref }>('person'),                            // "Delete". Gone for good after 30 days
  'library.put_back': change<{ ref: Ref }>('person'),
  // "Ask who sent it". `to` is who sent the link: who wrote the message it stands in, or the `from` at its end. With neither there's no button.
  // The answer is always the same, also for a thing that isn't there. That person gets a card to share it, if they can. See ActRequest.
  'library.ask_access': change<{ ref: Ref; to: UserId }, { asked: true }>('person'),

  // ---------------------------------------------------------------- what every kind of file can do: K13, A05. files.read and files.save are in commands-tools.ts
  'files.create': change<{ kind: ArtifactKind; title: string; from?: Ref }, Artifact>(),      // "New"
  'files.get': read<{ ref: Ref }, Artifact & { from: readonly { ref: Ref; line: string }[]; here: readonly string[]; access: readonly { who: UserId | AgentId | 'workspace' | 'anyone_with_the_link'; may: 'see' | 'comment' | 'change' | 'own'; since: Millis }[] }>(),   // with "Where this came from", who has it open, and "Who can see it"
  'files.copy': change<{ ref: Ref; title?: string }, Artifact>(),
  'files.versions': read<{ ref: Ref } & PageAsk, Page<ArtifactVersion>>(),
  'files.compare': read<{ ref: Ref; a: number; b: number }, readonly { anchor: Anchor; before: string; after: string }[]>(),
  'files.go_back': change<{ ref: Ref; to: number }, Saved>(),                         // makes a new version with the old content
  'files.share': consequential<{ ref: Ref; with: ShareWith; may: 'see' | 'comment' | 'change' }, { url: string }>(),     // the address ends in ?from=<who shared it>
  'files.stop_sharing': change<{ ref: Ref; with: ShareWith }>('person'),
  'files.export': draft<{ ref: Ref; as: ExportAs }, { fileKey: string; url: string; expiresAt: Millis }>(),
  'files.comments': read<{ ref: Ref; state?: ArtifactComment['state'] }, readonly ArtifactComment[]>(),
  'files.comment': change<{ ref: Ref; anchor: Anchor; body: string; replyTo?: CommentId }, ArtifactComment>(),
  'files.ask_change': change<{ ref: Ref; anchor: Anchor; say: string; helperId?: HelperId }, ProposedChange>('person'),   // "Say what to change", "Shorter", "Friendlier"
  'files.apply_change': change<{ commentId: CommentId }, Saved>('person'),            // "Change it"
  'files.dismiss_change': change<{ commentId: CommentId }>('person'),
  'files.set_privacy': change<{ ref: Ref; privacy: PrivacyTier }>('person'),

  // ---------------------------------------------------------------- docs: B15. Typing goes through the doc actor, line by line (DocMessage in wire.ts)
  'docs.get': read<{ ref: Ref }, { title: string; hash: string; blocks: readonly unknown[] }>(),
  'docs.change': change<At & { ops: readonly DocOp[] }, Saved>(),

  // ---------------------------------------------------------------- sheets: B16
  'sheets.range': read<{ ref: Ref; sheet?: string; a1: string }, { a1: string; cells: readonly (readonly { value: CellValue; formula?: string }[])[]; hash: string }>(),
  'sheets.set_cells': change<At & { sheet?: string; cells: readonly { a1: string; to: CellValue | { formula: string } }[] }, Saved & { problems: readonly { a1: string; line: string }[] }>(),
  'sheets.set_chart': change<At & { chartId?: string; title: string; a1: string; as: 'bars' | 'line' | 'share' }, Saved>(),

  // ---------------------------------------------------------------- slides: B17
  'slides.get': read<{ ref: Ref }, { title: string; hash: string; slides: readonly { id: string; notes: string; elements: readonly unknown[] }[] }>(),
  'slides.change': change<At & { ops: readonly (NodeOp & { slideId: string })[] }, Saved>(),
  'slides.order': change<At & { slides: readonly string[] }, Saved>(),

  // ---------------------------------------------------------------- apps: B18, A04
  'apps.get': read<{ ref: Ref }, { title: string; version: number; hash: string; files: readonly string[]; live?: { url: string; version: number; for: 'public' | 'workspace' | 'private' }; asksFor: readonly string[] }>(),
  'apps.change_files': change<At & { files: readonly { path: string; text: string | null }[]; line: string }, Saved>(),   // null takes a file away
  'apps.publish': consequential<{ ref: Ref; version: number; for: 'public' | 'workspace' | 'private'; slug?: string }, { url: string }>(),
  'apps.go_back': consequential<{ ref: Ref; to: number }, { url: string }>(),         // "Go back" to this morning's version, online
  'apps.take_down': change<{ ref: Ref }>(),
  'apps.data': read<{ ref: Ref; scope?: 'shared' } & PageAsk, Page<{ key: string; value: unknown; updatedAt: Millis }>>(),   // "Data", "Sign-ups"
  'apps.health': read<{ ref: Ref; hours: number }, { opened: number; failed: number; lastGoodAt?: Millis; errors: readonly { line: string; people: number; since: Millis }[] }>(),   // "Show me the error"
  'apps.allow_address': consequential<{ ref: Ref; host: string }>('person'),          // the app asked to talk to it
  'apps.set_domain': consequential<{ ref: Ref; domain: string | null }, { dns: readonly { name: string; value: string }[] }>('person', 'manage'),

  // ---------------------------------------------------------------- whiteboards B19, dashboards B20, designs B23, motion B33
  'whiteboards.get': read<{ ref: Ref }, { title: string; hash: string; nodes: readonly unknown[] }>(),
  'whiteboards.change': change<At & { ops: readonly NodeOp[] }, Saved>(),
  'dashboards.get': read<{ ref: Ref }, { title: string; hash: string; charts: readonly { id: string; title: string; sql: string; as: string }[]; sources: readonly Ref[] }>(),
  'dashboards.change': change<At & { ops: readonly NodeOp[] }, Saved>(),
  'dashboards.ask': read<{ ref: Ref; sql: string }, { columns: readonly string[]; rows: readonly (readonly unknown[])[] }>(),
  'designs.get': read<{ ref: Ref }, { title: string; hash: string; frames: readonly unknown[]; system?: Ref; tokens: Readonly<Record<string, string>> }>(),
  'designs.change': change<At & { ops: readonly NodeOp[] }, Saved>(),
  'designs.set_token': change<At & { token: string; value: string }, Saved & { changed: readonly Ref[] }>(),   // and every file that uses it
  'motion.get': read<{ ref: Ref }, { title: string; hash: string; scenes: readonly { id: string; title: string; ms: number; words: string }[] }>(),
  'motion.change_scene': change<At & { sceneId: string; code: string }, Saved>(),
  'motion.add_scene': change<At & { after: string | null; say: string }, Saved & { sceneId: string }>(),
  'motion.remove_scene': change<At & { sceneId: string }, Saved>(),
  'motion.order': change<At & { scenes: readonly string[] }, Saved>(),
  'motion.render': change<{ ref: Ref; as: 'mp4' | 'gif'; shape: 'wide' | 'tall' }, { taskId: TaskId }>(),     // it takes minutes, so it's a task

  // ---------------------------------------------------------------- code: B21, K26
  'code.repos': read<{ words?: string }, readonly { repo: string; defaultBranch: string; private: boolean }[]>(),
  'code.start': change<{ repo: string; from?: string; say: string }, { taskId: TaskId }>(),
  'code.change': read<{ taskId: TaskId }, CodeChange>(),                              // "Changes"
  'code.file': read<{ taskId: TaskId; path: string }, { hunks: readonly { at: number; lines: readonly { kind: 'same' | 'added' | 'removed'; text: string }[] }[]; text: string }>(),
  'code.checks': read<{ taskId: TaskId }, readonly { name: string; state: 'running' | 'passed' | 'failed'; line?: string; ms?: number }[]>(),
  'code.run_checks': change<{ taskId: TaskId; name?: string }>(),
  'code.log': read<{ taskId: TaskId; check?: string; lines?: number }, { text: string; fileKey?: string }>(),   // "Show the log"
  'code.open_pull_request': consequential<{ taskId: TaskId; commit: string; title: string; body: string; reviewers: readonly string[] }, { number: number; url: string }>(),   // "Open it". Never to the main branch
  'code.reviews': read<{ taskId: TaskId }, readonly { by: string; body: string; path?: string; line?: number; at: Millis; done: boolean }[]>(),
  'code.merge': consequential<{ taskId: TaskId; number: number; commit: string }, { commit: string }>(),      // "Put it live"
  'code.set_setup': change<{ repo: string; commands: readonly string[]; size?: 'small' | 'large'; values: readonly { name: string; value: string }[] }>('person'),   // only values that the person marked as fine to have in the computer. Never a key

  // ---------------------------------------------------------------- records: B27, R02
  'records.bases': read<PageAsk, Page<Pick<Base, 'id' | 'name' | 'template'>>>(),
  'records.base': read<{ baseId: BaseId }, Base>(),
  'records.find': read<{ baseId: BaseId; table: string; query?: RecordQuery; words?: string } & PageAsk, Page<RecordRow> & { total: number }>(),
  'records.get': read<{ ref: Ref }, RecordRow & { table: string; links: readonly { ref: Ref; relation: string; line: string }[]; activity: readonly { by: string; line: string; at: Millis }[] }>(),
  'records.add': change<{ baseId: BaseId; table: string; values: Readonly<Record<string, unknown>> }, RecordRow>(),      // "Add a customer"
  'records.update': change<{ ref: Ref; revision: number; values: Readonly<Record<string, unknown>> }, RecordRow>(),
  'records.change_many': consequential<{ baseId: BaseId; changes: readonly { ref: Ref; revision: number; values: Readonly<Record<string, unknown>> }[]; why: string }, { changed: number }>(),   // "Change 2". All or nothing
  'records.remove': consequential<{ refs: readonly Ref[] }>(),
  'records.save_view': change<{ baseId: BaseId; table: string; view: Omit<RecordView, 'id'> & { id?: string } }, RecordView>(),
  'records.set_field': change<{ baseId: BaseId; table: string; field: Omit<Field, 'id'> & { id?: string } }, Field>('person'),   // also "hide it from helpers"
  'records.create_base': change<{ template: string; name: string }, Base>(),          // a template is a JSON file: 'sales', 'hiring', 'stock', 'guests'
  'records.import': change<{ baseId: BaseId; table: string; from: Ref; map: Readonly<Record<string, string>> }, { added: number; skipped: readonly { row: number; why: string }[] }>(),
  'records.link': change<{ from: Ref; to: Ref; relation: string }>(),

  // ---------------------------------------------------------------- workflows: B31, K30
  'workflows.list': read<PageAsk, Page<Workflow>>(),
  'workflows.get': read<{ workflowId: WorkflowId }, Workflow>(),
  'workflows.plan': draft<{ sentence: string; workflowId?: WorkflowId; stepId?: string }, Workflow>(),      // "Say what to change"
  'workflows.save': change<{ workflow: Workflow; baseVersion: number | null }, Workflow>('person'),
  'workflows.set_on': change<{ workflowId: WorkflowId; on: boolean }>('person'),      // "Turned on"
  'workflows.try_once': change<{ workflowId: WorkflowId }, { runId: WorkflowRunId }>('person'),   // "Try it once". Sends nothing
  'workflows.run_now': change<{ workflowId: WorkflowId }, { runId: WorkflowRunId }>(),
  'workflows.runs': read<{ workflowId: WorkflowId } & PageAsk, Page<WorkflowRun>>(),
  'workflows.run': read<{ runId: WorkflowRunId }, WorkflowRun & { steps: readonly WorkflowStepRun[] }>(),
  'workflows.stop': change<{ runId: WorkflowRunId }>(),
  'workflows.remove': consequential<{ workflowId: WorkflowId }>('person'),
} as const;
