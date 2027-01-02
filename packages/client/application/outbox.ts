import type { ActorKey, CommandAnswer, ErrorCode, Millis, StoredEvent } from '../../protocol/src/index.ts';
import { failed, type Refusal } from '../domain/answer.ts';
import type { KeptMessage, Keyed } from '../domain/kept.ts';
import type { DeviceClock } from '../domain/ports.ts';
import { againAt } from '../domain/retry.ts';
import { A_MOMENT, isTooLate, type Way, wayOf } from '../domain/way.ts';
import type { LineState } from './actor-line.ts';
import type { ShelfKeep } from './keep.ts';
import { Lost } from './lost.ts';

type Needs = {
  clock: DeviceClock;
  shelf: ShelfKeep;
  /** Brings it there and gives the answer. Rejects with Lost when none came. */
  carry(message: Keyed, on?: ActorKey): Promise<CommandAnswer>;
  state(): LineState;
  /** Something nobody waits for any more was refused. */
  refused(why: Refusal): void;
  changed(): void;
};
/** One thing that a person pressed, and that the server hasn't answered yet. */
type Item = {
  kept: KeptMessage;
  readonly way: Way;
  /** It's on its way at this moment. */
  isOut: boolean;
  /** It's written down, so it may go. */
  isReady: boolean;
  /** Whoever pressed it, if they're still here. Another tab, or this one before it was closed, has nobody to tell. */
  readonly tell: ((answer: CommandAnswer) => void) | null;
};
/** What a screen can show of it. */
export type Waiting = {
  readonly key: string;
  readonly message: Keyed;
  readonly pressedAt: Millis;
  readonly refused?: Refusal;
};
const SOON: Millis = 2000;

/** What goes to the server and has to arrive once. Messages and changes go in one row, in the order they were pressed. */
export class Outbox {
  readonly #needs: Needs;
  #items: Item[] = [];
  #last = 0;
  /** After a break, or when one had to wait, each goes only after the answer to the one before it. */
  #isOneByOne = false;
  #isAdopting = false;
  #holdUntil: Millis = 0;
  #isOver = false;
  #whenEmpty: (() => void)[] = [];

