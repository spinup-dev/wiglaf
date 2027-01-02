// Every state that the phone parts are drawn in, each on a stage of its own.
import { type Options, Stage } from './stage.ts';

export type Shown = { part: string; state: string; stage: Stage };
type Parts = Record<string, Record<string, () => unknown>>;

const partsOf = (stage: Stage): Parts => stage.file('drawn-parts.tsx').surfaceParts as Parts;

export const everyState = async (options: Options = {}): Promise<Shown[]> => {
  const all = Object.entries(partsOf(await Stage.with(options)));
  const names = all.flatMap(([part, states]) => Object.keys(states).map((state) => ({ part, state })));
  return Promise.all(
    names.map(async ({ part, state }) => {
      const stage = await Stage.with(options);
      return { part, state, stage: stage.draw(partsOf(stage)[part]?.[state] ?? (() => null)) };
    }),
  );
};
