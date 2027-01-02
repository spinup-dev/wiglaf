// What held when tried: closed and empty states, tone roles and icons, bounded bars, delayed skeletons.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  Dialog,
  Empty,
  Notice,
  Panel,
  Progress,
  Sheet,
  Skeleton,
  Step,
  StepBar,
  Table,
  Toast,
} from '../../../../packages/ui-web/surfaces/index.ts';

const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

describe('surfaces that held', () => {
  it('renders nothing for closed Sheet and Dialog, and keeps a disabled Panel inert', () => {
    expect(
      html(
        createElement(Sheet, {
          title: 'Title',
          isOpen: false,
          closeLabel: 'Close',
          onClose: () => {},
          children: 'body',
        }),
      ),
    ).toBe('');
    expect(
      html(
        createElement(Dialog, { title: 'Title', isOpen: false, onClose: () => {}, children: 'body', actions: null }),
      ),
    ).toBe('');
    const disabled = html(createElement(Panel, { href: '/next', isDisabled: true, children: 'inside' }));
    expect(disabled).not.toContain('<a');
    expect(disabled).toContain('aria-disabled="true"');
    expect(disabled).toContain('opacity-50');
  });

  it('keeps Table empty copy and Notice roles and tone icons', () => {
    const empty = html(
      createElement(Table, {
        columns: [{ id: 'who', label: 'Who', kind: 'primary' }],
        rows: [],
        emptyTitle: 'Nobody is waiting',
        emptySub: 'New ones show up here.',
      }),
    );
    expect(empty).toContain('Nobody is waiting');
    expect(empty).toContain('New ones show up here.');
    expect(html(createElement(Notice, { tone: 'bad', text: 'Card failed' }))).toContain('role="alert"');
    expect(html(createElement(Notice, { tone: 'bad', text: 'Card failed' }))).toContain('data-icon="warning"');
    expect(html(createElement(Notice, { tone: 'waiting', text: 'Offline' }))).toContain('role="status"');
    expect(html(createElement(Notice, { tone: 'waiting', text: 'Offline' }))).toContain('data-icon="wifi-off"');
  });

  it('clamps progress widths and switches color at near and full', () => {
    const near = html(createElement(Progress, { value: 84, of: 100, label: '84%' }));
    const full = html(createElement(Progress, { value: 150, of: 100, label: 'done' }));
    expect(near).toContain('width:84%');
    expect(near).toContain('bg-amber');
    expect(full).toContain('width:100%');
    expect(full).toContain('bg-bad');
  });

  it('keeps Step and StepBar states and counts within bounds', () => {
    expect(html(createElement(Step, { state: 'done', hue: 'sky', title: 'Read' }))).toContain('data-icon="check"');
    expect(html(createElement(Step, { state: 'stopped', hue: 'coral', title: 'Send' }))).toContain('data-icon="hand"');
    const over = html(createElement(StepBar, { done: 9, of: 4, hue: 'sky', label: 'steps' }));
    expect((over.match(/h-4 min-w-0 flex-1/g) ?? []).length).toBe(4);
    expect(over).toContain('aria-valuenow="4"');
    expect(html(createElement(StepBar, { done: -2, of: 4, hue: 'sky', label: 'steps' }))).toContain(
      'aria-valuenow="0"',
    );
  });

  it('keeps Toast undo icon and label, and Skeleton delay and pulse', () => {
    const undo = html(createElement(Toast, { text: '3 files deleted', undoLabel: 'Undo', onUndo: () => {} }));
    expect(undo).toContain('data-icon="trash"');
    expect(undo).toContain('Undo');
    const saved = html(createElement(Toast, { text: 'Budget saved' }));
    expect(saved).toContain('data-icon="check"');
    expect(html(createElement(Skeleton, { shape: 'rows' }))).toBe('');
    const shown = html(createElement(Skeleton, { shape: 'rows', delayMs: 0, label: 'Loading' }));
    expect(shown).toContain('animate-wait');
    expect(shown).toContain('role="status"');
    expect(shown).toContain('aria-busy="true"');
  });

  it('renders Empty figure, words and action', () => {
    const empty = html(createElement(Empty, { face: 'people', title: 'Nothing here yet', text: 'Files stand here.' }));
    expect(empty).toContain('Nothing here yet');
    expect(empty).toContain('Files stand here.');
    expect(empty).toContain('<svg');
  });
});
