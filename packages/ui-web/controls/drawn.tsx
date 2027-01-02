import { type ComponentType, useEffect, useRef } from 'react';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { AppIcon } from './appicon.tsx';
import { Button, type ButtonProps } from './button.tsx';
import { Check } from './check.tsx';
import { Chip } from './chip.tsx';
import { Company } from './company.tsx';
import { Cursor } from './cursor.tsx';
import { Face, type FaceState } from './face.tsx';
import { Field } from './field.tsx';
import { FileTile } from './filetile.tsx';
import { Icon } from './icon.tsx';
import { Menu, type MenuItem } from './menu.tsx';
import { Person } from './person.tsx';
import { Picker } from './picker.tsx';
import { Picture } from './picture.tsx';
import { Segments } from './segments.tsx';
import { Switch } from './switch.tsx';
import { Tip } from './tip.tsx';

const SAMPLE_PICTURE =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNjgiIGhlaWdodD0iMTEyIiBwcmVzZXJ2ZUFzcGVjdFJhdGlvPSJ4TWlkWU1pZCBzbGljZSIgdmlld0JveD0iMCAwIDMyMCAxODAiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0icSIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iIzIwMzg2QiIvPjxzdG9wIG9mZnNldD0iLjciIHN0b3AtY29sb3I9IiNDOTdCNkIiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiNGNEIxODMiLz48L2xpbmVhckdyYWRpZW50PjxsaW5lYXJHcmFkaWVudCBpZD0ibCIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iI0ZGRTlCMCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI0ZGQjg0RCIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMTgwIiBmaWxsPSJ1cmwoI3EpIi8+PHBhdGggZD0iTTAgMTI4cTYwLTI2IDEzMC04dDE5MC0xMHY3MEgweiIgZmlsbD0iIzJCM0E0RSIvPjxwYXRoIGQ9Ik02MiAxNDBWOTJsOTgtNDYgOTggNDZ2NDh6IiBmaWxsPSJ1cmwoI2wpIi8+PGcgc3Ryb2tlPSIjM0EyRjJBIiBzdHJva2Utd2lkdGg9IjIuNCIgZmlsbD0ibm9uZSI+PHBhdGggZD0iTTYyIDE0MFY5Mmw5OC00NiA5OCA0NnY0OHoiLz48cGF0aCBkPSJNMTYwIDQ2djk0TTk1IDc3djYzTTEyNyA2MnY3OE0xOTMgNjJ2NzhNMjI1IDc3djYzTTYyIDkyaDE5Nk02MiAxMTZoMTk2Ii8+PC9nPjxyZWN0IHg9IjE0NiIgeT0iMTA4IiB3aWR0aD0iMjgiIGhlaWdodD0iMzIiIGZpbGw9IiM3QTRBMjIiLz48cmVjdCB5PSIxNDAiIHdpZHRoPSIzMjAiIGhlaWdodD0iNDAiIGZpbGw9IiMxODI2MUYiLz48cGF0aCBkPSJNNjIgMTQ2aDE5NmwyMiAzNEg0MHoiIGZpbGw9IiNGRkM3NjYiIG9wYWNpdHk9Ii4yOCIvPjxnIGZpbGw9IiMxMzIwMTkiPjxjaXJjbGUgY3g9IjM2IiBjeT0iMTMyIiByPSIyMiIvPjxjaXJjbGUgY3g9IjE2IiBjeT0iMTQwIiByPSIyMCIvPjxjaXJjbGUgY3g9IjI5MCIgY3k9IjEzMCIgcj0iMjQiLz48Y2lyY2xlIGN4PSIzMTIiIGN5PSIxNDIiIHI9IjE4Ii8+PC9nPjxnIGZpbGw9IiNGRkU2QTgiPjxjaXJjbGUgY3g9Ijg0IiBjeT0iMTAwIiByPSIyLjQiLz48Y2lyY2xlIGN4PSIxMTIiIGN5PSIxMDQiIHI9IjIuNCIvPjxjaXJjbGUgY3g9IjE0MiIgY3k9IjEwMCIgcj0iMi40Ii8+PGNpcmNsZSBjeD0iMTc4IiBjeT0iMTAwIiByPSIyLjQiLz48Y2lyY2xlIGN4PSIyMDgiIGN5PSIxMDQiIHI9IjIuNCIvPjxjaXJjbGUgY3g9IjIzOCIgY3k9IjEwMCIgcj0iMi40Ii8+PC9nPjwvc3ZnPg==';

const inStates = (name: string, props: ButtonProps): Record<string, ComponentType> => ({
  [`${name}.rest`]: () => <Button {...props} />,
  [`${name}.disabled`]: () => <Button {...props} isDisabled />,
});
const inAll = (name: string, props: ButtonProps) => ({
  ...inStates(name, props),
  [`${name}.working`]: () => <Button {...props} state="working" />,
});

const SEGMENT_ITEMS = [
  { id: 'now', label: 'Now' },
  { id: 'next', label: 'Up next' },
  { id: 'done', label: 'Done' },
] as const;

const SegmentsFocus = () => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, []);
  return (
    <div ref={ref} className="contents">
      <Segments items={SEGMENT_ITEMS} value="now" label="Views" />
    </div>
  );
};

const PICKER_ITEMS = [
  { id: 'daily', label: 'Every day at 7:30 AM' },
  { id: 'weekdays', label: 'Weekdays at 7:30 AM' },
  { id: 'off', label: 'Off' },
] as const;

