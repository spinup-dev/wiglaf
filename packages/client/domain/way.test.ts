import { expect, it } from 'vitest';
import { COMMANDS } from '../../protocol/src/index.ts';
import { A_MOMENT, hasKey, isTooLate, riskOf, wayOf, wayOfCommand } from './way.ts';

const DAY = 24 * 60 * 60 * 1000;

it('lets what a person wrote wait, and nothing that is meant for this moment', () => {
  const inARow = [
    'send_turn',
    'steer',
    'answer_question',
    'change_screen',
    'keep_screen',
    'pick_choice',
    'tick_item',
  ] as const;
  const now = [
    'decide_approval',
    'revise_approval',
    'reconcile',
    'abort_turn',
    'control_run',
    'pause_everything',
    'open_screen',
    'undo_screen',
    'take_control',
    'hand_back',
  ] as const;
  for (const type of inARow) expect([type, wayOf({ type })]).toEqual([type, 'row']);
  for (const type of now) expect([type, wayOf({ type })]).toEqual([type, 'now']);
});

it('lets no command wait that leaves, and none it does not know', () => {
  for (const [command, { risk }] of Object.entries(COMMANDS)) {
    const mayWait = (risk === 'draft' || risk === 'change') && command !== 'models.add_key';
    expect([command, wayOfCommand(command)]).toEqual([command, mayWait ? 'row' : 'now']);
  }
  for (const command of ['weather.look_up', 'toString', '']) {
    expect(riskOf(command)).toBeUndefined();
    expect(wayOf({ type: 'run_command', command })).toBe('now');
  }
  expect(wayOf({ type: 'run_command' })).toBe('now');
  expect(wayOf({ type: 'run_command', command: 'tasks.set_done' })).toBe('row');
});

it('knows what gets an answer', () => {
  for (const type of ['run_command', 'send_turn', 'hand_back'] as const) expect(hasKey(type)).toBe(true);
  for (const type of ['resume', 'hand_input', 'watch_run', 'doc_update'] as const) expect(hasKey(type)).toBe(false);
});

it('never sends again what the server may have forgotten, or what was meant for a moment that is over', () => {
  expect(isTooLate('now', { pressedAt: 5, sentAt: 5 }, 5 + A_MOMENT - 1)).toBe(false);
  expect(isTooLate('now', { pressedAt: 5 }, 5 + A_MOMENT)).toBe(true);
  expect(A_MOMENT).toBe(120_000);
  // One that never went out may wait for as long as it takes.
  expect(isTooLate('row', { pressedAt: 5 }, 90 * DAY)).toBe(false);
  expect(isTooLate('row', { pressedAt: 0, sentAt: 5 }, 5 + 6 * DAY - 1)).toBe(false);
  expect(isTooLate('row', { pressedAt: 0, sentAt: 5 }, 5 + 6 * DAY)).toBe(true);
});
