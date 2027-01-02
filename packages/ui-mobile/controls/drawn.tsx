import { brand, type Trade } from '@app/brand';
import type { ComponentType } from 'react';
import { View } from 'react-native';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { AppIcon } from './app-icon.tsx';
import { Button, type ButtonProps } from './button.tsx';
import { Check } from './check.tsx';
import { Chip } from './chip.tsx';
import { Company } from './company.tsx';
import { Cursor } from './cursor.tsx';
import { Face } from './face.tsx';
import { Field } from './field.tsx';
import { FileTile } from './file-tile.tsx';
import { Icon, type IconName } from './icon.tsx';
import { Menu, type MenuItem } from './menu.tsx';
import { M } from './metrics.ts';
import { Person } from './person.tsx';
import { Picker } from './picker.tsx';
import { Picture } from './picture.tsx';
import { Segments } from './segments.tsx';
import { Switch } from './switch.tsx';
import { useTone } from './tokens.ts';

const noop = () => undefined;

const box = (child: ComponentType) => {
  const C = child;
  return () => (
    <View style={{ padding: M.contentPad }}>
      <C />
    </View>
  );
};

const inStates = (name: string, props: ButtonProps): Record<string, ComponentType> => ({
  [`${name}.rest`]: box(() => <Button {...props} />),
  [`${name}.disabled`]: box(() => <Button {...props} isDisabled />),
});
const inAll = (name: string, props: ButtonProps) => ({
  ...inStates(name, props),
  [`${name}.working`]: box(() => <Button {...props} state="working" />),
});

const ITEMS = [
  { id: 'now', label: 'Now' },
  { id: 'next', label: 'Next' },
  { id: 'done', label: 'Done' },
];
const PICK = [
  { id: 'daily', label: 'Every day at 7:30 AM' },
  { id: 'weekdays', label: 'Weekdays at 7:30 AM' },
  { id: 'off', label: 'Off' },
];
const MENU: readonly MenuItem[] = [
  { label: 'Rename', icon: 'pencil' },
  { label: 'Share', icon: 'share' },
  { label: 'Make a copy', icon: 'copy' },
  { label: 'Delete', icon: 'trash', bad: true },
];

