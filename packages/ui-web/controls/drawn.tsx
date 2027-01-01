import { type ComponentType, useEffect, useState } from 'react';
import type { Drawn } from '../../../contracts/protocol/drawn.ts';
import { Button, type ButtonProps } from './button.tsx';

const inStates = (name: string, props: ButtonProps): Record<string, ComponentType> => ({
  [`${name}.rest`]: () => <Button {...props} />,
  [`${name}.disabled`]: () => <Button {...props} isDisabled />,
});
const inAll = (name: string, props: ButtonProps) => ({
  ...inStates(name, props),
  [`${name}.working`]: () => <Button {...props} state="working" />,
});
let tell: (state: 'ready' | 'working' | 'done') => void = () => undefined;
const Scene = () => {
  const [state, setState] = useState<'ready' | 'working' | 'done'>('ready');
  useEffect(() => {
    tell = setState;
  }, []);
  return (
    <div className="flex h-full items-center justify-center">
      <Button label="Save" state={state} onPress={() => setState('working')} />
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
  },
  moves: {
    button: {
      Scene,
      play: [
        { at: -320, hover: 'button' },
        { at: 0, press: 'button' },
        { at: 1000, run: () => tell('done') },
        { at: 2100, run: () => tell('ready') },
      ],
    },
  },
};
