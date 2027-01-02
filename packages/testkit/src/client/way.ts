import { type ClientCommand, COMMANDS, type CommandId } from '../../../protocol/src/index.ts';

type Keyed = Extract<ClientCommand, { idempotencyKey: string }>;
/** 'row': it waits for the line, in order. 'now': it's meant for this moment, so without a line it's refused and never goes later. */
type Way = 'row' | 'now';

/** What a person wrote or chose, which means the same a while later. A yes, a stop and taking control aren't among them. */
const WAITING: ReadonlySet<ClientCommand['type']> = new Set<Keyed['type']>([
  'send_turn',
  'steer',
  'answer_question',
  'change_screen',
  'keep_screen',
  'pick_choice',
  'tick_item',
]);

/** An act that needs a yes never waits. Neither does a key to save: it's never written down on a device. */
export const wayOfCommand = (command: string): Way => {
  const risk = Object.hasOwn(COMMANDS, command) ? COMMANDS[command as CommandId].risk : undefined;
  return command !== 'models.add_key' && (risk === 'draft' || risk === 'change') ? 'row' : 'now';
};
export const wayOf = (message: Keyed): Way => {
  if (message.type === 'run_command') return wayOfCommand(message.command);
  return WAITING.has(message.type) ? 'row' : 'now';
};