  constructor(needs: Needs) {
    this.#needs = needs;
  }
  waiting(): readonly Waiting[] {
    return this.#row(true).map(({ kept: { message, pressedAt, refused } }) => ({
      key: message.idempotencyKey,
      message,
      pressedAt,
      ...(refused && { refused }),
    }));
  }
  #row(withRefused = false): Item[] {
    return this.#items
      .filter(({ way, kept }) => way === 'row' && (withRefused || !kept.refused))
      .sort((a, b) => a.kept.n - b.kept.n);
  }

  press(message: Keyed, on?: ActorKey): Promise<CommandAnswer> {
    if (this.#isOver) return Promise.resolve(failed('PROVIDER_DOWN'));
    const way = wayOf(message);
    const state = this.#needs.state();
    if (way === 'now' && state === 'offline') return Promise.resolve(failed('PROVIDER_DOWN'));
    const pressedAt = this.#needs.clock.now();
    this.#last = Math.max(pressedAt, this.#last + 1);
    const goesNow = state === 'online' && !this.#isOneByOne && !this.#isAdopting;
    const kept = { n: this.#last, message, on, pressedAt, ...(goesNow && { sentAt: pressedAt }) };
    return new Promise((tell) => {
      const item: Item = { kept, way, isOut: false, isReady: way === 'now', tell };
      this.#items.push(item);
      if (way === 'row') void this.#writeDown(item);
      this.#pump();
      this.#needs.changed();
    });
  }
  async #writeDown(item: Item): Promise<void> {
    await this.#needs.shelf.putMessage(item.kept);
    item.isReady = true;
    this.#pump();
  }
  /** Takes away one that was refused, once the person has seen it. */
  forget(key: string): void {
    const item = this.#items.find(({ kept }) => kept.refused && kept.message.idempotencyKey === key);
    if (item) this.#remove(item);
  }

  became(state: LineState): void {
    if (state === 'online') void this.#comeBack();
    else if (state === 'offline') this.#giveUp();
    if (state !== 'online') this.#checkEmpty();
  }
  /** What was meant for this moment and never went out doesn't go later either. */
  #giveUp(): void {
    for (const item of this.#items)
      if (item.way === 'now' && item.kept.sentAt === undefined) this.#settle(item, failed('PROVIDER_DOWN'));
  }
  /** What a closed tab left behind goes too, each in its place. */
  async #comeBack(): Promise<void> {
    this.#isAdopting = true;
    this.#isOneByOne = true;
    this.#pump();
    await this.adopt();
    this.#isAdopting = false;
    this.#pump();
  }
  async adopt(): Promise<void> {
    const left = await this.#needs.shelf.messages();
    if (this.#isOver) return;
    const known = new Set(this.#items.map(({ kept }) => kept.message.idempotencyKey));
    const found = left.filter(({ message }) => !known.has(message.idempotencyKey) && wayOf(message) === 'row');
    this.#items.push(...found.map((kept): Item => ({ kept, way: 'row', isOut: false, isReady: true, tell: null })));
    this.#last = Math.max(this.#last, ...left.map(({ n }) => n));
    if (found.length > 0) this.#needs.changed();
  }

  /** Sends whatever may go now. */
  #pump(): void {
    if (this.#isOver || this.#needs.state() !== 'online') return;
    const now = this.#items.filter(({ way }) => way === 'now');
    for (const item of [...now, ...this.#rowToGo()]) if (!item.isOut) void this.#send(item);
  }
  /** The first ones of the row, up to one that isn't written down yet. */
  #rowToGo(): Item[] {
    if (this.#isAdopting || this.#holdUntil > this.#needs.clock.now()) return [];
    const row = this.#row();
    if (row.length === 0) this.#isOneByOne = false;
    const unready = row.findIndex(({ isReady }) => !isReady);
    return row.slice(0, unready === -1 ? undefined : unready).slice(0, this.#isOneByOne ? 1 : undefined);
  }
  async #send(item: Item): Promise<void> {
    item.isOut = true;
    if (isTooLate(item.way, item.kept, this.#needs.clock.now()))
      return this.#settle(item, failed(unknownOr(item, 'PROVIDER_DOWN')));
    if (!(await this.#mayGo(item))) return;
    try {
      const answer = await this.#needs.carry(item.kept.message, item.kept.on);
      if (!this.#isOver) this.#answered(item, answer);
    } catch (error) {
      if (!(error instanceof Lost)) throw error;
      if (!this.#isOver) this.#lost(item);
    }
  }
  /** Notes that it went out before it does: from then on it counts as one that may have been done. */
  async #mayGo(item: Item): Promise<boolean> {
    if (item.tell === null && !(await this.#needs.shelf.hasMessage(item.kept))) {
      // Its own tab has sent it meanwhile.
      this.#remove(item);
      this.#pump();
      return false;
    }
    if (item.kept.sentAt !== undefined) return !this.#isOver;
    item.kept = { ...item.kept, sentAt: this.#needs.clock.now() };
    if (item.way === 'row') await this.#needs.shelf.putMessage(item.kept);
    return !this.#isOver;
  }
  #lost(item: Item): void {
    item.isOut = false;
    this.#isOneByOne = true;
    const { clock, state } = this.#needs;
    if (state() === 'online') clock.after(SOON, () => this.#pump());
    if (item.way === 'now')
      clock.after(Math.max(0, item.kept.pressedAt + A_MOMENT - clock.now()), () => this.#tooLate(item));
  }
  #tooLate(item: Item): void {
    if (!this.#isOver && !item.isOut && this.#items.includes(item)) this.#settle(item, failed('UNCLEAR_OUTCOME'));
  }
  #answered(item: Item, answer: CommandAnswer): void {
    const retryAt = answer.kind === 'failed' && answer.error.code === 'RATE_LIMITED' ? answer.error.retryAt : undefined;
    if (item.way === 'now' || retryAt === undefined) {
      this.#settle(item, answer);
      return;
    }
    const now = this.#needs.clock.now();
    item.isOut = false;
    this.#isOneByOne = true;
    this.#holdUntil = againAt(retryAt, now);
    this.#needs.clock.after(this.#holdUntil - now, () => this.#pump());
    this.#checkEmpty();
  }
  #settle(item: Item, answer: CommandAnswer): void {
    if (answer.kind === 'failed' && item.tell === null) void this.#leaveRefused(item, answer.error);
    else this.#remove(item);
    item.tell?.(answer);
    this.#pump();
  }
  /** Nobody is there to be told, so it stays to be seen. It never goes out again. */
  async #leaveRefused(item: Item, refused: Refusal): Promise<void> {
    item.kept = { ...item.kept, refused };
    item.isOut = false;
    // Its own tab may be open after all, and has told them already.
    if (!(await this.#needs.shelf.hasMessage(item.kept))) return this.#remove(item);
    void this.#needs.shelf.putMessage(item.kept);
    this.#needs.refused(refused);
    this.#needs.changed();
    this.#checkEmpty();
  }
  #remove(item: Item): void {
    this.#items = this.#items.filter((other) => other !== item);
    if (item.way === 'row') void this.#needs.shelf.dropMessage(item.kept);
    this.#needs.changed();
    this.#checkEmpty();
  }

  /** A card that was edited or ran out while the line was gone: the yes was for the old one, so it doesn't go again. */
  hear(event: StoredEvent): void {
    if (event.type !== 'approval_closed' || (event.status !== 'invalidated' && event.status !== 'expired')) return;
    const { approvalId, replacedBy } = event;
    const error: Refusal = replacedBy ? { code: 'CONFLICT', replacedBy } : { code: 'EXPIRED' };
    for (const item of this.#items) {
      const { message } = item.kept;
      const isFor = 'approvalId' in message && message.approvalId === approvalId;
      if (isFor && !item.isOut) this.#settle(item, { kind: 'failed', error });
    }
  }

  /** Done when nothing waits any more, or when it can't get better soon: the line is gone, or the server wants a pause. */
  async drained(atMost: Millis): Promise<void> {
    await this.adopt();
    this.#pump();
    await new Promise<void>((resolve) => {
      const stop = this.#needs.clock.after(atMost, resolve);
      this.#whenEmpty.push(() => {
        stop();
        resolve();
      });
      this.#checkEmpty();
    });
  }
  #checkEmpty(): void {
    const isHeld = this.#holdUntil > this.#needs.clock.now();
    const isStuck = this.#needs.state() !== 'online' || isHeld;
    if (!isStuck && this.#items.some(({ kept }) => !kept.refused)) return;
    for (const resolve of this.#whenEmpty.splice(0)) resolve();
  }
  /** Nothing goes out any more. With a code, everyone who waits is told that it didn't go. */
  end(code?: ErrorCode): void {
    this.#isOver = true;
    const items = this.#items;
    this.#items = [];
    if (code === undefined) return;
    for (const item of items) {
      const answer = failed(unknownOr(item, code));
      if (item.tell) item.tell(answer);
      else this.#needs.refused(item.kept.refused ?? answer.error);
    }
  }
}
/** What went out without an answer may have been done. Only what never left is surely undone. */
const unknownOr = ({ kept }: Item, code: ErrorCode): ErrorCode =>
  kept.sentAt === undefined ? code : 'UNCLEAR_OUTCOME';
