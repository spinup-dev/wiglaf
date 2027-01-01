// MOV-1: every time and curve in the app comes from design/motion.json or tokens.json.
//
// The function to build, in tools/repo/design.ts: movementFaults(files: Record<string, string>): string[]
// It gets paths and texts, and gives a line for each duration, delay or curve that code made up itself, beginning with "path:line".
// It looks into styles, classes, the props of Motion, Web Animations and the calls of Reanimated. packages/tokens is where the numbers are made, so nothing in there is a fault.
// 0 is no time at all, which is what "less motion" asks for.
import { describe, expect, it } from 'vitest';
import { type Files, filesIn, fileWith, LINE, lookWith } from './built.ts';

const movementFaults = lookWith('movementFaults');
const WEB = 'packages/blocks/tasks/web/row.tsx';
const PHONE = 'packages/blocks/tasks/mobile/row.tsx';
const CSS = 'apps/web/src/app.css';

const PLANTS: [where: string, what: string, file: string, line: string][] = [
  ['CSS', 'a time in the short way of writing', CSS, '.row { transition: opacity 200ms var(--ease-press); }'],
  ['CSS', 'a time in seconds', CSS, '.row { transition-duration: .2s; }'],
  ['CSS', 'a delay', CSS, '.row { animation-delay: 80ms; }'],
  ['CSS', 'an animation', CSS, '.row { animation: turn 1s var(--ease-steady) infinite; }'],
  ['CSS', 'a curve', CSS, '.row { transition: opacity var(--time-page) cubic-bezier(0.1, 0.9, 0.2, 1); }'],
  ['CSS', "one of the browser's own curves", CSS, '.row { transition-timing-function: ease-in-out; }'],
  ['classes', 'a time', WEB, 'export const Row = () => <div className="transition-opacity duration-200" />;'],
  ['classes', 'a delay', WEB, 'export const Row = () => <div className="time-page delay-75" />;'],
  ['classes', 'a time in brackets', WEB, 'export const Row = () => <div className="duration-[180ms]" />;'],
  ['classes', 'a curve in brackets', WEB, 'export const Row = () => <p className="ease-[cubic-bezier(0,0,1,1)]" />;'],
  ['classes', "one of Tailwind's own curves", WEB, 'export const Row = () => <p className="time-page ease-in-out" />;'],
  ['classes', 'a time only under the pointer', WEB, 'export const Row = () => <p className="hover:duration-150" />;'],
  ['a style', 'a time', WEB, "export const Row = () => <p style={{ transitionDuration: '200ms' }} />;"],
  ['Motion', 'a time', WEB, 'export const Row = () => <motion.p animate={{ x: 0 }} transition={{ duration: 0.3 }} />;'],
  ['Motion', 'a delay', WEB, 'export const Row = () => <motion.p transition={{ ...grow, delay: 0.1 }} />;'],
  ['Motion', 'a curve', WEB, 'export const Row = () => <motion.p transition={{ ease: [0.1, 0.9, 0.2, 1] }} />;'],
  ['Motion', 'a curve by name', WEB, "export const Row = () => <motion.p transition={{ ease: 'easeInOut' }} />;"],
  [
    'Motion',
    'a spring, which is a curve too',
    WEB,
    "export const Row = () => <motion.p transition={{ type: 'spring', stiffness: 300, damping: 30 }} />;",
  ],
  [
    'Web Animations',
    'a time',
    WEB,
    'export const show = (el: Element) => el.animate({ opacity: [0, 1] }, { duration: 200 });',
  ],
  ['Web Animations', 'a bare time', WEB, 'export const show = (el: Element) => el.animate({ opacity: [0, 1] }, 200);'],
  ['Reanimated', 'a time', PHONE, 'export const open = () => withTiming(1, { duration: 200 });'],
  ['Reanimated', 'a delay', PHONE, 'export const open = () => withDelay(80, withTiming(1, page));'],
  ['Reanimated', 'a curve', PHONE, 'export const page = { easing: Easing.bezier(0.1, 0.9, 0.2, 1) };'],
  ['Reanimated', 'a curve by name', PHONE, 'export const page = { easing: Easing.inOut(Easing.ease) };'],
  ['Reanimated', 'a spring', PHONE, 'export const open = () => withSpring(1, { damping: 20 });'],
  [
    'Reanimated',
    'a time on something that comes',
    PHONE,
    'export const Row = () => <Animated.View entering={FadeIn.duration(200)} />;',
  ],
];
const HONEST: [what: string, file: string, line: string][] = [
  ['our own classes', WEB, 'export const Row = () => <p className="transition-colors time-leave ease-press" />;'],
  ['our own classes under the pointer', WEB, 'export const Row = () => <p className="hover:time-page ease-arrive" />;'],
  ['our own names in CSS', CSS, '.row { transition: opacity var(--time-page) var(--ease-arrive); }'],
  ['our own animation', CSS, '.row { animation: var(--animate-turn); }'],
  ['no movement at all', CSS, '.row { transition: none; animation: none !important; }'],
  [
    'transition() in Motion',
    WEB,
    "const grow = transition('windowOpens', 'window', 'left'); export const Row = () => <motion.p transition={{ duration: grow.duration / 1000, delay: grow.delay / 1000, ease: grow.ease }} />;",
  ],
  ['less motion', WEB, 'export const Row = () => <motion.p transition={{ duration: 0 }} />;'],
  [
    'a named time and curve in Reanimated',
    PHONE,
    'export const open = () => withTiming(1, { duration: times.page, easing: Easing.bezier(...curves.arrive) });',
  ],
  ['a named delay in Reanimated', PHONE, 'export const open = () => withDelay(grow.delay, withTiming(1, page));'],
  ['a comment', WEB, '// It used to take 200ms with duration-200 and { duration: 0.3 }.'],
  [
    'a meeting of 45 minutes',
    'packages/blocks/schedule/domain/meeting.ts',
    'export const meeting = { duration: 45, delay: 5 };',
  ],
  [
    'the tokens themselves',
    'packages/tokens/web.css',
    ':root { --time-page: 180ms; --ease-steady: cubic-bezier(0, 0, 1, 1); }',
  ],
  [
    'the tokens themselves, as code',
    'packages/tokens/generated.ts',
    'export const times = { page: 180 }; export const page = { duration: 180 };',
  ],
];

