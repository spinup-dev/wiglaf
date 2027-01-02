// Draws the kit to text, without a browser, and reads back what a person would read.
import { createElement, type FunctionComponent, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { CardModel, ItemSize, ReadState, Ref, SlotName } from '../../../packages/protocol/src/index.ts';
import { loadWeb, type PhoneDoor, type ProviderProps, type WebDoor } from './built.ts';
import { sampleBlocks } from './sample.ts';

export const READER = { language: 'en', timeZone: 'Asia/Kolkata' };
export const TASK: CardModel = {
  ref: 'item://tasks/task/task-1',
  title: 'Book the Glasshouse',
  lines: ['Three halls compared', 'Kiran holds Friday'],
  state: { words: 'Waits for you', tone: 'needs_you' },
  buttons: [{ label: 'Open the task', action: { kind: 'open', ref: 'item://tasks/task/task-1' } }],
};
/** One card for each item of the sample. */
export const CARDS: readonly CardModel[] = [
  TASK,
  { ...TASK, ref: 'item://docs/doc/doc-1', title: 'Plan for the venue' },
  { ...TASK, ref: 'item://records/customer/customer-1', title: 'Kaveri Textiles' },
];
/** All that a card says. None of it may show when the card is closed. */
export const wordsOf = ({ title, lines, state, buttons }: CardModel): string[] => [
  title,
  ...lines,
  ...(state ? [state.words] : []),
  ...buttons.map(({ label }) => label),
];

/** What's between the tags, with the typographic sign made plain. */
export const textOf = (markup: string): string =>
  markup
    .replace(/<(style|script)[\s\S]*?<\/\1>|<[^>]*>/g, ' ')
    .replace(/&#x27;|&#39;|’/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** The same three functions for the web and for the phone. React comes in, because the phone's bundle brings its own. */
export const drawer = (
  react: { createElement: typeof createElement; renderToStaticMarkup(what: ReactNode): string },
  kit: Pick<WebDoor & PhoneDoor, 'BlockKitProvider' | 'ItemSlot' | 'Slot'>,
) => {
  const inside = (what: ReactNode, given: Partial<ProviderProps> = {}): string => {
    const around: ProviderProps = {
      blocks: sampleBlocks([]),
      screens: {},
      reader: READER,
      useCard: (ref): ReadState<CardModel> => {
        const value = CARDS.find((card) => card.ref === ref);
        return value ? { state: 'ready', value, at: 0 } : { state: 'failed', error: { code: 'NOT_FOUND' } };
      },
      act: () => undefined,
      ...given,
    };
    return react.renderToStaticMarkup(react.createElement<ProviderProps>(kit.BlockKitProvider, around, what));
  };
  // `ref` is an ordinary prop here, which React's own types don't expect of createElement.
  const Item = kit.ItemSlot as unknown as FunctionComponent<object>;
  return {
    inside,
    item: (ref: Ref, size: ItemSize, given?: Partial<ProviderProps>) =>
      inside(react.createElement(Item, { ref, size } as object), given),
    slot: (name: SlotName, beside: object, given?: Partial<ProviderProps>) =>
      inside(react.createElement(kit.Slot, { ...beside, name }), given),
  };
};
export type Drawer = ReturnType<typeof drawer>;

export const webDrawer = async () => {
  const kit = await loadWeb();
  const draw = drawer({ createElement, renderToStaticMarkup }, kit);
  const settings = (open: string, page: ReactNode, given?: Partial<ProviderProps>) =>
    draw.inside(createElement(kit.SettingsFrame, { open }, page), given);
  return { ...draw, settings };
};
