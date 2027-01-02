import { type ComponentType, useEffect, useRef, useState } from 'react';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { Button, type ButtonProps } from './button.tsx';
import { Check } from './check.tsx';
import { Chip } from './chip.tsx';
import { Segments } from './segments.tsx';
import { Switch } from './switch.tsx';

const inStates = (name: string, props: ButtonProps): Record<string, ComponentType> => ({
  [`${name}.rest`]: () => <Button {...props} />,
  [`${name}.disabled`]: () => <Button {...props} isDisabled />,
});
const inAll = (name: string, props: ButtonProps) => ({
  ...inStates(name, props),
  [`${name}.working`]: () => <Button {...props} state="working" />,
});

let tellButton: (state: 'ready' | 'working' | 'done') => void = () => undefined;
const ButtonScene = () => {
  const [state, setState] = useState<'ready' | 'working' | 'done'>('ready');
  useEffect(() => {
    tellButton = setState;
  }, []);
  return (
    <div className="flex h-full items-center justify-center">
      <Button label="Save" state={state} onPress={() => setState('working')} />
    </div>
  );
};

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

const CHOOSE_VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'board', label: 'Board' },
  { id: 'calendar', label: 'Calendar' },
] as const;

let tellView: (view: 'list' | 'board' | 'calendar') => void = () => undefined;
const ChooseScene = () => {
  const [view, setView] = useState<'list' | 'board' | 'calendar'>('list');
  const [notify, setNotify] = useState(false);
  const [paid, setPaid] = useState(false);
  const [veg, setVeg] = useState(false);
  useEffect(() => {
    tellView = setView;
  }, []);
  return (
    <div className="flex h-full items-center justify-center">
      <div className="flex w-340 flex-col gap-30">
        <div className="w-300">
          <Segments items={CHOOSE_VIEWS} value={view} onChange={setView} label="View" isEqual isTracked />
        </div>
        <div className="flex items-center gap-12">
          <span className="min-w-0 flex-1 text-row leading-140">Tell me when a task is done</span>
          <Switch label="Tell me when a task is done" value={notify} onChange={setNotify} move="switch" />
        </div>
        <div className="flex items-center gap-12">
          <Check label="Pay the florist" value={paid} onChange={setPaid} move="check" />
          <span
            data-move="task"
            className={`text-row leading-140 transition-colors time-press ease-press ${
              paid ? 'text-ink-quiet' : 'text-ink'
            }`}
          >
            Pay the florist
          </span>
        </div>
        <div className="flex gap-8">
          <Chip label="Vegetarian" isChosen={veg} onPress={() => setVeg((v) => !v)} move="chip" />
          <Chip label="No nuts" onPress={() => undefined} />
        </div>
      </div>
    </div>
  );
};

const FOCUS_LABELS = [
  { ring: 'ring-a', label: 'Compare' },
  { ring: 'ring-b', label: 'Later' },
  { ring: 'ring-c', label: 'Ask Quill' },
] as const;

const KeyboardFocusScene = () => {
  const [focused, setFocused] = useState<string | null>(null);
  return (
    <div className="flex h-full items-center justify-center">
      <div className="flex gap-12">
        {FOCUS_LABELS.map(({ ring, label }) => (
          <fieldset
            key={ring}
            className="relative flex border-0 p-0 m-0"
            onFocus={() => setFocused(ring)}
            onBlur={() => setFocused((prev) => (prev === ring ? null : prev))}
          >
            <Button label={label} />
            <span
              aria-hidden
              data-move={ring}
              className={`pointer-events-none absolute inset-0 rounded-button focus-ring ${
                focused === ring ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </fieldset>
        ))}
      </div>
    </div>
  );
};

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
  },
  moves: {
    button: {
      Scene: ButtonScene,
      play: [
        { at: -320, hover: 'button' },
        { at: 0, press: 'button' },
        { at: 1000, run: () => tellButton('done') },
        { at: 2100, run: () => tellButton('ready') },
      ],
    },
    choose: {
      Scene: ChooseScene,
      play: [
        { at: 0, run: () => tellView('board') },
        { at: 400, press: 'switch' },
        { at: 800, press: 'check' },
        { at: 1000, press: 'chip' },
      ],
    },
    'keyboard-focus': {
      Scene: KeyboardFocusScene,
      play: [
        { at: 200, key: 'Tab' },
        { at: 500, key: 'Tab' },
        { at: 800, key: 'Tab' },
      ],
    },
  },
};
