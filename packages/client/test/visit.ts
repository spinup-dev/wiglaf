// One person at one device, as the tests of this package play it.
import type { CommandAnswer, ServerEvent } from '../../protocol/src/index.ts';
import { createClient } from '../application/create-client.ts';
import type { OpenClient } from '../application/types.ts';
import { Device, settle } from './fakes.ts';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const DAY = 24 * 60 * MINUTE;
export const turn = (text: string) => ({ type: 'send_turn', text }) as const;
export const refused = (code: string): CommandAnswer => ({ kind: 'failed', error: { code } }) as CommandAnswer;
export const open = async (device: Device): Promise<OpenClient> => {
  const made = await createClient(device.needs);
  if (!made.ok) throw new Error(made.error.code);
  await settle();
  return made.value;
};
export const opened = async () => {
  const device = new Device();
  const client = await open(device);
  const events: ServerEvent[] = [];
  client.on((event) => events.push(event));
  return { device, client, events };
};
export const fly = async (device: Device): Promise<void> => {
  device.server.fall();
  device.network.say(false);
  await settle();
};
export const land = async (device: Device): Promise<void> => {
  device.server.isUp = true;
  device.network.say(true);
  await device.clock.pass(MINUTE);
};
/** What became of it, without waiting for it. */
export const fateOf = (promise: Promise<unknown>): { is?: unknown } => {
  const fate: { is?: unknown } = {};
  promise.then(
    () => Object.assign(fate, { is: 'there' }),
    (error) => Object.assign(fate, { is: error }),
  );
  return fate;
};
export const textsOf = (device: Device): string[] =>
  device.server.heard.flatMap((message) => (message.type === 'send_turn' ? [message.text] : []));
export const everything = ({ store }: Device): string => JSON.stringify([...store.rows]);
