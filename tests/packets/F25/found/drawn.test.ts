// What drawn.tsx shows the picture check, and what each drawn state has that its drawing hasn't.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { ROOT } from './load.ts';
import { classesOf, nameOf } from './read.ts';
import { pressHeight } from './room.ts';
import { Stage } from './stage.ts';
import { everyState } from './states.ts';

type Part = { name: string; states: string[]; builtBy?: { phone?: string } };

it('can be loaded, with a picture of every state and every movement', async () => {
  const { parts } = JSON.parse(readFileSync(join(ROOT, 'design/parts.json'), 'utf8')) as { parts: Part[] };
  const stage = await Stage.with();
  const { drawn } = stage.file('drawn.tsx') as { drawn: { parts: Record<string, object>; moves: object } };
  // The check moves the finger and the focus itself (contracts/protocol/drawn.ts), and a phone has no hover.
  const isByHand = (state: string): boolean => /(hover|pressed|focus)$/.test(state);
  const missing = parts
    .filter((part) => part.builtBy?.phone === 'F25')
    .flatMap(({ name, states }) => {
      const has = Object.keys(drawn.parts[name] ?? {}).map((state) => state.split('.').at(-1));
      return states.filter((state) => !isByHand(state) && !has.includes(state)).map((state) => `${name} ${state}`);
    });
  expect(missing).toEqual([]);
  expect(Object.keys(drawn.moves).sort()).toEqual(['dialog', 'limit', 'rows', 'toast', 'waiting']);
});

it('draws the ring only around what has the focus', async () => {
  const ringed = (await everyState())
    .filter(({ state }) => !state.endsWith('focus'))
    .flatMap(({ part, state, stage }) =>
      stage.hosts
        .filter((host) => classesOf(host).includes('focus-ring'))
        .map((host) => `${part} ${state}: ${nameOf(host)}`),
    )
    // The drawing of the open dialog has its ring: the safe button has the keyboard.
    .filter((one) => one !== 'Dialog open: Keep it');
  expect(ringed).toEqual([]);
});

it('gives everything that is pressed 44 points of height', async () => {
  const low = (await everyState()).flatMap(({ part, state, stage }) =>
    stage.hosts
      .filter((host) => host.type === 'Pressable' && host.props.onPress && pressHeight(host) < 44)
      .map((host) => `${part} ${state}: ${nameOf(host)} is ${pressHeight(host)} high`),
  );
  expect(low).toEqual([]);
});

it('stands a helper on the lower edge of its tile, in the middle', async () => {
  const states = await everyState();
  const { stage } = states.find(({ part, state }) => part === 'Row' && state === 'rest') as (typeof states)[number];
  const tile = classesOf(stage.the('helper-tile'));
  // The drawing is a row with items-end and justify-center. A box of React Native is a column until flex-row says so.
  const wanted = tile.includes('flex-row') ? ['items-end', 'justify-center'] : ['items-center', 'justify-end'];
  expect(tile).toEqual(expect.arrayContaining(wanted));
});
