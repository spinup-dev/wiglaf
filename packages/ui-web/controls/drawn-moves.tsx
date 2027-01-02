import { type ComponentType, useEffect, useRef, useState } from 'react';
import type { DrawnMove } from '../../../contracts/protocol/drawn.ts';
import { Button, type ButtonProps } from './button.tsx';
import { Check } from './check.tsx';
import { Chip } from './chip.tsx';
import { MENU } from './drawn-samples.ts';
import { Face, type FaceProps } from './face.tsx';
import { Field } from './field.tsx';
import { Menu } from './menu.tsx';
import { Segments } from './segments.tsx';
import { Switch } from './switch.tsx';
import { Tip } from './tip.tsx';

const MIDDLE = 'flex h-full items-center justify-center';
/** News from the server, which a scene takes in as its own state. */
const news = <T,>(first: T) => {
  const wire = { tell: (_: T): void => undefined };
  const useNews = () => {
    const [state, setState] = useState(first);
    useEffect(() => {
      wire.tell = setState;
    }, []);
    return [state, setState] as const;
  };
  return { useNews, tell: (next: T) => () => wire.tell(next) };
};

const FACES: readonly (Pick<FaceProps, 'trade' | 'state' | 'mood'> & { at: string; says: string })[] = [
  { at: 'a', trade: 'web', state: 'working', says: 'Working' },
  { at: 'b', trade: 'wiglaf', state: 'needsYou', says: 'Needs you' },
  { at: 'c', trade: 'numbers', state: 'notSure', says: 'Not sure' },
  { at: 'd', trade: 'code', state: 'notLooking', says: 'Can’t see' },
  { at: 'e', trade: 'writing', state: 'here', mood: 'smile', says: 'Done' },
  { at: 'f', trade: 'people', state: 'resting', says: 'Resting' },
];
const life = news(false);
const FacesScene = () => {
  const [isLive] = life.useNews();
  return (
    <div className={`${MIDDLE} gap-22`}>
      {FACES.map(({ at, says, ...face }) => (
        <div key={at} className="flex flex-col items-center gap-12">
          <span data-move={`fig-${at}`} className="flex size-88">
            {isLive ? <Face {...face} size={88} move={`${at}-`} /> : null}
          </span>
          <span className="leading-140 text-small">{says}</span>
        </div>
      ))}
    </div>
  );
};

const work = news<NonNullable<ButtonProps['state']>>('ready');
const ButtonScene = () => {
  const [state, setState] = work.useNews();
  return (
    <div className={MIDDLE}>
      <Button label="Save" state={state} onPress={() => setState('working')} />
    </div>
  );
};

const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'board', label: 'Board' },
  { id: 'calendar', label: 'Calendar' },
] as const;
const shown = news<(typeof VIEWS)[number]['id']>('list');
const ChooseScene = () => {
  const [view, setView] = shown.useNews();
  const [isTold, setIsTold] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [isGreen, setIsGreen] = useState(false);
  return (
    <div className={MIDDLE}>
      <div className="flex w-340 flex-col gap-30">
        <div className="flex w-300">
          <Segments items={VIEWS} value={view} onChange={setView} label="Show tasks as" isEqual />
        </div>
        <div className="flex items-center gap-12 text-row">
          <span className="min-w-0 flex-1 font-normal leading-140">Tell me when a task is done</span>
          <Switch label="Tell me when a task is done" value={isTold} onChange={setIsTold} />
        </div>
        <div className="flex items-center gap-12 text-row">
          <Check label="Pay the florist" value={isPaid} onChange={setIsPaid} />
          <span
            data-move="task"
            className={`font-normal leading-140 transition-colors time-press ease-press ${isPaid ? 'text-ink-quiet' : 'text-ink'}`}
          >
            Pay the florist
          </span>
        </div>
        <div className="flex gap-8">
          <Chip label="Vegetarian" isChosen={isGreen} onPress={() => setIsGreen(!isGreen)} move="chip" />
          <Chip label="No nuts" isChosen={false} onPress={() => undefined} />
        </div>
      </div>
    </div>
  );
};

