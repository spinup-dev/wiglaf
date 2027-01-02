import { expect, it } from 'vitest';
import type { StoredEvent } from '../../protocol/src/index.ts';
import { isStored, touches } from './touches.ts';

const kept = (event: object): StoredEvent => ({ seq: 1, at: 1, ...event }) as StoredEvent;
const blocksOf = (event: object): string[] =>
  [
    'approvals',
    'chat',
    'computers',
    'connections',
    'docs',
    'files',
    'helpers',
    'library',
    'people',
    'rooms',
    'screens',
    'sheets',
    'tasks',
    'today',
    'usage',
  ].filter((block) => touches(kept(event), `${block}.list`, {}));

it.each([
  [{ type: 'changed', event: 'contacts.changed', ref: 'item://contacts/person/1' }, []],
  [{ type: 'changed', event: 'usage.changed', ref: 'item://usage/day/1' }, ['usage']],
  [{ type: 'turn_started' }, ['chat', 'tasks']],
  [{ type: 'turn_completed' }, ['chat', 'tasks']],
  [{ type: 'message_completed' }, ['chat', 'rooms', 'tasks']],
  [{ type: 'message_removed' }, ['chat', 'rooms', 'tasks']],
  [{ type: 'reaction_changed' }, ['chat', 'rooms']],
  [{ type: 'members_changed' }, ['people', 'rooms']],
  [{ type: 'approval_required' }, ['approvals', 'tasks', 'today']],
  [{ type: 'approval_closed' }, ['approvals', 'tasks', 'today']],
  [{ type: 'question_asked' }, ['tasks', 'today']],
  [{ type: 'question_answered' }, ['tasks', 'today']],
  [{ type: 'task_updated' }, ['tasks', 'today']],
  [{ type: 'run_updated' }, ['helpers', 'tasks', 'today']],
  [{ type: 'artifact_updated' }, ['docs', 'files', 'library', 'sheets']],
  [{ type: 'screen_ready' }, ['screens']],
  [{ type: 'screen_changed' }, ['screens']],
  [{ type: 'turn_unclear' }, ['tasks', 'today']],
  [{ type: 'hand_changed' }, ['computers']],
  [{ type: 'takeover_changed' }, ['computers']],
  [{ type: 'connection_changed' }, ['connections']],
  [{ type: 'error', code: 'INTERNAL' }, []],
])('%o is about %o', (event, blocks) => {
  expect(blocksOf(event)).toEqual(blocks);
});

it('is also about an item that a question of another block names', () => {
  const event = kept({ type: 'changed', event: 'docs.changed', ref: 'item://docs/doc/1' });
  expect(touches(event, 'search.similar', { ref: 'item://docs/doc/1' })).toBe(true);
  expect(touches(event, 'search.similar', { ref: 'item://docs/doc/12' })).toBe(false);
  expect(touches(event, 'search.similar', undefined)).toBe(false);
  const task = kept({ type: 'task_updated', taskId: 'task-1', status: 'working' });
  expect(touches(task, 'chat.around', { of: 'task-1' })).toBe(true);
  expect(touches(task, 'chat.around', { of: 'working' })).toBe(false);
});

it('tells a kept event from one that only passes by', () => {
  expect(isStored(kept({ type: 'task_updated' }))).toBe(true);
  expect(isStored({ type: 'hello', protocol: 1, seq: 3 })).toBe(false);
  expect(isStored({ type: 'reload_needed' })).toBe(false);
});
