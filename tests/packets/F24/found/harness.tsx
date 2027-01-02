// The page that the tests of this folder open. It shows a part of the phone kit as its drawn.tsx holds it out, or with any
// props a test names. What a part calls is written down in `calls`.
import { type ComponentType, createElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Drawn } from '../../../../contracts/protocol/drawn.ts';
import './harness.css';
import { heard, settings } from './phone/settings.ts';

type Kit = Record<string, ComponentType<Record<string, unknown>>>;
const KIT = '../../../../packages/ui-mobile/controls';
const doors = import.meta.glob<Kit>('../../../../packages/ui-mobile/controls/index.ts');
const drawings = import.meta.glob<{ drawn: Drawn<ComponentType> }>('../../../../packages/ui-mobile/controls/drawn.tsx');

const room = document.getElementById('room') as HTMLElement;
document.documentElement.dir = settings.isRTL ? 'rtl' : 'ltr';
document.documentElement.className = settings.scheme;
room.className = settings.room;
const root = createRoot(room);
const calls: [string, ...unknown[]][] = [];
let isHeld = false;

const settle = async (): Promise<void> => {
  for (let i = 0; i < 3; i += 1) await new Promise(requestAnimationFrame);
  await document.fonts.ready;
};
const show = async (what: ReactNode): Promise<void> => {
  root.render(what);
  await settle();
};
/** A prop that names a call becomes one. With `hold`, what it's told is kept and comes back as its value, as a page does. */
const told = (part: ComponentType<Record<string, unknown>>, props: Record<string, unknown>): ReactNode => {
  const wire = ([name, value]: [string, unknown]): [string, unknown] => {
    if (value !== 'call') return [name, value];
    const tell = (...given: unknown[]) => {
      calls.push([name, ...given]);
      if (isHeld && name === 'onChange') void show(told(part, { ...props, value: given[0] }));
    };
    return [name, tell];
  };
  return createElement(part, Object.fromEntries(Object.entries(props).map(wire)));
};
const kit = async (): Promise<Kit> => (await doors[`${KIT}/index.ts`]?.()) ?? {};

const phone = {
  heard,
  calls,
  names: async () => Object.keys(await kit()),
  drawn: async (name: string, state: string): Promise<boolean> => {
    const States = (await drawings[`${KIT}/drawn.tsx`]?.())?.drawn.parts?.[name];
    const rest = state.replace(/(pressed|focus)$/, 'rest');
    const Part =
      States?.[state] ?? States?.[rest] ?? (/^focus$/.test(state) ? Object.values(States ?? {})[0] : undefined);
    if (Part) await show(createElement(Part, { key: state }));
    return Boolean(Part);
  },
  part: async (name: string, props: Record<string, unknown>, hold = false): Promise<void> => {
    isHeld = hold;
    const Part = (await kit())[name];
    if (!Part) throw new Error(`The phone kit has no ${name}`);
    await show(told(Part, props));
  },
};
declare global {
  interface Window {
    phone: typeof phone;
  }
}
window.phone = phone;
