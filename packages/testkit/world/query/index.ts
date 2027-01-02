import { COMMANDS, type CommandId, type ScreenQuery, schemas } from '../../../protocol/src/index.ts';
import type { LanternWorld } from '../types.ts';
import type { Answers } from './answers.ts';
import { settingAnswers } from './settings.ts';
import { thingAnswers } from './things.ts';
import { workAnswers } from './work.ts';

const ANSWERS: Answers = { ...workAnswers, ...thingAnswers, ...settingAnswers };
/** The read commands a world can answer. The others need more than the story has. */
export const ANSWERED = Object.keys(ANSWERS) as CommandId[];

const isCommand = (id: string): id is CommandId => Object.hasOwn(COMMANDS, id);

/** Asks a world one thing, as a live screen does. Nothing outside the world is read, and only a command that looks is run. */
export const queryWorld = (world: LanternWorld, { command, args }: ScreenQuery): unknown => {
  if (!isCommand(command)) throw new Error(`There is no command ${command}`);
  if (COMMANDS[command].risk !== 'read') throw new Error(`${command} does more than look, so no screen may ask it`);
  const answer = ANSWERS[command] as ((world: LanternWorld, input: unknown) => unknown) | undefined;
  if (!answer) throw new Error(`The world of Lantern Events has no answer to ${command} yet`);
  return answer(world, schemas.server.commands[command].input.parse(args));
};
