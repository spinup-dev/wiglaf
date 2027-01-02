// The phone's sheet, as SPEC.md 14.2 and 14.5 and the movement phone-sheet of design/motion.json want it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { ROOT } from './load.ts';
import { classesOf, moveOf } from './read.ts';
import { type Host, type Options, Stage } from './stage.ts';

const KOTLIN =
  'packages/ui-mobile/node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/uimanager/ReactAccessibilityDelegate.kt';
/** Longer than any change of the movement phone-sheet. */
const DONE = 600;
/** The sheet of design/parts/phone/dark/Sheet.html, measured: 10 + 5 + 14 + 28 + 3 x (14 + 48) + 38. */
const DRAWN_HEIGHT = 281;

const props = (isOpen: boolean, onClose: () => void = () => undefined): Record<string, unknown> => ({
  title: 'Add to your message',
  withBackdrop: true,
  children: null,
  isOpen,
  onClose,
});

/** A page that does what a page does: it opens the sheet, and shuts it when it's asked to. */
const page = async (options: Options = {}) => {
  const stage = await Stage.with(options);
  const onClose = vi.fn(() => void stage.show('sheet.tsx', 'Sheet', props(false, onClose)));
  stage.show('sheet.tsx', 'Sheet', props(true, onClose)).pass(DONE);
  return { stage, onClose };
};

/** The box that moves, which holds the sheet. */
const mover = (stage: Stage): Host => {
  const found = stage.hosts.findLast((host) => moveOf(host, 'translateY') !== undefined);
  if (!found) throw new Error('Nothing of the sheet moves');
  return found;
};

it('opens on Android: every role in the kit is one that React Native knows there', async () => {
  const body = /enum class AccessibilityRole \{([^;]+);/.exec(readFileSync(join(ROOT, KOTLIN), 'utf8'))?.[1] ?? '';
  const known = body.split(',').map((name) => name.trim().toLowerCase());
  expect(known).toContain('button');
  const { stage } = await page();
  const used = stage.hosts.flatMap(({ props: { accessibilityRole } }) => accessibilityRole ?? []);
  // React Native throws IllegalArgumentException for any other, and the page is gone.
  expect(used.filter((role) => !known.includes(String(role)))).toEqual([]);
});

it('stands at the lower edge of the page', async () => {
  const { stage } = await page();
  const sheet = classesOf(mover(stage));
  const around = classesOf(mover(stage).parent as Host);
  // A box of React Native is a column until flex-row says otherwise.
  const isHeldDown = around.includes('flex-row') ? around.includes('items-end') : around.includes('justify-end');
  const isPinned = sheet.includes('absolute') && sheet.includes('bottom-0');
  expect(isHeldDown || isPinned || sheet.includes('mt-auto'), around.join(' ')).toBe(true);
});

it('is not there while it is closed', async () => {
  const stage = await Stage.with();
  const closed = { title: 'Add to your message', isOpen: false, onClose: () => undefined, children: null };
  stage.show('sheet.tsx', 'Sheet', closed).pass(DONE);
  expect(stage.hosts.map((host) => host.type)).toEqual([]);
});

it('asks for nothing when it starts closed', async () => {
  const stage = await Stage.with();
  const onClose = vi.fn();
  stage.show('sheet.tsx', 'Sheet', props(false, onClose)).pass(DONE);
  expect(onClose).not.toHaveBeenCalled();
});

it('asks once to be closed when the page behind it is pressed', async () => {
  const { stage, onClose } = await page();
  stage.press('sheet-dim');
  stage.pass(DONE * 2);
  expect(stage.has('sheet')).toBe(false);
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("closes with Android's back", async () => {
  const { stage, onClose } = await page();
  expect(stage.back(), 'nobody listens to back').toBe(true);
  stage.pass(DONE);
  expect(onClose).toHaveBeenCalled();
});

it('leaves when it is pulled past a third of its own height', async () => {
  const { stage, onClose } = await page();
  stage.measure(DRAWN_HEIGHT);
  expect(stage.pull(DRAWN_HEIGHT * 0.45)).toBe(true);
  stage.pass(DONE);
  expect(onClose).toHaveBeenCalled();
});

it('goes back up when the system takes the finger away', async () => {
  const { stage, onClose } = await page();
  stage.pull(60, 'taken');
  stage.pass(DONE);
  expect(onClose).not.toHaveBeenCalled();
  expect(moveOf(mover(stage), 'translateY')).toBe(0);
});

it('keeps a screen reader in it, and away from the page behind', async () => {
  const { stage } = await page();
  const isModal = (host: Host): boolean =>
    host.type === 'Modal' || host.props.accessibilityViewIsModal === true || host.props['aria-modal'] === true;
  // On an iPhone the flag hides only what stands beside the box that has it. The page stands beside the outermost one.
  const outermost = stage.hosts.filter((host) => host.parent?.type === 'root');
  expect(outermost.some(isModal), outermost.map((host) => String(host.props.testID)).join()).toBe(true);
});