const Photo = () => {
  const t = useTone();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="${t['sky-tint']}"/></svg>`;
  return <Picture source={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt="A photo" state="shown" />;
};

const IconRow = ({ strong }: { strong?: boolean }) => {
  const t = useTone();
  const names: IconName[] = strong
    ? ['house', 'list-checks', 'library', 'users']
    : ['house', 'list-checks', 'library', 'users', 'calendar', 'search', 'plus', 'mic'];
  return (
    <View style={{ flexDirection: 'row', gap: M.fieldPad }}>
      {names.map((name) => (
        <Icon key={name} name={name} size={M.iconLg} color={strong ? t.ink : t['ink-quiet']} />
      ))}
    </View>
  );
};

const BOSS = brand.name.toLowerCase() as Trade;

const BigFace = ({ helper }: { helper: Trade }) => <Face helper={helper} size={M.faceBig} tile={false} />;

export const drawn: Drawn<ComponentType> = {
  parts: {
    Button: {
      ...inAll('plain', { label: 'Edit', onPress: noop }),
      ...inAll('primary', { label: 'New task', kind: 'primary', onPress: noop }),
      ...inAll('yes', { label: 'Send to 3 people', kind: 'yes', size: 'main', onPress: noop }),
      ...inStates('icon', { label: 'Share', icon: 'share', isIconOnly: true, onPress: noop }),
      ...inStates('bare', { label: 'More', icon: 'ellipsis', isIconOnly: true, kind: 'bare', onPress: noop }),
    },
    Chip: {
      'label.rest': box(() => <Chip label="Draft" />),
      'hue.rest': box(() => <Chip label="Working" hue="mint" dot />),
      'press.rest': box(() => <Chip label="Make it shorter" onPress={noop} />),
      'press.disabled': box(() => <Chip label="Make it shorter" onPress={noop} isDisabled />),
      'press.chosen': box(() => <Chip label="Make it shorter" onPress={noop} isChosen />),
    },
    Segments: {
      rest: box(() => <Segments items={ITEMS} value="now" onChange={noop} />),
      disabled: box(() => <Segments items={ITEMS} value="now" onChange={noop} isDisabled />),
    },
    Field: {
      empty: box(() => (
        <Field
          label="Your email"
          value=""
          onChange={noop}
          placeholder="name@company.com"
          hint="We write only about sign-ins"
        />
      )),
      filled: box(() => <Field label="Your email" value="meera@lantern.example" onChange={noop} />),
      'main.filled': box(() => <Field label="Your email" value="meera@lantern.example" onChange={noop} />),
      wrong: box(() => (
        <Field label="Your email" value="meera@lantern" onChange={noop} error="The part after the @ isn’t complete" />
      )),
      disabled: box(() => <Field label="Your email" value="meera@lantern.example" onChange={noop} isDisabled />),
    },
    Picker: {
      closed: box(() => <Picker label="When" items={PICK} value="weekdays" />),
      open: box(() => <Picker label="When" items={PICK} value="weekdays" isOpen />),
      disabled: box(() => <Picker label="When" items={PICK} value="weekdays" isDisabled />),
    },
    Switch: {
      on: box(() => <Switch label="Notify" value onChange={noop} />),
      off: box(() => <Switch label="Notify" value={false} onChange={noop} />),
      disabled: box(() => <Switch label="Notify" value={false} onChange={noop} isDisabled />),
    },
    Check: {
      on: box(() => <Check label="Task" value onChange={noop} />),
      off: box(() => <Check label="Task" value={false} onChange={noop} />),
      disabled: box(() => <Check label="Task" value onChange={noop} isDisabled />),
    },
    Menu: {
      open: box(() => <Menu items={MENU} isOpen label="Actions" />),
      closed: box(() => <Menu items={MENU} isOpen={false} label="Actions" />),
    },
    Face: {
      here: box(() => <Face helper="web" />),
      working: box(() => <Face helper="web" state="working" />),
      needsYou: box(() => <Face helper="web" state="needsYou" />),
      notSure: box(() => <Face helper="web" state="notSure" />),
      notLooking: box(() => <Face helper="web" state="notLooking" />),
      resting: box(() => <Face helper="web" state="resting" />),
      'small.here': box(() => <Face helper="web" size={M.faceSmall} />),
      [`${BOSS}.here`]: box(() => <BigFace helper={BOSS} />),
      'web.here': box(() => <BigFace helper="web" />),
      'code.here': box(() => <BigFace helper="code" />),
      'numbers.here': box(() => <BigFace helper="numbers" />),
      'writing.here': box(() => <BigFace helper="writing" />),
      'people.here': box(() => <BigFace helper="people" />),
    },
    Person: {
      rest: box(() => <Person name="Meera" color={1} />),
      away: box(() => <Person name="Meera" color={1} state="away" />),
      typing: box(() => <Person name="Meera" color={1} state="typing" />),
      'color2.rest': box(() => <Person name="Dev" color={2} />),
      'color3.rest': box(() => <Person name="Leela" color={3} />),
      'color4.rest': box(() => <Person name="Kabir" color={4} />),
      'color5.rest': box(() => <Person name="Ria" color={5} />),
    },
    Company: {
      rest: box(() => <Company name="Lantern" />),
      'big.rest': box(() => <Company name="Records" big />),
    },
    FileTile: {
      'doc.rest': box(() => <FileTile kind="doc" />),
      'sheet.rest': box(() => <FileTile kind="sheet" />),
      'slides.rest': box(() => <FileTile kind="slides" />),
      'app.rest': box(() => <FileTile kind="app" />),
      'board.rest': box(() => <FileTile kind="board" />),
      'film.rest': box(() => <FileTile kind="film" />),
    },
    AppIcon: {
      known: box(() => <AppIcon label="Gmail" />),
      unknown: box(() => <AppIcon label="Unknown app" />),
    },
    Icon: {
      rest: box(() => <IconRow />),
      'strong.rest': box(() => <IconRow strong />),
    },
    Picture: {
      loading: box(() => <Picture source="" alt="A photo" state="loading" />),
      shown: box(() => <Photo />),
      failed: box(() => <Picture source="bad://photo" alt="A photo" state="failed" failedText="It didn’t open" />),
    },
    Cursor: {
      moving: box(() => <Cursor name="Scout" hue="sky" state="moving" />),
      resting: box(() => <Cursor name="Scout" hue="sky" state="resting" />),
    },
  },
};
