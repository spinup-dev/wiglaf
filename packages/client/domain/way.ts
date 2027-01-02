import { type ClientCommand, COMMANDS, type Millis, type Risk } from '../../protocol/src/index.ts';

type Keyed = Extract<ClientCommand, { idempotencyKey: string }>;
/** A message with a key, before or after it got one. */
export type Message =
  ClientCommand | (ClientCommand extends infer C ? (C extends unknown ? Omit<C, 'idempotencyKey'> : never) : never);
/** 'row': it waits for the line, in order, and is kept on the device.
 *  'now': it's meant for this moment. Without a line it fails, and nothing of it goes out later. */
export type Way = 'row' | 'now';

const MESSAGES: Record<Exclude<Keyed['type'], 'run_command'>, Way> = {
  // What a person wrote or chose. It means the same a while later.
  send_turn: 'row',
  steer: 'row',
  answer_question: 'row',
  change_screen: 'row',
  keep_screen: 'row',
  pick_choice: 'row',
  tick_item: 'row',
  // What is about the card, the work or the computer as the person sees it now.
  decide_approval: 'now',
  revise_approval: 'now',
  reconcile: 'now',
  abort_turn: 'now',
  control_run: 'now',
  pause_everything: 'now',
  open_screen: 'now',
  undo_screen: 'now',
  take_control: 'now',
  hand_back: 'now',
};
/** Their input holds a key or a secret, and that's never written down on a device. */
const WITH_A_SECRET = new Set(['models.add_key']);

/** undefined for what isn't in the list, such as a plugin's tool. */
export const riskOf = (command: string): Risk | undefined =>
  Object.hasOwn(COMMANDS, command) ? COMMANDS[command as keyof typeof COMMANDS].risk : undefined;
export const wayOfCommand = (command: string): Way => {
  const risk = riskOf(command);
  return (risk === 'draft' || risk === 'change') && !WITH_A_SECRET.has(command) ? 'row' : 'now';
};
export const hasKey = (type: ClientCommand['type']): type is Keyed['type'] =>
  type === 'run_command' || Object.hasOwn(MESSAGES, type);
export const wayOf = (message: { type: Keyed['type']; command?: string }): Way =>
  message.type === 'run_command' ? wayOfCommand(message.command ?? '') : MESSAGES[message.type];

const DAY: Millis = 24 * 60 * 60 * 1000;
/** The actor remembers a key for 7 days. After that the same key would do the work a second time. */
const REMEMBERED = 6 * DAY;
/** How long something that's meant for this moment may still go out again, when its answer was lost. */
export const A_MOMENT: Millis = 2 * 60 * 1000;

/** Nobody knows whether it was done, and it's too late to ask again with the same key. */
export const isTooLate = (
  way: Way,
  { pressedAt, sentAt }: { pressedAt: Millis; sentAt?: Millis | undefined },
  now: Millis,
): boolean => (way === 'now' ? now - pressedAt >= A_MOMENT : sentAt !== undefined && now - sentAt >= REMEMBERED);
