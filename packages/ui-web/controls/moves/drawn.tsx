import { type ComponentType, useEffect, useState } from 'react';
import type { Drawn } from '../../../../contracts/protocol/drawn.ts';
import { Button } from '../button.tsx';
import { Check } from '../check.tsx';
import { Chip } from '../chip.tsx';
import { Field } from '../field.tsx';
import { Menu, type MenuItem } from '../menu.tsx';
import { Segments } from '../segments.tsx';
import { Switch } from '../switch.tsx';
import { Tip } from '../tip.tsx';
import { facesMove } from './faces.tsx';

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

const MENU_ITEMS: readonly MenuItem[] = [
  { label: 'Rename', icon: 'pencil' },
  { label: 'Share', icon: 'share' },
  { label: 'Make a copy', icon: 'copy' },
  { label: 'Delete', icon: 'trash', bad: true },
];

const MenuScene = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="flex h-full items-center justify-center">
      <div className="relative flex w-300 h-240 justify-end">
        <div data-move="trigger" className="flex h-36">
          <Button label="More" icon="ellipsis" isIconOnly onPress={() => setIsOpen((v) => !v)} />
        </div>
        <div className="absolute end-0 top-42">
          <Menu items={MENU_ITEMS} isOpen={isOpen} onClose={() => setIsOpen(false)} label="Actions" isTracked />
        </div>
      </div>
    </div>
  );
};

const TipScene = () => (
  <div className="flex h-full items-center justify-center">
    <div className="relative flex gap-8">
      <Tip text="What was said" move="tip0">
        <span data-move="btn0" className="flex">
          <Button label="What was said" icon="clock" isIconOnly />
        </span>
      </Tip>
      <Tip text="Share" move="tip1">
        <span data-move="btn1" className="flex">
          <Button label="Share" icon="share" isIconOnly />
        </span>
      </Tip>
      <Button label="More" icon="ellipsis" isIconOnly />
    </div>
  </div>
);

type FieldPhase = 'initial' | 'wrong' | 'fixed' | 'valid';
let tellField: (phase: FieldPhase) => void = () => undefined;
const FieldWrongScene = () => {
  const [phase, setPhase] = useState<FieldPhase>('initial');
  useEffect(() => {
    tellField = setPhase;
  }, []);
  const isGood = phase === 'fixed' || phase === 'valid';
  const error = phase === 'wrong' || phase === 'fixed' ? 'The part after the @ isn’t complete' : '';
  return (
    <div className="flex h-full flex-col items-center justify-start pt-36">
      <div className="relative flex w-340 flex-col gap-6">
        <Field
          label="Your email"
          value={isGood ? 'meera@lantern.example' : 'meera@lantern'}
          error={error}
          size="main"
          isTracked
          className="w-full"
        />
        <span
          aria-hidden
          data-move="bad"
          className={`pointer-events-none absolute top-38 start-14 ${isGood ? 'opacity-0' : 'opacity-100'}`}
        >
          meera@lantern
        </span>
        <span
          aria-hidden
          data-move="good"
          className={`pointer-events-none absolute top-38 start-14 ${isGood ? 'opacity-100' : 'opacity-0'}`}
        >
          meera@lantern.example
        </span>
        <Button label="Continue" kind="primary" size="main" />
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
  moves: {
    faces: facesMove,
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
    menu: {
      Scene: MenuScene,
      play: [
        { at: 0, press: 'trigger' },
        { at: 560, hover: 'item-0' },
        { at: 640, hover: 'item-1' },
        { at: 1100, key: 'Escape' },
      ],
    },
    tip: {
      Scene: TipScene,
      play: [
        { at: 0, hover: 'btn0' },
        { at: 700, hover: 'btn1' },
      ],
    },
    'field-wrong': {
      Scene: FieldWrongScene,
      play: [
        { at: 0, run: () => tellField('wrong') },
        { at: 880, run: () => tellField('fixed') },
        { at: 900, run: () => tellField('valid') },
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
