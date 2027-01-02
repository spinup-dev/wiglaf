import type { CommandId, ServerEvent } from '../../../protocol/src/index.ts';

/** The blocks whose reads each kind of news is about. What isn't here changes no answer. */
const BLOCKS: Partial<Record<ServerEvent['type'], readonly string[]>> = {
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
  artifact_updated: [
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
  ],
  screen_ready: ['screens'],
  screen_changed: ['screens'],
  turn_unclear: ['tasks', 'today'],
  hand_changed: ['computers'],
  takeover_changed: ['computers'],
  connection_changed: ['connections'],
};

/** "Asks again when an event names the same item or the same block" (client.ts). */
export const touches = (event: ServerEvent, command: CommandId, input: unknown): boolean => {
  const block = command.split('.')[0] ?? '';
  if (event.type !== 'changed') return BLOCKS[event.type]?.includes(block) ?? false;
  return event.event.split('.')[0] === block || JSON.stringify(input ?? null).includes(JSON.stringify(event.ref));
};
