// The page that the picture check opens. It finds every drawn.tsx by itself, so nobody adds a line here.
import type { ComponentType, ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Drawn, DrawnMove } from '../../../contracts/protocol/drawn.ts';
import './stage.css';

type File = { drawn: Drawn<ComponentType> };
const files = import.meta.glob<File>([
  '../../../{packages,apps}/**/drawn.tsx',
  '../../packets/*/drawn/drawn.tsx',
  '!**/{mobile,phone,ui-mobile,node_modules}/**',
]);
const all = Promise.all(Object.values(files).map(async (load) => (await load()).drawn));
const find = async <T,>(pick: (drawn: Drawn<ComponentType>) => T | undefined): Promise<T | undefined> =>
  (await all).map(pick).find((found) => found !== undefined);

const ACTED = /(^|\.)(hover|pressed|focus)$/;
/** 'yes.hover' is made from 'yes.rest', by a real pointer. Without a rest, from the first state of that kind. */
const restOf = (states: Record<string, ComponentType>, state: string): ComponentType | undefined => {
  if (states[state]) return states[state];
  if (!ACTED.test(state)) return undefined;
  const kind = state.replace(ACTED, '');
  const same = Object.keys(states).filter((name) => (kind ? name.startsWith(`${kind}.`) : true));
  return states[same.find((name) => /(^|\.)rest$/.test(name)) ?? same[0] ?? ''];
};

const top = document.getElementById('stage') as HTMLElement;
let root: Root | undefined;
let move: DrawnMove<ComponentType> | undefined;
/** Lets React work. No timer: the movement check holds those. */
const turn = (): Promise<unknown> =>
  new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = done;
    port2.postMessage(0);
  });
const show = async (into: HTMLElement, what: ReactNode): Promise<void> => {
  root?.unmount();
  root = createRoot(into);
  root.render(what);
  for (let i = 0; i < 3; i += 1) await turn();
  await document.fonts.ready;
};

const stage = {
  theme: (theme: 'dark' | 'light') => {
    document.documentElement.dataset.theme = theme;
  },
  /** False when no package holds it out yet. */
  part: async (name: string, state: string): Promise<boolean> => {
    const states = await find((drawn) => drawn.parts?.[name]);
    const Part = states && restOf(states, state);
    if (!Part) return false;
    top.replaceChildren();
    const room = Object.assign(document.createElement('div'), { id: 'room' });
    room.style.cssText = 'display:flex;align-items:flex-start;padding:60px';
    top.append(room);
    await show(room, <Part />);
    return true;
  },
  /** The frame is the mockup's own left bar, with an empty place for the page. */
  screen: async (id: string, frame: string): Promise<boolean> => {
    const Page = await find((drawn) => drawn.screens?.[id]);
    if (!Page) return false;
    top.innerHTML = frame;
    await show(top.querySelector<HTMLElement>('#page') ?? top, <Page />);
    return true;
  },
  move: async (id: string, [width, height]: [number, number]): Promise<object[] | undefined> => {
    move = await find((drawn) => drawn.moves?.[id]);
    if (!move) return undefined;
    top.replaceChildren();
    const scene = document.createElement('div');
    scene.dataset.scene = id;
    scene.style.cssText = `position:relative;overflow:hidden;width:${width}px;height:${height}px`;
    top.append(scene);
    await show(scene, <move.Scene />);
    return move.play.map((step) => ('run' in step ? { at: step.at, run: true } : step));
  },
  run: (index: number) => {
    const step = move?.play[index];
    if (step && 'run' in step) step.run();
  },
};
declare global {
  interface Window {
    stage: typeof stage;
  }
}
window.stage = stage;
