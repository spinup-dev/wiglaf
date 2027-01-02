import { COMMANDS, type CommandId, RIGHTS, type Role, type ScreenQuery, schemas } from '../../../protocol/src/index.ts';
import type { LanternWorld } from '../types.ts';
import type { Answers } from './answers.ts';
import { chatAnswers } from './chat.ts';
import { settingAnswers } from './settings.ts';
import { thingAnswers } from './things.ts';
import { workAnswers } from './work.ts';

const ANSWERS: Answers = { ...workAnswers, ...chatAnswers, ...thingAnswers, ...settingAnswers };
/** Every read command a world can answer. The others need more than the story has. */
export const ALL_ANSWERED = Object.keys(ANSWERS) as CommandId[];
const may = (role: Role, command: CommandId): boolean => RIGHTS[COMMANDS[command].right][role] !== 'no';
/** Those of them that each of the three who work at Lantern gets an answer to. The plan is for an owner alone. */
export const ANSWERED = ALL_ANSWERED.filter((command) =>
  (['owner', 'admin', 'member'] as const).every((role) => may(role, command)),
);

const isCommand = (id: string): id is CommandId => Object.hasOwn(COMMANDS, id);

/** Asks a world one thing, as a live screen does. Nothing outside the world is read, and only a command that looks is run. */
export const queryWorld = (world: LanternWorld, { command, args }: ScreenQuery): unknown => {
  if (!isCommand(command)) throw new Error(`There is no command ${command}`);
  if (COMMANDS[command].risk !== 'read') throw new Error(`${command} does more than look, so no screen may ask it`);
  const { as } = world.workspace;
  const role = world.people.find(({ name }) => name === as || name.split(' ')[0] === as)?.role;
  // The same words as for a thing that isn't there: who may not see it can't tell.
  if (!role || !may(role, command)) throw new Error(`There is no ${command} for ${as ?? 'nobody'} in this world`);
  const answer = ANSWERS[command] as ((world: LanternWorld, input: unknown) => unknown) | undefined;
  if (!answer) throw new Error(`The world of Lantern Events has no answer to ${command} yet`);
  return answer(world, schemas.server.commands[command].input.parse(args));
};
