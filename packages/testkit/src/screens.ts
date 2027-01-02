import { type LiveScreen, type ScreenChecker, type ScreenMaker, schemas } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { ok } from './core.ts';
import { assert, expectOk } from './expect.ts';
import { sampleMoment, sampleScreen } from './samples.ts';

type Fault = ReturnType<ScreenChecker['check']>['faults'][number];
type Part = LiveScreen['parts'][number];
const MOST_PARTS = 7;
const MOST_CHIPS = 3;
/** Every field of a whole LiveScreen that isn't optional. */
const NEEDED = Object.keys(sampleScreen()) as (keyof LiveScreen)[];
const isWhole = (screen: Partial<LiveScreen>): screen is LiveScreen => NEEDED.every((key) => screen[key] !== undefined);

const partFault = ({ id, body }: Part): Fault[] =>
  schemas.server.ScreenPart.safeParse(body).success ? [] : [{ part: id, code: 'wrong_type' }];

/** A part that isn't right is left out, and the rest is drawn. Without a whole screen nothing is, and the faults say why. */
export const fakeScreenChecker = (): ScreenChecker => ({
  check: (screen) => {
    if (!isWhole(screen)) {
      const missing = NEEDED.filter((key) => screen[key] === undefined);
      return { screen: null, faults: missing.map(() => ({ code: 'missing' })) };
    }
    const faults = screen.parts.flatMap(partFault);
    const parts = screen.parts.filter(({ id }) => !faults.some(({ part }) => part === id));
    const tooMany = parts.length > MOST_PARTS || screen.chips.length > MOST_CHIPS;
    const checked = { ...screen, parts: parts.slice(0, MOST_PARTS), chips: screen.chips.slice(0, MOST_CHIPS) };
    return { screen: structuredClone(checked), faults: [...faults, ...(tooMany ? [{ code: 'too_many' }] : [])] };
  },
});

export const screenCheckerSuite: PortSuite<ScreenChecker> = async (make) => {
  const checker = await make();
  const good = checker.check(sampleScreen(), sampleMoment());
  assert(
    good.screen !== null && good.faults.length === 0,
    'ScreenChecker.check must give back a screen without a fault',
  );
  const { title: _, ...untitled } = sampleScreen();
  const bad = checker.check(untitled, sampleMoment());
  assert(bad.faults.length > 0, 'ScreenChecker.check must name what is missing');
};

export const fakeScreenMaker = (): ScreenMaker => ({
  make: async () => ok(null),
  change: async (screen) => ok(screen),
});

export const screenMakerSuite: PortSuite<ScreenMaker> = async (make) => {
  const maker = await make();
  const made = expectOk(await maker.make(sampleMoment(), () => {}), 'ScreenMaker.make');
  assert(made === null || typeof made === 'object', 'ScreenMaker.make must return a screen or null');
  const changed = expectOk(await maker.change(made ?? sampleScreen(), 'change it'), 'ScreenMaker.change');
  assert(changed.title.length > 0, 'ScreenMaker.change must return a screen');
};
