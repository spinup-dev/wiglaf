// The phone's dialog: who has the keyboard, what a screen reader calls things, and a small phone.
import { expect, it } from 'vitest';
import { classesOf, heard, sizeIn, styleOf, textOf } from './read.ts';
import { type Host, Stage } from './stage.ts';

const DONE = 600;
/** The narrowest phone: an iPhone SE, or any iPhone mini with the larger display. */
const NARROWEST = 320;

/** The dialog of MOVE-dialog, with its two buttons: Keep it, the safe one, and Delete. */
const opened = async (): Promise<Stage> => {
  const stage = await Stage.with();
  const button = (stage.file('drawn-parts.tsx') as { ActionButton: (props: object) => unknown }).ActionButton;
  const actions = ['Keep it', 'Delete'].map((label) => button({ label, className: '', textClass: '' }));
  const props = { title: 'Delete “Seating ideas”?', withBackdrop: true, actions, onClose: () => undefined };
  return stage.show('dialog.tsx', 'Dialog', { ...props, isOpen: true }).pass(DONE);
};

it('takes the focus when it opens, and not for the page behind it', async () => {
  const stage = await opened();
  const taken = stage.focused.map((on) => (on as { host?: Host }).host ?? on) as Host[];
  const isAuto = stage.hosts.some((host) => host.props.autoFocus === true || host.props.hasTVPreferredFocus === true);
  expect(taken.length > 0 || isAuto, 'nothing in the dialog was given the focus').toBe(true);
  expect(taken.map((host) => host.props.testID)).not.toContain('dialog-dim');
});

it('gives each thing that can be pressed a name', async () => {
  const stage = await opened();
  const isHidden = ({ props }: Host): boolean =>
    props.accessible === false ||
    props.accessibilityElementsHidden === true ||
    props.importantForAccessibility === 'no-hide-descendants' ||
    props['aria-hidden'] === true;
  const pressed = stage.hosts.filter((host) => host.type === 'Pressable' && !isHidden(host));
  const nameless = pressed.filter(
    (host) => !host.props.accessibilityLabel && !host.props['aria-label'] && !textOf(host),
  );
  expect(nameless.map((host) => `${String(host.props.testID)} ${heard(host)}`)).toEqual([]);
});

it('fits on the narrowest phone', async () => {
  const box = (await opened()).the('dialog');
  const canGiveWay = classesOf(box).some((one) => /^max-w-/.test(one)) || styleOf(box).maxWidth !== undefined;
  expect(canGiveWay || (sizeIn(box, 'w') ?? 0) <= NARROWEST, classesOf(box).join(' ')).toBe(true);
});
