import { PROTOCOL_VERSION, type ServerEvent, type StoredEvent } from '../../../protocol/src/index.ts';
import { LOOK_AGAIN_MS, MOST_MISSED, MOST_WAITING } from '../domain/limits.ts';
import { isOnlyOnce, isStored, stillWritten } from '../domain/messages.ts';
import type { LiveActor } from '../domain/ports.ts';
import type { Outlet } from './outlet.ts';

export interface FlowNeeds {
  readonly actor: Pick<LiveActor, 'events' | 'writing'>;
  readonly outlet: Outlet;
  /** Runs something a little later. Gives back what calls it off. */
  after(ms: number, run: () => void): () => void;
  /** The line has to go, and the device comes back on a new one. */
  giveUp(): void;
  broke(error: unknown): void;
}

/** What happens in the actor, on its way to one device.
 *
 *  silent   it hasn't said yet where it was, so it hears nothing
 *  behind   it has to be given what it missed: after a resume, or because it read too slowly. What's told meanwhile isn't kept. The rows
 *           and the texts are there, and are read again
 *  live     it has everything, and each event goes straight out */
export class Flow {
  readonly #needs: FlowNeeds;
  #state: 'silent' | 'behind' | 'live' = 'silent';
  /** The highest seq there is, as far as anybody told. */
  #newest = 0;
  /** Everything up to here went out, or was said to be read again. */
  #place = 0;
  #reloadedAt = 0;
  #resumes = 0;
  #owesDone = false;
  #isReading = false;
  #kept: string[] = [];
  #keptLength = 0;
  #callOff = (): void => undefined;

  constructor(needs: FlowNeeds) {
    this.#needs = needs;
  }

  async greet(): Promise<void> {
    const last = await this.#needs.actor.events.last();
    this.#newest = Math.max(this.#newest, last);
    this.#needs.outlet.say({ type: 'hello', protocol: PROTOCOL_VERSION, seq: this.#newest });
  }

  /** After `reload_needed` the screen was read again. So an older place than that, such as the seq of hello, means that one. */
  resume(lastSeq: number): void {
    this.#resumes += 1;
    this.#owesDone = true;
    this.#place = Math.max(lastSeq, this.#reloadedAt);
    this.#state = 'behind';
    this.#catchUp();
  }

  tell(event: ServerEvent, text: string): void {
    if (isStored(event)) this.#newest = Math.max(this.#newest, event.seq);
    if (this.#state === 'silent') return;
    if (this.#state === 'live' && this.#needs.outlet.hasRoom()) this.#pass(event, text);
    else this.#miss(event, text);
  }

  stop(): void {
    this.#callOff();
    this.#state = 'silent';
    this.#kept = [];
  }

  #pass(event: ServerEvent, text: string): void {
    if (isStored(event)) {
      if (event.seq <= this.#place) return;
      this.#place = event.seq;
    }
    this.#needs.outlet.sayText(text);
  }

  #miss(event: ServerEvent, text: string): void {
    if (this.#state === 'live') {
      this.#state = 'behind';
      this.#lookLater();
    }
    if (!isOnlyOnce(event)) return;
    this.#kept.push(text);
    this.#keptLength += text.length;
    if (this.#keptLength > MOST_WAITING) this.#needs.giveUp();
  }

  #lookLater(): void {
    this.#callOff();
    this.#callOff = this.#needs.after(LOOK_AGAIN_MS, () => this.#catchUp());
  }

  #catchUp(): void {
    if (this.#isReading || this.#state !== 'behind') return;
    if (!this.#needs.outlet.isAlmostRead()) {
      this.#lookLater();
      return;
    }
    this.#isReading = true;
    this.#read().catch((error: unknown) => this.#needs.broke(error));
  }

  /** Reads until nothing was told while it read. Then the rows, the texts and the live flow fit together without a gap. */
  async #read(): Promise<void> {
    let rows: StoredEvent[] = [];
    while (this.#state === 'behind') {
      const resumes = this.#resumes;
      const newest = this.#newest;
      const more = await this.#needs.actor.events.after(this.#from(rows), MOST_MISSED + 1 - rows.length);
      // It named another place meanwhile, and nothing of this has gone out.
      const isOld = resumes !== this.#resumes;
      rows = isOld ? [] : [...rows, ...more];
      if (rows.length > MOST_MISSED) {
        this.#reload();
        rows = [];
      } else if (!isOld && newest === this.#newest) {
        this.#goLive(rows);
        return;
      }
    }
  }

  /** A place that never was: the actor's file was brought back from a copy. So nothing on that screen counts. */
  #from(rows: readonly StoredEvent[]): number {
    if (this.#place > this.#newest) this.#reload();
    return rows.at(-1)?.seq ?? this.#place;
  }

  #reload(): void {
    if (this.#state !== 'behind') return;
    this.#needs.outlet.say({ type: 'reload_needed' });
    this.#reloadedAt = this.#newest;
    this.#place = this.#newest;
  }

  #goLive(rows: readonly StoredEvent[]): void {
    this.#isReading = false;
    if (this.#state !== 'behind') return;
    const { actor, outlet } = this.#needs;
    for (const row of rows) outlet.say(row);
    this.#newest = Math.max(this.#newest, rows.at(-1)?.seq ?? 0);
    this.#place = this.#newest;
    for (const text of stillWritten(actor.writing(), rows)) {
      outlet.say({ type: 'message_snapshot', ...text, state: 'streaming' });
    }
    if (this.#owesDone) outlet.say({ type: 'replay_done', seq: this.#place });
    this.#owesDone = false;
    for (const text of this.#kept.splice(0)) outlet.sayText(text);
    this.#keptLength = 0;
    this.#state = 'live';
    outlet.countFromHere();
  }
}
