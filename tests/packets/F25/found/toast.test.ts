// The phone's toast, as the movement toast of design/motion.json and SPEC.md 14.5 want it.
import { expect, it, vi } from 'vitest';
import { classesOf, moveOf, styleOf, under } from './read.ts';
import { type Host, Stage } from './stage.ts';

const SAVED = { id: 'saved', text: 'Budget saved' };
const LONG = 'The quote from LightHouse Audio for sound and lights was added to March launch budget';

const act = (stage: Stage, id: string, name: 'onPressIn' | 'onPressOut'): void => {
  (stage.the(id).props[name] as (() => void) | undefined)?.();
  stage.settle();
};

it('goes on counting from where it was when the finger leaves it', async () => {
  const stage = await Stage.with();
  const onDismiss = vi.fn();
  stage.show('toast.tsx', 'Toast', { text: SAVED.text, onDismiss }).pass(3000);
  act(stage, 'toast', 'onPressIn');
  stage.pass(1000);
  act(stage, 'toast', 'onPressOut');
  stage.pass(2100);
  expect(onDismiss).toHaveBeenCalledTimes(1);
});

it('stays five seconds, also when the page draws itself again in between', async () => {
  const stage = await Stage.with();
  const onDismiss = vi.fn();
  for (let second = 0; second < 6; second += 1) {
    // A page passes a new function each time it draws.
    stage.show('toast.tsx', 'Toast', { text: SAVED.text, onDismiss: () => onDismiss() }).pass(1000);
  }
  expect(onDismiss).toHaveBeenCalled();
});

it('follows the finger when it is swiped down, and leaves', async () => {
  const stage = await Stage.with();
  const onDismiss = vi.fn();
  stage.show('toast.tsx', 'ToastStack', { items: [{ ...SAVED, onDismiss }] }).pass(400);
  expect(stage.pull(40), 'nothing in the toast listens to a pull').toBe(true);
  stage.pass(600);
  expect(onDismiss).toHaveBeenCalled();
});

it('shows the whole of a long message', async () => {
  const stage = await Stage.with();
  stage.show('toast.tsx', 'Toast', { text: LONG });
  const line = stage.hosts.find((host) => host.type === 'Text' && host.kids[0] === LONG) as Host;
  expect(line.props.numberOfLines ?? 0, 'the rest of the message is cut').toBe(0);
  const box = classesOf(stage.the('toast'));
  expect(box.filter((one) => /^h-\d+$/.test(one))).toEqual([]);
});

it('lets the page behind the stack be pressed', async () => {
  const stage = await Stage.with();
  stage.show('toast.tsx', 'ToastStack', { items: [] });
  const stack = stage.hosts[0] as Host;
  // Without it, a box as big as the page takes every press, also with no toast in it.
  const passes =
    stack.props.pointerEvents === 'box-none' ||
    styleOf(stack).pointerEvents === 'box-none' ||
    classesOf(stack).includes('pointer-events-box-none');
  expect(passes, classesOf(stack).join(' ')).toBe(true);
});

it('stands in the middle of the page', async () => {
  const stage = await Stage.with();
  stage.show('toast.tsx', 'ToastStack', { items: [SAVED] }).pass(400);
  const slot = stage.hosts.find((host) => moveOf(host, 'translateY') !== undefined) as Host;
  const around = classesOf(slot.parent as Host);
  const isSpread =
    ['start-0', 'end-0'].every((one) => classesOf(slot).includes(one)) || classesOf(slot).includes('inset-x-0');
  // A box of React Native is a column until flex-row says otherwise, so across is items-*.
  const across = around.includes('flex-row') ? 'justify-center' : 'items-center';
  expect(isSpread || around.includes(across), around.join(' ')).toBe(true);
});

it('lets a screen reader reach Undo', async () => {
  const stage = await Stage.with();
  stage.show('toast.tsx', 'Toast', { text: '3 files deleted', onUndo: () => undefined });
  const undo = stage.the('toast-undo');
  // A Pressable is one thing for VoiceOver unless it says accessible={false}, and what's in it can't be reached.
  const wraps = stage.hosts.filter(
    (host) => host !== undo && under(host).includes(undo) && (host.props.accessible ?? host.type === 'Pressable'),
  );
  const isNamedAction = wraps.every((host) => Array.isArray(host.props.accessibilityActions));
  expect(isNamedAction, wraps.map((host) => String(host.props.testID)).join()).toBe(true);
});
