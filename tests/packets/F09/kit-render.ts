// Server-side rendering helpers for the web door. The packet tests stay in Node (no DOM):
// renderToStaticMarkup proves the frames, slots and settings draw the right words and markers.
// The pixel-perfect comparison against the mockups is BLK-7.spec.ts in a real browser.
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CardModel, Result, SlotName } from '../../../packages/protocol/src/index.ts';
import type { BlockKitProviderProps, BlockKitWeb } from './built.ts';
import { makeProbes, sampleBlocks } from './sample.ts';

export const SLOT_NAMES = ['composer', 'yes', 'working', 'steps', 'chat_panel', 'plain_today'] as const satisfies readonly SlotName[];

export const renderMarkup = (node: ReactNode): string => renderToStaticMarkup(node);

export const cardModel = (ref: CardModel['ref'], title: string): CardModel => ({
  ref,
  title,
  lines: ['First line of the card', 'Second line of the card'],
  state: { words: 'Working', tone: 'working' },
  buttons: [{ label: 'Open the item', action: { kind: 'open', ref } }],
});

export const deniedCard = (ref: CardModel['ref']): Result<CardModel> => ({
  ok: false,
  error: { code: 'NOT_FOUND', detail: ref },
});

const blocks = sampleBlocks(makeProbes());

/** A screens map that fills every named slot with a marker the test can look for. */
export const markerScreens = (): BlockKitProviderProps['screens'] => {
  const slots = Object.fromEntries(
    SLOT_NAMES.map((name) => [
      name,
      () => createElement('div', { 'data-slot-marker': name }, `SLOT_${name}`),
    ]),
  ) as BlockKitProviderProps['screens'][string]['slots'];
  return { sample: { pages: {}, items: {}, slots } };
};

export interface MountOptions {
  cards?: BlockKitProviderProps['cards'];
  enabledBlocks?: ReadonlySet<string>;
  screens?: BlockKitProviderProps['screens'];
  activeBlockId?: string;
}

/** Renders children inside the real BlockKitProvider with the sample blocks. */
export const mount = (web: BlockKitWeb, options: MountOptions, children: ReactNode): string =>
  renderToStaticMarkup(
    createElement(
      web.BlockKitProvider,
      {
        blocks,
        screens: options.screens ?? {},
        ...(options.enabledBlocks ? { enabledBlocks: options.enabledBlocks } : {}),
        ...(options.cards ? { cards: options.cards } : {}),
      },
      children,
    ),
  );

/** The settings frame on its own, inside the provider. */
export const mountSettings = (web: BlockKitWeb, options: MountOptions): string =>
  mount(
    web,
    options,
    createElement(web.SettingsFrame, {
      ...(options.activeBlockId ? { activeBlockId: options.activeBlockId } : {}),
    }),
  );

/** True when the opening tag carrying data-block="<id>" also marks the current page. */
export const currentBlockTag = (html: string, blockId: string): boolean => {
  const tag = new RegExp(`<[a-zA-Z0-9]+[^>]*data-block="${blockId}"[^>]*>`).exec(html)?.[0] ?? '';
  return tag.includes('aria-current="page"') || tag.includes('data-active="true"');
};

/** The mockup sets a typographic apostrophe; the SPEC quotes a straight one. Compare words only. */
export const sameWords = (html: string, expected: string): boolean =>
  html.replace(/[’‘]/g, "'").includes(expected);
