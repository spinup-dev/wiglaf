import { brand, type Trade } from '@app/brand';
import type { ComponentType } from 'react';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Drawn } from '../../../../contracts/protocol/drawn.ts';
import { Button } from '../button.tsx';
import { Check } from '../check.tsx';
import { Chip } from '../chip.tsx';
import { Face } from '../face.tsx';
import { Field } from '../field.tsx';
import { Menu, type MenuItem } from '../menu.tsx';
import { M } from '../metrics.ts';
import { Segments } from '../segments.tsx';
import { Switch } from '../switch.tsx';

const noop = () => undefined;
const BOSS = brand.name.toLowerCase() as Trade;
const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'board', label: 'Board' },
  { id: 'calendar', label: 'Calendar' },
];
const MENU: readonly MenuItem[] = [
  { label: 'Rename', icon: 'pencil' },
  { label: 'Share', icon: 'share' },
  { label: 'Make a copy', icon: 'copy' },
  { label: 'Delete', icon: 'trash', bad: true },
];
const GAP = { gap: M.fieldPad };
const ROW = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: M.fieldPad };

let tellButton: (state: 'ready' | 'working' | 'done') => void = noop;
const ButtonScene = () => {
  const [state, setState] = useState<'ready' | 'working' | 'done'>('ready');
  useEffect(() => {
    tellButton = setState;
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Button label="Save" state={state} onPress={() => setState('working')} />
    </View>
  );
};

let tellView: (view: 'list' | 'board' | 'calendar') => void = noop;
const ChooseScene = () => {
  const [view, setView] = useState<'list' | 'board' | 'calendar'>('list');
  const [notify, setNotify] = useState(false);
  const [paid, setPaid] = useState(false);
  const [veg, setVeg] = useState(false);
  useEffect(() => {
    tellView = setView;
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View style={GAP}>
        <Segments items={VIEWS} value={view} onChange={setView} label="View" isEqual isTracked />
        <View style={ROW}>
          <Switch label="Notify" value={notify} onChange={setNotify} />
        </View>
        <View style={ROW}>
          <Check label="Pay the florist" value={paid} onChange={setPaid} move="check" />
        </View>
        <View style={ROW}>
          <Chip label="Vegetarian" isChosen={veg} onPress={() => setVeg((v) => !v)} />
          <Chip label="No nuts" onPress={noop} />
        </View>
      </View>
    </View>
  );
};

const MenuScene = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'center' }}>
      <View style={ROW}>
        <Button label="More" icon="ellipsis" isIconOnly onPress={() => setIsOpen((v) => !v)} />
      </View>
      <Menu items={MENU} isOpen={isOpen} onClose={() => setIsOpen(false)} label="Actions" isTracked />
    </View>
  );
};

type Phase = 'initial' | 'wrong' | 'fixed' | 'valid';
let tellField: (phase: Phase) => void = noop;
const FieldWrongScene = () => {
  const [phase, setPhase] = useState<Phase>('initial');
  useEffect(() => {
    tellField = setPhase;
  }, []);
  const isGood = phase === 'fixed' || phase === 'valid';
  const error = phase === 'wrong' || phase === 'fixed' ? 'The part after the @ isn’t complete' : '';
  return (
    <View style={{ flex: 1, justifyContent: 'flex-start', alignItems: 'center' }}>
      <View style={GAP}>
        <Field
          label="Your email"
          value={isGood ? 'meera@lantern.example' : 'meera@lantern'}
          error={error}
          size="main"
          isTracked
          onChange={noop}
        />
        <Button label="Continue" kind="primary" size="main" />
      </View>
    </View>
  );
};

const FacesScene = () => (
  <View style={{ flex: 1, ...ROW, justifyContent: 'center' }}>
    <Face helper="web" state="working" />
    <Face helper="code" state="needsYou" />
    <Face helper="numbers" state="notSure" />
    <Face helper="writing" state="notLooking" />
    <Face helper="people" state="resting" />
    <Face helper={BOSS} state="here" />
  </View>
);

export const drawn: Drawn<ComponentType> = {
  moves: {
    button: {
      Scene: ButtonScene,
      play: [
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
        { at: 0, press: 'button' },
        { at: 1100, key: 'Escape' },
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
    faces: {
      Scene: FacesScene,
      play: [],
    },
  },
};
