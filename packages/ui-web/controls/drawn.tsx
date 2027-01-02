import { brand } from '@app/brand';
import { type ComponentType, useEffect, useRef } from 'react';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { AppIcon } from './app-icon.tsx';
import { Button, type ButtonProps } from './button.tsx';
import { Check } from './check.tsx';
import { Chip } from './chip.tsx';
import { Company } from './company.tsx';
import { Cursor } from './cursor.tsx';
import { controlMoves } from './drawn-moves.tsx';
import { MENU, SAMPLE_ICON, SAMPLE_PHOTO } from './drawn-samples.ts';
import { Face, type FaceProps } from './face.tsx';
import { Field, type FieldProps } from './field.tsx';
import { FileTile } from './file-tile.tsx';
import { Icon, type IconProps } from './icon.tsx';
import { Menu } from './menu.tsx';
import { Person } from './person.tsx';
import { Picker, type PickerProps } from './picker.tsx';
import { Picture } from './picture.tsx';
import { Segments, type SegmentsProps } from './segments.tsx';
import { Switch } from './switch.tsx';
import { Tip } from './tip.tsx';

const nothing = () => undefined;
const inStates = (name: string, props: ButtonProps): Record<string, ComponentType> => ({
  [`${name}.rest`]: () => <Button {...props} />,
  [`${name}.disabled`]: () => <Button {...props} isDisabled />,
});
const inAll = (name: string, props: ButtonProps) => ({
  ...inStates(name, props),
  [`${name}.working`]: () => <Button {...props} state="working" />,
});
const Views = (props: Partial<SegmentsProps>) => (
  <Segments
    label="Tasks"
    value="now"
    items={[
      { id: 'now', label: 'Now' },
      { id: 'next', label: 'Up next' },
      { id: 'done', label: 'Done' },
    ]}
    {...props}
  />
);
const Mail = (props: Omit<FieldProps, 'label' | 'kind' | 'lines'>) => <Field label="Your email" {...props} />;
/** Coming with Tab picks all the words of a field. In the drawing somebody is writing, so the caret stands behind them. */
const Writing = () => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const field = box.current?.querySelector('input');
    const toEnd = () => field?.setSelectionRange(field.value.length, field.value.length);
    field?.addEventListener('focus', toEnd);
    return () => field?.removeEventListener('focus', toEnd);
  }, []);
  return (
    <div ref={box} className="flex shrink-0">
      <Mail value="meera@" />
    </div>
  );
};
const When = (props: Partial<PickerProps>) => (
  <Picker
    label="When it runs"
    value="weekdays"
    items={[
      { id: 'daily', label: 'Every day at 7:30 AM' },
      { id: 'weekdays', label: 'Weekdays at 7:30 AM' },
      { id: 'off', label: 'Off' },
    ]}
    {...props}
  />
);
const scout = (props: Omit<FaceProps, 'trade'>) => () => <Face trade="web" {...props} />;
const alone = (trade: FaceProps['trade']) => () => <Face trade={trade} size={64} tile={false} />;
const signs = (names: IconProps['name'][], color: string) => () => (
  <div className={`flex shrink-0 gap-14 ${color}`}>
    {names.map((name) => (
      <Icon key={name} name={name} size={18} />
    ))}
  </div>
);
const photo = (state: 'loading' | 'shown' | 'failed') => () => (
  <Picture source={SAMPLE_PHOTO} alt="The glass house at night" failedLabel="It didn’t open" state={state} />
);

/** The middle of a menu of four is between two lines, so a pointer there would say nothing. This one stands on Share. */
const OverShare = () => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const share = box.current?.querySelectorAll('[role=menuitem]')[1];
    share?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  }, []);
  return (
    <div ref={box} className="pointer-events-none flex shrink-0">
      <Menu items={MENU} label="More for this file" />
    </div>
  );
};
/** The first view has the keyboard, so the next Tab stands on Up next, as drawn. */
const OnFirst = () => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.querySelector('button')?.focus(), []);
  return (
    <div ref={box} className="flex shrink-0">
      <Views />
    </div>
  );
};