const MENU_ITEMS: readonly MenuItem[] = [
  { label: 'Rename', icon: 'pencil' },
  { label: 'Share', icon: 'share' },
  { label: 'Make a copy', icon: 'copy' },
  { label: 'Delete', icon: 'trash', bad: true },
];

const FieldFocus = () => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector('input');
    if (!el) return;
    const collapse = () => el.setSelectionRange(el.value.length, el.value.length);
    el.addEventListener('focus', collapse);
    return () => el.removeEventListener('focus', collapse);
  }, []);
  return (
    <div ref={ref} className="flex">
      <Field label="Your email" value="meera@" />
    </div>
  );
};

const FACE_ICONS = ['house', 'list-checks', 'library', 'users', 'calendar', 'search', 'plus', 'mic'] as const;
const STRONG_ICONS = ['house', 'list-checks', 'library', 'users'] as const;

const FaceStateView = (state: FaceState) => () => <Face state={state} />;
const FaceTrade = (trade: 'wiglaf' | 'web' | 'code' | 'numbers' | 'writing' | 'people') => () => (
  <Face trade={trade} size={64} tile={false} />
);

export const drawn: Drawn<ComponentType> = {
  parts: {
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
      'press.rest': () => <Chip label="Make it shorter" onPress={() => undefined} />,
      'press.disabled': () => <Chip label="Make it shorter" onPress={() => undefined} isDisabled />,
      'press.chosen': () => <Chip label="Make it shorter" onPress={() => undefined} isChosen />,
    },
    Segments: {
      rest: () => <Segments items={SEGMENT_ITEMS} value="now" label="Views" />,
      focus: SegmentsFocus,
      disabled: () => <Segments items={SEGMENT_ITEMS} value="now" label="Views" isDisabled />,
    },
    Field: {
      empty: () => (
        <Field label="Your email" value="" placeholder="name@company.com" hint="We write only about sign-ins" />
      ),
      filled: () => <Field label="Your email" value="meera@lantern.example" />,
      focus: FieldFocus,
      wrong: () => <Field label="Your email" value="meera@lantern" error="The part after the @ isn’t complete" />,
      disabled: () => <Field label="Your email" value="meera@lantern.example" isDisabled />,
      'main.filled': () => <Field label="Your email" value="meera@lantern.example" size="main" />,
    },
    Picker: {
      closed: () => <Picker label="Schedule" items={PICKER_ITEMS} value="weekdays" />,
      open: () => <Picker label="Schedule" items={PICKER_ITEMS} value="weekdays" isOpen />,
      disabled: () => <Picker label="Schedule" items={PICKER_ITEMS} value="weekdays" isDisabled />,
    },
    Switch: {
      on: () => <Switch label="Notify" value />,
      off: () => <Switch label="Notify" value={false} />,
      disabled: () => <Switch label="Notify" value={false} isDisabled />,
    },
    Check: {
      on: () => <Check label="Task" value />,
      off: () => <Check label="Task" value={false} />,
      focus: () => <Check label="Task" value={false} />,
      disabled: () => <Check label="Task" value isDisabled />,
    },
    Menu: {
      open: () => <Menu items={MENU_ITEMS} label="Actions" />,
      'open.hover': () => <Menu items={MENU_ITEMS} label="Actions" highlightedIndex={1} />,
    },
    Tip: {
      in: () => <Tip text="What was said" />,
    },
    Face: {
      here: FaceStateView('here'),
      working: FaceStateView('working'),
      needsYou: FaceStateView('needsYou'),
      notSure: FaceStateView('notSure'),
      notLooking: FaceStateView('notLooking'),
      resting: FaceStateView('resting'),
      'wiglaf.here': FaceTrade('wiglaf'),
      'web.here': FaceTrade('web'),
      'code.here': FaceTrade('code'),
      'numbers.here': FaceTrade('numbers'),
      'writing.here': FaceTrade('writing'),
      'people.here': FaceTrade('people'),
      'small.here': () => <Face state="here" size={28} />,
    },
    Person: {
      rest: () => <Person name="Meera" tone={1} />,
      away: () => <Person name="Meera" tone={1} state="away" />,
      typing: () => <Person name="Meera" tone={1} state="typing" />,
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
      known: () => <AppIcon service="gmail" />,
      unknown: () => <AppIcon service="mystery" />,
    },
    Icon: {
      rest: () => (
        <span className="flex shrink-0 gap-14 text-ink-quiet">
          {FACE_ICONS.map((name) => (
            <Icon key={name} name={name} size={18} />
          ))}
        </span>
      ),
      'strong.rest': () => (
        <span className="flex shrink-0 gap-14 text-ink">
          {STRONG_ICONS.map((name) => (
            <Icon key={name} name={name} size={18} />
          ))}
        </span>
      ),
    },
    Picture: {
      loading: () => <Picture source={SAMPLE_PICTURE} alt="" state="loading" />,
      shown: () => <Picture source={SAMPLE_PICTURE} alt="" state="shown" />,
      failed: () => <Picture source={SAMPLE_PICTURE} alt="" failedLabel="It didn’t open" state="failed" />,
    },
    Cursor: {
      moving: () => <Cursor name="Scout" hue="sky" />,
      resting: () => <Cursor name="Scout" hue="sky" state="resting" />,
    },
  },
};
