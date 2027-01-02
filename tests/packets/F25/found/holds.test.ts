// What was tried on the phone parts and held.
import { expect, it, vi } from 'vitest';
import { moveOf, styleOf } from './read.ts';
import { type Host, INSETS, Stage } from './stage.ts';

const nothing = (): void => undefined;
const mover = (stage: Stage, name: string): Host =>
  stage.hosts.findLast((host) => moveOf(host, name) !== undefined) as Host;

it('tells which tab was pressed, and marks the one that is open', async () => {
  const stage = await Stage.with();
  const onGo = vi.fn();
  stage.show('tabs.tsx', 'Tabs', { here: '/library/', onGo });
  for (const id of ['today', 'tasks', 'library']) stage.press(`tab-${id}`);
  expect(onGo.mock.calls).toEqual([['today'], ['tasks'], ['library']]);
  expect(stage.the('tab-library').props.accessibilityState).toEqual({ selected: true });
  expect(stage.the('tab-today').props.accessibilityState).toEqual({ selected: false });
});

it('leaves the lowest part of the glass to the phone', async () => {
  const stage = await Stage.with();
  stage.show('tabs.tsx', 'Tabs', { here: '/today' });
  expect(styleOf(stage.the('tabs')).paddingBottom).toBe(INSETS.bottom);
  stage.show('sheet.tsx', 'Sheet', { title: 'Add', onClose: nothing, children: null });
  expect(styleOf(stage.the('sheet')).paddingBottom).toBe(INSETS.bottom + 4);
});

it('presses a panel, a row and a line of a table once, and not one that is off', async () => {
  const stage = await Stage.with();
  const onPress = vi.fn();
  stage.show('panel.tsx', 'Panel', { href: '/f/1', onPress, children: null }).press('panel');
  stage.show('row.tsx', 'Row', { title: 'Contract', href: '/f/1', onPress }).press('row');
  const rows = [{ id: '7', cells: { who: 'Bloom & Co' } }];
  stage
    .show('table.tsx', 'Table', { columns: [{ id: 'who', label: 'Who' }], rows, onRow: onPress })
    .press('table-row-7');
  expect(onPress.mock.calls).toEqual([[], [], ['7']]);
  stage.show('row.tsx', 'Row', { title: 'Contract', isDisabled: true, onPress });
  expect(stage.the('row').props).toMatchObject({ disabled: true, accessibilityState: { disabled: true } });
});

it('closes a dialog by back and by the dim, and takes it away when it is gone', async () => {
  const stage = await Stage.with();
  const onClose = vi.fn();
  const props = { title: 'Delete?', withBackdrop: true, actions: null, onClose };
  stage.show('dialog.tsx', 'Dialog', { ...props, isOpen: true }).pass(400);
  expect(stage.back()).toBe(true);
  stage.press('dialog-dim');
  expect(onClose).toHaveBeenCalledTimes(2);
  stage.show('dialog.tsx', 'Dialog', { ...props, isOpen: false }).pass(400);
  expect(stage.hosts).toEqual([]);
});

it.each([
  ['dialog.tsx', 'Dialog', 'scale', 1],
  ['sheet.tsx', 'Sheet', 'translateY', 0],
])('%s can be turned round every 50 ms, and ends whole', async (file, part, move, end) => {
  const stage = await Stage.with();
  const props = { title: 'Add', withBackdrop: true, actions: null, children: null, onClose: nothing };
  for (let turn = 0; turn <= 20; turn += 1) stage.show(file, part, { ...props, isOpen: turn % 2 === 0 }).pass(50);
  stage.pass(600);
  expect(moveOf(mover(stage, move), move)).toBe(end);
});

it('keeps a toast 5 seconds, and 8 with Undo', async () => {
  for (const [props, seconds] of [
    [{}, 5],
    [{ onUndo: nothing }, 8],
  ] as const) {
    const stage = await Stage.with();
    const onDismiss = vi.fn();
    stage.show('toast.tsx', 'Toast', { text: 'Budget saved', onDismiss, ...props }).pass(seconds * 1000 - 20);
    expect(onDismiss).not.toHaveBeenCalled();
    stage.pass(40);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  }
});

it('shows nothing for 200 ms, then grey shapes that get lighter and darker, and stand still with less motion', async () => {
  const seen = async (hasLessMotion: boolean): Promise<unknown[]> => {
    const stage = await Stage.with({ hasLessMotion });
    stage.show('skeleton.tsx', 'Skeleton', { shape: 'rows' }).pass(190);
    expect(stage.has('skeleton')).toBe(false);
    stage.pass(20);
    return [0, 350, 350].map((ms) => styleOf(stage.pass(ms).the('skeleton')).opacity);
  };
  expect(new Set(await seen(false)).size).toBe(3);
  expect(await seen(true)).toEqual([1, 1, 1]);
});