const MenuScene = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className={MIDDLE}>
      <div className="relative flex h-240 w-300 justify-end">
        <Button label="More" icon="ellipsis" isIconOnly onPress={() => setIsOpen(!isOpen)} />
        <Menu
          items={MENU}
          label="More for this file"
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          className="absolute end-0 top-42 w-210"
          move="menu"
        />
      </div>
    </div>
  );
};

const TipScene = () => (
  <div className={`${MIDDLE} gap-8`}>
    <Tip text="What was said" move="tip0">
      <span data-move="sign0">
        <Button label="What was said" icon="clock" isIconOnly />
      </span>
    </Tip>
    <Tip text="Share" move="tip1">
      <span data-move="sign1">
        <Button label="Share" icon="share" isIconOnly />
      </span>
    </Tip>
  </div>
);

const mail = news({ value: 'meera@lantern', isWrong: false });
const FieldScene = () => {
  const [{ value, isWrong }] = mail.useNews();
  return (
    <div className="flex h-full justify-center pt-36">
      {/* Carries the name of what it says now, so the check sees when the words change. */}
      <div data-move={value.includes('.') ? 'good' : 'bad'} className="flex w-340 flex-col">
        <Field
          label="Your email"
          value={value}
          size="main"
          className="w-340"
          {...(isWrong ? { error: 'The part after the @ isn’t complete' } : {})}
        />
        <div className="mt-12 flex flex-col">
          <Button label="Continue" kind="primary" size="main" />
        </div>
      </div>
    </div>
  );
};

const STOPS = [
  { ring: 'ring-a', label: 'Compare' },
  { ring: 'ring-b', label: 'Later' },
  { ring: 'ring-c', label: 'Ask Quill' },
] as const;
/** Each stop is marked while the browser gives it a ring, and not a moment longer. */
const KeyboardScene = () => {
  const row = useRef<HTMLDivElement>(null);
  const [ringed, setRinged] = useState(-1);
  useEffect(() => {
    const look = () =>
      setRinged([...(row.current?.children ?? [])].findIndex((stop) => stop.querySelector(':focus-visible')));
    document.addEventListener('focusin', look);
    return () => document.removeEventListener('focusin', look);
  }, []);
  return (
    <div ref={row} className={`${MIDDLE} gap-12`}>
      {STOPS.map(({ ring, label }, index) => (
        <span key={ring} data-move={ringed === index ? ring : undefined}>
          <Button label={label} />
        </span>
      ))}
    </div>
  );
};

export const controlMoves: Record<string, DrawnMove<ComponentType>> = {
  faces: { Scene: FacesScene, play: [{ at: 0, run: life.tell(true) }] },
  button: {
    Scene: ButtonScene,
    play: [
      { at: -320, hover: 'button' },
      { at: 0, press: 'button' },
      { at: 1000, run: work.tell('done') },
      { at: 2100, run: work.tell('ready') },
    ],
  },
  choose: {
    Scene: ChooseScene,
    play: [
      // Not by a press: the pointer above it would already give its words another color.
      { at: 0, run: shown.tell('board') },
      { at: 400, press: 'switch' },
      { at: 800, press: 'check' },
      { at: 1000, press: 'chip' },
    ],
  },
  menu: {
    Scene: MenuScene,
    play: [
      { at: 0, press: 'button' },
      { at: 560, hover: 'line0' },
      { at: 640, hover: 'line1' },
      { at: 1100, key: 'Escape' },
    ],
  },
  tip: {
    Scene: TipScene,
    play: [
      { at: 0, hover: 'sign0' },
      { at: 700, hover: 'sign1' },
    ],
  },
  'field-wrong': {
    Scene: FieldScene,
    play: [
      { at: 0, run: mail.tell({ value: 'meera@lantern', isWrong: true }) },
      { at: 880, run: mail.tell({ value: 'meera@lantern.example', isWrong: true }) },
      { at: 900, run: mail.tell({ value: 'meera@lantern.example', isWrong: false }) },
    ],
  },
  'keyboard-focus': {
    Scene: KeyboardScene,
    play: [
      { at: 200, key: 'Tab' },
      { at: 500, key: 'Tab' },
      { at: 800, key: 'Tab' },
    ],
  },
};