describe('MOV-1', () => {
  it('finds nothing in the code of this repo', async () => {
    const files: Files = filesIn('apps', 'packages', 'services', 'products');
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(await movementFaults(files)).toEqual([]);
  });

  it.each(PLANTS)('finds in %s %s', async (_, _what, file, line) => {
    const faults = await movementFaults({ [file]: fileWith(line) });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });
  it.each(HONEST)('lets %s through', async (_, file, line) => {
    expect(await movementFaults({ [file]: fileWith(line) })).toEqual([]);
  });
  it('finds a time that stands on a line of its own, far from the word transition', async () => {
    const line = 'export const Row = () => (\n  <motion.p\n    transition={{\n      duration: 0.3,\n    }}\n  />\n);';
    expect(await movementFaults({ [WEB]: fileWith(line) })).toEqual([
      expect.stringMatching(new RegExp(`^${WEB}:6\\b`)),
    ]);
  });
  it('names each file that has one, and only those', async () => {
    const faults = await movementFaults({
      [WEB]: fileWith('export const Row = () => <p className="duration-200" />;'),
      'packages/blocks/tasks/web/list.tsx': fileWith('export const List = () => <p className="time-page" />;'),
      [CSS]: fileWith('.row { animation-delay: 80ms; }'),
    });
    expect(faults).toHaveLength(2);
    expect(faults.join('\n')).not.toContain('list.tsx');
  });
});
