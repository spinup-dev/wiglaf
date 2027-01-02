// BLK-4: each item draws in all its sizes, and says "You can't open this" without a title to someone without access, or when it
// isn't there. For each item and size, the phone card included.
import { describe, expect, it } from 'vitest';
import type { CardModel, ItemSize, ReadState, Ref, ScreenAction } from '../../../packages/protocol/src/index.ts';
import type { ProviderProps } from './built.ts';
import { CARDS, type Drawer, TASK, textOf, webDrawer, wordsOf } from './draw.ts';
import { OTHER_WS, person } from './fakes.ts';
import { phoneDrawer } from './phone.ts';
import { sampleBlocks } from './sample.ts';
import { fill, openWorld } from './world.ts';

const CLOSED = "You can't open this";
const WEB: ItemSize[] = ['tile', 'card', 'panel', 'page'];
/** Each size with the door that draws it. Opening the phone's takes a few seconds, once. */
const SIZES: [ItemSize, () => Promise<Drawer>][] = [
  ...WEB.map((size): [ItemSize, () => Promise<Drawer>] => [size, webDrawer]),
  ['phone', phoneDrawer],
];
const given = (state: ReadState<CardModel>): Partial<ProviderProps> => ({ useCard: () => state });
const gone: ReadState<CardModel> = { state: 'failed', error: { code: 'NOT_FOUND' } };

describe('BLK-4, the card that the server gives', () => {
  it.each(['tasks', 'docs', 'records'] as const)('%s: to who may see it, and to nobody else', async (id) => {
    const world = await openWorld();
    const ref: Ref = (await fill(world, 'Lantern'))[id];
    expect(await world.host.card(person(), ref)).toMatchObject({
      ok: true,
      value: { ref, title: expect.stringContaining('Lantern') },
    });

    const elsewhere = await world.host.card(person({ workspaceId: OTHER_WS }), ref);
    const missing = await world.host.card(person(), `${ref}-gone` as Ref);
    world.land.access.hidden.add(ref);
    const hidden = await world.host.card(person(), ref);
    for (const answer of [elsewhere, missing, hidden]) {
      expect(answer).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
      expect(JSON.stringify(answer)).not.toContain('Lantern');
    }
  });

  it.each(['item://nobody/thing/1', 'item://tasks/nothing/task-1', 'item://mail/mail/1'] as const)(
    '%s, which no block draws, is not there',
    async (ref) => {
      const world = await openWorld();
      await fill(world, 'Lantern');
      expect(await world.host.card(person(), ref)).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
    },
  );
});

describe.each(SIZES)('BLK-4, as a %s', (size, open) => {
  it('each item shows its title, its lines, its state and its buttons', async () => {
    const draw = await open();
    for (const card of CARDS) {
      const text = textOf(draw.item(card.ref, size));
      for (const words of wordsOf(card)) expect(text).toContain(words);
      expect(text).not.toContain(CLOSED);
    }
  });

  it("is the block's own drawing where it has one for this size, and the plain card where it hasn't", async () => {
    const draw = await open();
    const Own = ({ card }: { card: CardModel }) => `OWN ${card.title}`;
    const other: ItemSize = size === 'card' ? 'tile' : 'card';
    const withOwn = (at: ItemSize) => ({ screens: { tasks: { pages: {}, items: { task: { [at]: Own } } } } });
    expect(textOf(draw.item(TASK.ref, size, withOwn(size)))).toContain(`OWN ${TASK.title}`);
    const plain = textOf(draw.item(TASK.ref, size, withOwn(other)));
    expect(plain).not.toContain('OWN');
    expect(plain).toContain(TASK.title);
  });

  it('is closed without access, when it is not there and when its block is off, and looks the same each time', async () => {
    const draw = await open();
    const Own = () => 'OWN';
    const screens = { tasks: { pages: {}, items: { task: { [size]: Own } } } };
    const blocks = sampleBlocks([]).filter(({ id }) => id !== 'tasks');
    const ways: Partial<ProviderProps>[] = [
      given({ state: 'not_allowed' }),
      given(gone),
      // It was there a moment ago, and then access was taken away.
      given({ ...gone, value: TASK }),
      { blocks },
    ].map((way) => ({ screens, ...way }));
    const drawn = ways.map((way) => draw.item(TASK.ref, size, way));
    for (const markup of drawn) {
      expect(textOf(markup)).toContain(CLOSED);
      for (const words of [...wordsOf(TASK), 'OWN', 'task-1']) expect(markup).not.toContain(words);
    }
    expect(new Set(drawn).size).toBe(1);
  });

  it('says nothing of it while it loads, neither a title nor that it is closed', async () => {
    const text = textOf((await open()).item(TASK.ref, size, given({ state: 'loading' })));
    expect(text).not.toContain(CLOSED);
    expect(text).not.toContain(TASK.title);
  });

  it("says it's closed in the language of whoever reads", async () => {
    const draw = await open();
    const reader = { language: 'hi', timeZone: 'Asia/Kolkata' };
    const text = textOf(draw.item(TASK.ref, size, { ...given(gone), reader }));
    expect(text).toMatch(/\p{Script=Devanagari}/u);
    expect(text).not.toContain(CLOSED);
  });
});

describe('BLK-4, the ready phone card', () => {
  it('is all that a block has to write for its item', async () => {
    const draw = await phoneDrawer();
    const screens = { tasks: { pages: {}, items: { task: { phone: draw.PhoneCard } } } };
    const text = textOf(draw.item(TASK.ref, 'phone', { screens }));
    for (const words of wordsOf(TASK)) expect(text).toContain(words);
  });

  it('does what its button says when it is pressed', async () => {
    const draw = await phoneDrawer();
    const acts: ScreenAction[] = [];
    const markup = draw.item(TASK.ref, 'phone', { act: (action) => void acts.push(action) });
    draw.press(markup, 'Open the task');
    expect(acts).toEqual([{ kind: 'open', ref: TASK.ref }]);
  });
});

describe.each([
  ['web', webDrawer],
  ['phone', phoneDrawer],
] as const)('BLK-4, a place that another block fills, on the %s', (_on, open) => {
  const Told = (props: object) => `TOLD ${JSON.stringify(props)}`;
  const screens = { tasks: { pages: {}, items: {}, slots: { yes: Told, steps: Told } } };

  it('is drawn by the block that fills it, with what stands beside the name', async () => {
    const text = textOf((await open()).slot('steps', { taskId: 'task-1' }, { screens }));
    expect(text).toBe('TOLD {"taskId":"task-1"}');
  });

  it("the yes card's place takes an approvalId and nothing else", async () => {
    const beside = { approvalId: 'approval-1', title: 'Nothing to see here', yesLabel: 'Go on' };
    expect(textOf((await open()).slot('yes', beside, { screens }))).toBe('TOLD {"approvalId":"approval-1"}');
  });

  it('is empty when nobody fills it', async () => {
    expect(textOf((await open()).slot('composer', {}, { screens }))).toBe('');
  });
});