const pressed: Drawn<ComponentType>['parts'] = {
  Button: {
    ...inAll('plain', { label: 'Edit' }),
    ...inAll('primary', { label: 'New task', kind: 'primary' }),
    ...inAll('yes', { label: 'Send to 3 people', kind: 'yes', size: 'main' }),
    ...inStates('icon', { label: 'Share', icon: 'share', isIconOnly: true }),
    ...inStates('bare', { label: 'More', icon: 'ellipsis', isIconOnly: true, kind: 'bare' }),
  },
  Chip: {
    'label.rest': () => <Chip label="Draft" />,
    'hue.rest': () => <Chip label="Working" hue="mint" dot />,
    'press.rest': () => <Chip label="Make it shorter" onPress={nothing} />,
    'press.disabled': () => <Chip label="Make it shorter" onPress={nothing} isDisabled />,
    'press.chosen': () => <Chip label="Make it shorter" onPress={nothing} isChosen />,
  },
  Segments: {
    rest: () => <Views />,
    focus: OnFirst,
    disabled: () => <Views isDisabled />,
  },
  Switch: {
    on: () => <Switch label="Live screens" value />,
    off: () => <Switch label="Live screens" value={false} />,
    disabled: () => <Switch label="Live screens" value={false} isDisabled />,
  },
  Check: {
    on: () => <Check label="Pay the florist" value />,
    off: () => <Check label="Pay the florist" value={false} />,
    focus: () => <Check label="Pay the florist" value={false} />,
    disabled: () => <Check label="Pay the florist" value isDisabled />,
  },
  Menu: {
    open: () => <Menu items={MENU} label="More for this file" />,
    'open.hover': OverShare,
  },
  Tip: {
    in: () => <Tip text="What was said" />,
  },
};
const filledIn: Drawn<ComponentType>['parts'] = {
  Field: {
    empty: () => <Mail value="" placeholder="name@company.com" hint="We write only about sign-ins" />,
    filled: () => <Mail value="meera@lantern.example" />,
    focus: Writing,
    wrong: () => <Mail value="meera@lantern" error="The part after the @ isn’t complete" />,
    disabled: () => <Mail value="meera@lantern.example" isDisabled />,
    'main.filled': () => <Mail value="meera@lantern.example" size="main" />,
  },
  Picker: {
    closed: () => <When />,
    // Its list lies over the page, so the room for it is the page's.
    open: () => (
      <div className="flex h-167 shrink-0 items-start">
        <When isOpen />
      </div>
    ),
    disabled: () => <When isDisabled />,
  },
};
const looked: Drawn<ComponentType>['parts'] = {
  Face: {
    here: scout({ state: 'here' }),
    working: scout({ state: 'working' }),
    needsYou: scout({ state: 'needsYou' }),
    notSure: scout({ state: 'notSure' }),
    notLooking: scout({ state: 'notLooking' }),
    resting: scout({ state: 'resting' }),
    [`${brand.written}.here`]: alone('main'),
    'web.here': alone('web'),
    'code.here': alone('code'),
    'numbers.here': alone('numbers'),
    'writing.here': alone('writing'),
    'people.here': alone('people'),
    'small.here': scout({ size: 28 }),
  },
  Person: {
    rest: () => (
      <span className="flex shrink-0">
        <Person name="Meera" tone={1} />
      </span>
    ),
    away: () => <Person name="Meera" tone={1} state="away" label="Meera, away" />,
    typing: () => <Person name="Meera" tone={1} state="typing" label="Meera is writing" />,
    'color2.rest': () => <Person name="Dev" tone={2} />,
    'color3.rest': () => <Person name="Lina" tone={3} />,
    'color4.rest': () => <Person name="Kabir" tone={4} />,
    'color5.rest': () => <Person name="Rhea" tone={5} />,
  },
  Company: {
    rest: () => <Company name="Lantern" />,
    'big.rest': () => <Company name="Ridgeway" big />,
  },
  FileTile: {
    'doc.rest': () => <FileTile kind="doc" />,
    'sheet.rest': () => <FileTile kind="sheet" />,
    'slides.rest': () => <FileTile kind="slides" />,
    'app.rest': () => <FileTile kind="app" />,
    'board.rest': () => <FileTile kind="board" />,
    'film.rest': () => <FileTile kind="film" />,
  },
  AppIcon: {
    known: () => <AppIcon service="mail" icon={SAMPLE_ICON} />,
    unknown: () => <AppIcon service="something-new" />,
  },
  Icon: {
    rest: signs(['house', 'list-checks', 'library', 'users', 'calendar', 'search', 'plus', 'mic'], 'text-ink-quiet'),
    'strong.rest': signs(['house', 'list-checks', 'library', 'users'], 'text-ink'),
  },
  Picture: {
    loading: photo('loading'),
    shown: photo('shown'),
    failed: photo('failed'),
  },
  Cursor: {
    moving: () => <Cursor name="Scout" hue="sky" />,
    resting: () => <Cursor name="Scout" hue="sky" state="resting" />,
  },
};
export const drawn: Drawn<ComponentType> = {
  parts: { ...pressed, ...filledIn, ...looked },
  moves: controlMoves,
};
