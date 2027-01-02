import type { Computer, Millis } from '../../../protocol/src/index.ts';
import { hasCome, isOver, momentOf } from '../clock.ts';
import { handId, helperId, taskId } from '../ids.ts';
import type { Story, StoryComputer } from '../story.ts';
import { MEERA, type Owned } from '../whose.ts';

const KIND: Readonly<Record<StoryComputer['kind'], Computer['kind']>> = {
  task: 'sandbox_t2',
  browser: 'browser_t2',
  kept: 'sandbox_t2',
  own: 'companion_local',
};

/** Fixer's computer stops a minute after its task ends, and Dev puts the fix live at 11:45. */
const hasStopped = (row: StoryComputer, at: Millis): boolean =>
  row.state === 'stopped' || (row.task === 'sign-up' && isOver(at, '11:46'));

const whileItRuns = (row: StoryComputer): Partial<Computer> => ({
  ...(row.doing ? { doing: row.doing } : {}),
  ...(row.stops ? { stopsWhen: row.stops } : {}),
  running: (row.running ?? []).map(([name, line]) => ({
    name,
    line,
    ...(row.port && line === `port ${row.port}` ? { port: row.port } : {}),
  })),
});

/** From the moment of her evening screen Scout no longer reads portfolios: he narrowed them to two. */
const isDoing = (row: StoryComputer, { live }: Story, at: Millis): boolean =>
  row.task !== 'photographers' || !hasCome(at, live.night.at);

const makeComputer = (told: StoryComputer, story: Story, at: Millis): Computer => {
  const { doing, ...rest } = told;
  const row: StoryComputer = doing !== undefined && isDoing(told, story, at) ? told : rest;
  const stopped = hasStopped(row, at);
  return {
    handId: handId(row.id),
    place: row.kind,
    kind: KIND[row.kind],
    name: row.name,
    state: stopped ? 'stopped' : 'running',
    paused: false,
    ...(row.helper ? { helperId: helperId(row.helper) } : {}),
    ...(row.task ? { taskId: taskId(row.task) } : {}),
    ...(row.since ? { startedAt: momentOf(row.since) } : {}),
    ...(row.kind === 'kept' ? { lastUsed: { at: momentOf('2027-01-04'), by: helperId('Ledger') } } : {}),
    spentUsd: row.spent ?? 0,
    running: [],
    ...(stopped ? {} : whileItRuns(row)),
  };
};

/** The kept one is Lantern's. The others work for Meera's tasks, and the Mac is her own. */
export const makeComputers = (story: Story, at: Millis): Owned<Computer>[] =>
  story.computers.rows
    .filter((row) => !row.since || hasCome(at, row.since))
    .map((row) => ({ whose: row.kind === 'kept' ? 'team' : MEERA, it: makeComputer(row, story, at) }));
