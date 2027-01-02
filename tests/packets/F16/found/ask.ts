// One question to the sample workspace, as one person at one minute, typed by the command that answers it.
import type { InputOf, OutputOf, ReadId } from '../../../../packages/protocol/src/index.ts';
import { type LanternWorld, makeLanternWorld, queryWorld } from '../../../../packages/testkit/world/index.ts';

/** '09:10' is Tuesday, January 5, 2027, in Kolkata. Anything longer is its own day. */
export const momentAt = (time: string): number =>
  Date.parse(`${time.length === 5 ? `2027-01-05T${time}` : time}:00+05:30`);

export const worldAt = (time: string, as: string | null): LanternWorld => makeLanternWorld({ at: momentAt(time), as });

export const ask = <C extends ReadId>(world: LanternWorld, command: C, args: InputOf<C>): OutputOf<C> =>
  queryWorld(world, { command, args: args as Record<string, unknown> }) as OutputOf<C>;

/** Each name a person signs in with, and what the world calls them. */
export const COLLEAGUES = ['Dev', 'Lina'] as const;
/** Every time in design/screens.json, Friday's included. */
export const SCREEN_TIMES = [
  '07:30',
  '08:20',
  '09:10',
  '09:12',
  '09:35',
  '09:38',
  '10:20',
  '10:40',
  '10:44',
  '10:52',
  '10:55',
  '11:04',
  '11:12',
  '11:40',
  '14:15',
  '17:52',
  '21:40',
  '2027-01-08T10:48',
] as const;
