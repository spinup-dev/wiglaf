import type { COMMAND_OWNER, ServerEvent, StoredEvent } from '../../protocol/src/index.ts';

type Block = keyof typeof COMMAND_OWNER;
const FILES: readonly Block[] = [
  'files',
  'library',
  'docs',
  'sheets',
  'slides',
  'apps',
  'whiteboards',
  'dashboards',
  'designs',
  'motion',
];
/** The blocks whose reads each kind of news is about. packages/testkit's fake client says the same. */
const BLOCKS: Record<Exclude<StoredEvent['type'], 'changed'>, readonly Block[]> = {
  turn_started: ['chat', 'tasks'],
  turn_completed: ['chat', 'tasks'],
  message_completed: ['chat', 'rooms', 'tasks'],
  message_removed: ['chat', 'rooms', 'tasks'],
  reaction_changed: ['chat', 'rooms'],
  members_changed: ['rooms', 'people'],
  approval_required: ['approvals', 'today', 'tasks'],
  approval_closed: ['approvals', 'today', 'tasks'],
  question_asked: ['tasks', 'today'],
  question_answered: ['tasks', 'today'],
  task_updated: ['tasks', 'today'],
  run_updated: ['helpers', 'tasks', 'today'],
  artifact_updated: FILES,
  screen_ready: ['screens'],
  screen_changed: ['screens'],
  turn_unclear: ['tasks', 'today'],
  hand_changed: ['computers'],
  takeover_changed: ['computers'],
  connection_changed: ['connections'],
  error: [],
};
const blocksOf = (event: StoredEvent): readonly string[] =>
  event.type === 'changed' ? [event.event.split('.')[0] ?? ''] : BLOCKS[event.type];
/** What the event is about: its ref, or each id it names. */
const namedIn = (event: StoredEvent): string[] =>
  Object.entries(event).flatMap(([name, value]) =>
    typeof value === 'string' && /^ref$|Id$/.test(name) ? [value] : [],
  );

export const isStored = (event: ServerEvent): event is StoredEvent => 'seq' in event && 'at' in event;
/** An answer is asked for again when an event names the same block, or an item that the question names. */
export const touches = (event: StoredEvent, command: string, input: unknown): boolean => {
  if (blocksOf(event).includes(command.split('.')[0] ?? '')) return true;
  const question = JSON.stringify(input ?? null);
  return namedIn(event).some((name) => question.includes(JSON.stringify(name)));
};
