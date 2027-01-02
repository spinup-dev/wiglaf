// Three people with the same computer's page open. Maya has control, Arjun watches, and Lina opens the page while Maya is in control, or just
// after she hands it back. computer.ts, HandFrame: "While someone has control, only they get pictures". So what was told to Maya reaches
// neither of the others: not as it happens, not in what a device gets that catches up, and not after a resume from an old place.
import { describe, expect, it } from 'vitest';
import type {
  ActorKey,
  HandId,
  ServerEvent,
  TakeoverId,
  TakeoverState,
  TaskId,
  UserId,
} from '../../../../packages/protocol/src/index.ts';
import type { Device } from '../device.ts';
import { ARJUN, MAYA, NOW, World, WS } from '../world.ts';
import { tellOnly } from './addressed.ts';

const LINA = 'user-lina' as UserId;
const handId = 'hand-1' as HandId;
const HAND: ActorKey = ['hand', WS, handId];
/** It stands in everything that's Maya's alone. */
const MARK = 'only-for-maya';

class Page {
  readonly world = new World();
  readonly actor = this.world.actor(HAND);
  /** What was told to Maya, in order. */
  readonly hers: ServerEvent[] = [];
  /** All that each of them was sent, over all their lines. */
  private readonly before = new Map<Device, ServerEvent[]>();

  constructor() {
    for (const who of [MAYA, ARJUN, LINA]) this.world.lets(who, HAND);
  }
  open(who: UserId, lastSeq?: number): Promise<Device> {
    return this.world.open({ to: HAND, who, ...(lastSeq === undefined ? {} : { lastSeq }) });
  }
  async comesBackFrom(device: Device, lastSeq: number): Promise<void> {
    this.before.set(device, this.all(device));
    device.line.cut();
    device.events.splice(0);
    device.lastSeq = lastSeq;
    device.comesBack();
    await this.world.settle();
  }
  all(device: Device): ServerEvent[] {
    return [...(this.before.get(device) ?? []), ...device.heard];
  }
  control(state: TakeoverState): void {
    const takeoverId = 'takeover-1' as TakeoverId;
    this.actor.happens({ type: 'takeover_changed', takeoverId, handId, state, by: MAYA, expiresAt: NOW + 60_000 });
  }
  /** A picture, what stands in the terminal, and a signal, which a device that's behind would get later. */
  async showsMaya(): Promise<void> {
    const n = this.hers.length;
    const picture = { n, at: NOW, width: 1280, height: 800, data: `${MARK} ${n}` };
    const told: ServerEvent[] = [
      { type: 'hand_frame', handId, frame: { kind: 'picture', picture } },
      { type: 'hand_terminal', handId, tab: 'You', at: n, text: `${MARK} ${n}` },
      { type: 'hand_signal', handId, signal: { kind: 'answer', sdp: `${MARK} ${n}` } },
    ];
    for (const event of told) tellOnly(this.world.door, HAND, event, { user: MAYA });
    this.hers.push(...told);
    await this.world.settle();
  }
  /** Something for everyone: one that's stored, and a piece of text. */
  async showsAll(n: number): Promise<void> {
    this.actor.happens({ type: 'task_updated', taskId: `task-${n}` as TaskId, status: 'working' });
    this.actor.writes(`for all ${n}. `);
    await this.world.settle();
  }
}

const isHers = (event: ServerEvent): boolean => JSON.stringify(event).includes(MARK);
/** Nothing of Maya's ever came to them, and they have all that was for everyone. */
const expectOnlyShared = (page: Page, device: Device, who: string): void => {
  expect(page.all(device).filter(isHers), `what ${who} got of Maya's`).toEqual([]);
  expectShared(page, device, who);
};
const expectShared = (page: Page, device: Device, who: string): void => {
  expect(device.faults, who).toEqual([]);
  expect(device.events, who).toEqual(page.actor.rows);
  expect(device.textOf(), who).toBe(page.actor.textOf());
};

/** What Arjun's device does while Maya has control, and what it does once she has handed back. */
const watchers: [string, (page: Page, arjun: Device) => void, (page: Page, arjun: Device) => unknown][] = [
  ['reads everything at once', () => undefined, () => undefined],
  [
    'stops reading, and catches up later',
    (page, arjun) => {
      arjun.line.readAt(0);
      for (let n = 0; n < 70; n += 1) page.actor.writes('x'.repeat(1024));
    },
    (_, arjun) => arjun.line.readAt(Number.POSITIVE_INFINITY),
  ],
  [
    'loses its line, and comes back from an old place',
    (_, arjun) => arjun.line.cut(),
    (page, arjun) => page.comesBackFrom(arjun, 0),
  ],
  ['asks again from an old place on the same line', () => undefined, (_, arjun) => arjun.goesBackTo(0)],
];

/** Lina's device is late: it asks for everything from the start, and the rows are still being read while Maya is shown more. */
const joinsLate = async (page: Page): Promise<Device> => {
  const held = page.actor.holdReads('after');
  const lina = await page.open(LINA, 0);
  await page.showsMaya();
  held.letGo();
  await page.world.settle();
  await page.showsMaya();
  return lina;
};

describe.each(watchers)('three people, and Arjun’s device %s', (_, during, afterwards) => {
  it.each(['while Maya has control', 'just after she hands it back'])('Lina opens the page %s', async (when) => {
    const page = new Page();
    const [maya, arjun] = [await page.open(MAYA, 0), await page.open(ARJUN, 0)];
    await page.showsAll(1);
    page.control('active');
    await page.showsMaya();
    during(page, arjun);
    await page.showsMaya();
    const early = when.startsWith('while') ? await joinsLate(page) : undefined;
    page.control('released');
    // The last picture was under way when she handed back.
    const lina = early ?? (await joinsLate(page));

    await afterwards(page, arjun);
    await page.world.advance(1000);
    lina.goesBackTo(0);
    await page.world.settle();
    await page.showsAll(2);
    await page.world.advance(1000);

    expect(page.all(maya).filter(isHers)).toEqual(page.hers);
    expectShared(page, maya, 'Maya');
    expectOnlyShared(page, arjun, 'Arjun');
    expectOnlyShared(page, lina, 'Lina');
  });
});
