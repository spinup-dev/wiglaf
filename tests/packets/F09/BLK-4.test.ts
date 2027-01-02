// BLK-4: every item draws in all five ItemSizes (tile, card, panel, page, phone), and an
// ItemSlot says "You can't open this" with no title when access is denied, the item is missing
// or its block is off. The phone door ships the ready PhoneCard from the same CardModel.
import { describe, expect, it } from 'vitest';
import type { CardModel, ItemSize, Ref, Result } from '../../../packages/protocol/src/index.ts';
import { loadPhone, loadWeb } from './built.ts';
import { refOf } from './fakes.ts';
import {
  cardModel,
  currentBlockTag,
  deniedCard,
  markerScreens,
  mount,
  mountSettings,
  renderMarkup,
  sameWords,
  SLOT_NAMES,
} from './kit-render.ts';

const SIZES: readonly ItemSize[] = ['tile', 'card', 'panel', 'page', 'phone'];
const NO_ACCESS = "You can't open this";

const TASK_REF = refOf('tasks', 'task', 'task-1');
const DOC_REF = refOf('docs', 'doc', 'doc-1');
const CUSTOMER_REF = refOf('records', 'customer', 'rec-1');

const TITLES: Record<string, string> = {
  [TASK_REF]: 'Book the Glasshouse',
  [DOC_REF]: 'Venue brief',
  [CUSTOMER_REF]: 'Kaveri Textiles',
};
const REFS: readonly Ref[] = [TASK_REF, DOC_REF, CUSTOMER_REF];

const allowedCards = (): NonNullable<Parameters<typeof mount>[1]['cards']> =>
  Object.fromEntries(REFS.map((ref) => [ref, { ok: true as const, value: cardModel(ref, TITLES[ref] ?? 'Item') }]));

describe('BLK-4, every item draws in every size', () => {
  it('draws a CardModel in all five sizes with title, lines, action and data-size', async () => {
    const web = await loadWeb();
    const model = cardModel(TASK_REF, 'Book the Glasshouse');
    for (const size of SIZES) {
      const html = renderMarkup(<web.CardView model={model} size={size} />);
      expect(html, size).toContain('Book the Glasshouse');
      expect(html, size).toContain('First line of the card');
      expect(html, size).toContain('Open the item');
      expect(html, size).toContain(`data-size="${size}"`);
      expect(html, size).toContain('data-part="item-title"');
    }
  });

  it('draws each item type through an ItemSlot in each size from the provider cards', async () => {
    const web = await loadWeb();
    for (const ref of REFS) {
      for (const size of SIZES) {
        const html = mount(web, { cards: allowedCards() }, <web.ItemSlot ref={ref} size={size} />);
        expect(html, `${ref} ${size}`).toContain(TITLES[ref]);
        expect(html, `${ref} ${size}`).toContain(`data-size="${size}"`);
      }
    }
  });
});

describe('BLK-4, the slot closes for denied, missing or switched-off items', () => {
  it('shows the same no-access words and no title for every size and reason', async () => {
    const web = await loadWeb();
    const denied = { [TASK_REF]: deniedCard(TASK_REF) } as Record<Ref, Result<CardModel>>;
    const off = new Set(['docs', 'records', 'mail']);

    for (const size of SIZES) {
      const deniedHtml = mount(web, { cards: denied }, <web.ItemSlot ref={TASK_REF} size={size} />);
      expect(sameWords(deniedHtml, NO_ACCESS), `denied ${size}`).toBe(true);
      expect(deniedHtml, `denied title ${size}`).not.toContain('data-part="item-title"');

      const missingHtml = mount(web, {}, <web.ItemSlot ref={refOf('tasks', 'task', 'gone')} size={size} />);
      expect(sameWords(missingHtml, NO_ACCESS), `missing ${size}`).toBe(true);
      expect(missingHtml, `missing title ${size}`).not.toContain('data-part="item-title"');

      const offHtml = mount(
        web,
        { cards: allowedCards(), enabledBlocks: off },
        <web.ItemSlot ref={TASK_REF} size={size} />,
      );
      expect(sameWords(offHtml, NO_ACCESS), `off ${size}`).toBe(true);
      expect(offHtml, `off title ${size}`).not.toContain(TITLES[TASK_REF]);
    }
  });
});

describe('BLK-4, the named slots and the settings frame', () => {
  it('fills every named Slot from the screens the blocks register', async () => {
    const web = await loadWeb();
    const screens = markerScreens();
    for (const name of SLOT_NAMES) {
      const html = mount(web, { screens }, <web.Slot name={name} />);
      expect(html, name).toContain(`SLOT_${name}`);
      expect(html, name).toContain(`data-slot-marker="${name}"`);
    }
  });

  it('renders an unfilled slot without throwing or showing another slot', async () => {
    const web = await loadWeb();
    const html = mount(web, { screens: {} }, <web.Slot name="yes" />);
    expect(html).not.toContain('SLOT_');
    expect(typeof html).toBe('string');
  });

  it('lists enabled settings in settings.order and marks the active block', async () => {
    const web = await loadWeb();
    const html = mountSettings(web, { activeBlockId: 'tasks' });
    const atDocs = html.indexOf('Documents');
    const atTasks = html.indexOf('>Tasks<');
    const atRecords = html.indexOf('Records');
    expect(atDocs).toBeGreaterThan(-1);
    expect(atTasks).toBeGreaterThan(atDocs);
    expect(atRecords).toBeGreaterThan(atTasks);
    expect(html).not.toContain('>Mail<');
    expect(currentBlockTag(html, 'tasks')).toBe(true);
    expect((html.match(/aria-current="page"/g) ?? []).length).toBe(1);
  });

  it('takes a block out of the settings nav when it is switched off', async () => {
    const web = await loadWeb();
    const enabled = new Set(['tasks', 'docs', 'mail']);
    const html = mountSettings(web, { enabledBlocks: enabled });
    expect(html).toContain('Documents');
    expect(html).toContain('Tasks');
    expect(html).not.toContain('Records');
  });
});

describe('BLK-4, the ready phone card', () => {
  it('exports PhoneCard, ItemFrame, ItemSlot and Slot from the phone door', async () => {
    const phone = await loadPhone();
    for (const name of ['PhoneCard', 'ItemFrame', 'ItemSlot', 'Slot'] as const) {
      expect(typeof phone[name], name).toBe('function');
    }
  });

  it('includes the complete CardModel on the phone size', async () => {
    const web = await loadWeb();
    const model = cardModel(CUSTOMER_REF, 'Kaveri Textiles');
    const html = renderMarkup(<web.CardView model={model} size="phone" />);
    expect(html).toContain('Kaveri Textiles');
    expect(html).toContain('First line of the card');
    expect(html).toContain('Second line of the card');
    expect(html).toContain('Open the item');
    expect(html).toContain('data-size="phone"');
  });
});
