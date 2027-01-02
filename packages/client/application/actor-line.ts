import type { ClientCommand, CommandAnswer, Millis, ServerEvent, StoredEvent } from '../../protocol/src/index.ts';
import { type Heard, readEvent } from '../domain/answer.ts';
import type { Keyed } from '../domain/kept.ts';
import { finish, type Place, take } from '../domain/place.ts';
import type { ClientNeeds, Line, LineListener } from '../domain/ports.ts';
import { failuresAfter, waitBefore } from '../domain/retry.ts';
import { isStored } from '../domain/touches.ts';
import { Lost } from './lost.ts';
import type { Pass } from './routes.ts';

export type LineState = 'online' | 'offline' | 'behind';
type Listening = {
  /** null: there's none to be had now. */
  pass(): Promise<Pass | null>;
  /** Each kept event once and in order, and everything else as it comes. */
  hear(event: ServerEvent): void;
  became(state: LineState): void;
};
type Numbered = { seq: number; event: StoredEvent | null };
type Asking = { resolve(answer: CommandAnswer): void; reject(why: Lost): void };

/** When something is expected and nothing at all comes for this long, the line is asked whether it's still there. */
const QUIET: Millis = 15_000;
/** A pass that ends sooner than this isn't used for a new line. */
const LEAST_LEFT: Millis = 30_000;
/** Codes from here on are our own, such as 4401: the pass isn't good any more. */
const OUR_CODES = 4000;

/** The live connection to one actor. It opens, falls and comes back by itself until it's closed, and no event is lost or told twice. */
export class ActorLine {
  readonly #needs: Pick<ClientNeeds, 'connect' | 'clock' | 'network' | 'newKey'>;
  readonly #to: Listening;
  readonly #asking = new Map<string, Asking>();
  readonly #stopListening: () => void;
  #state: LineState;
  #pass: Pass | null = null;
  #socket: Line | null = null;
  /** Each try has its own number, so that an old line is no longer heard. */
  #turn = 0;
  #place: Place<Numbered> | null = null;
  #greeted = 0;
  #isResuming = false;
  #isProbing = false;
  #heardAt: Millis = 0;
  #upSince: Millis | null = null;
  #failures = 0;
  #stopRetry: () => void = () => undefined;
  #stopWatch: (() => void) | null = null;

  constructor(needs: Pick<ClientNeeds, 'connect' | 'clock' | 'network' | 'newKey'>, to: Listening, state: LineState) {
    this.#needs = needs;
    this.#to = to;
    this.#state = needs.network.isOnline() ? state : 'offline';
    this.#stopListening = needs.network.listen((isOnline) => (isOnline ? this.#hurry() : this.#lose('offline')));
  }
  get state(): LineState {
    return this.#state;
  }
  open(): void {
    void this.#connect();
  }
  close(): void {
    this.#stopListening();
    this.#end();
    this.#state = 'offline';
  }

  /** Sends one thing with a key and gives its answer. Rejects with Lost when the line falls first. */
  ask(message: Keyed): Promise<CommandAnswer> {
    return new Promise((resolve, reject) => {
      if (this.#upSince === null) return reject(new Lost());
      this.#asking.set(message.idempotencyKey, { resolve, reject });
      this.#watch();
      this.#say(message);
    });
  }
  /** Sends one thing that gets no answer. false: there's no line for it. */
  tell(message: ClientCommand): boolean {
    if (this.#upSince === null) return false;
    this.#say(message);
    return true;
  }
  #say(message: ClientCommand): void {
    this.#socket?.send(JSON.stringify(message));
  }

  async #connect(): Promise<void> {
    this.#end();
    const turn = this.#turn;
    this.#heardAt = this.#needs.clock.now();
    this.#watch();
    const pass = await this.#passNow();
    if (turn !== this.#turn) return;
    if (!pass) return this.#lose();
    const path = `/socket/${pass.actor.split('/').map(encodeURIComponent).join('/')}`;
    // The token goes in a subprotocol and not in the address, because addresses end up in logs.
    const line = this.#needs.connect(path, ['actor', `token.${pass.token}`], this.#listenerOf(turn));
    if (turn === this.#turn) this.#socket = line;
    else line.close();
  }
  async #passNow(): Promise<Pass | null> {
    const isGood = this.#pass !== null && this.#pass.exp - this.#needs.clock.now() > LEAST_LEFT;
    if (!isGood) this.#pass = await this.#to.pass();
    return this.#pass;
  }
  #listenerOf(turn: number): LineListener {
    const ifMine = (then: () => void): void => {
      if (turn === this.#turn) then();
    };
    return {
      opened: () => undefined,
      heard: (text) => ifMine(() => this.#hear(readEvent(text), turn)),
      closed: (code) =>
        ifMine(() => {
          if (code >= OUR_CODES || this.#upSince === null) this.#pass = null;
          this.#lose();
        }),
    };
  }
  /** This try is over. What was asked on it has no answer. */
  #end(): void {
    this.#turn += 1;
    this.#stopRetry();
    this.#stopWatch?.();
    this.#stopWatch = null;
    this.#socket?.close();
    this.#socket = null;
    this.#upSince = null;
    this.#isResuming = false;
    this.#isProbing = false;
    const asking = [...this.#asking.values()];
    this.#asking.clear();
    for (const { reject } of asking) reject(new Lost());
  }
  #lose(state: LineState = this.#upSince === null ? 'offline' : 'behind'): void {
    const { clock } = this.#needs;
    const stoodFor = this.#upSince === null ? 0 : clock.now() - this.#upSince;
    this.#failures = failuresAfter(this.#failures, stoodFor);
    this.#end();
    this.#stopRetry = clock.after(waitBefore(this.#failures, this.#needs.newKey()), () => this.open());
    this.#become(state);
  }
  /** The device says that it has a connection again, maybe another one. Then a line that seems to stand may be dead. */
  #hurry(): void {
    if (this.#upSince === null) {
      this.#failures = 0;
      this.open();
    } else this.#probe();
  }
  #probe(): void {
    this.#heardAt = this.#needs.clock.now();
    this.#isProbing = true;
    this.#resume();
  }
  #become(state: LineState): void {
    if (state === this.#state) return;
    this.#state = state;
    this.#to.became(state);
  }

  #hear(heard: Heard | null, turn: number): void {
    this.#heardAt = this.#needs.clock.now();
    this.#isProbing = false;
    if (!heard) return;
    const { event } = heard;
    if (event === null) this.#take({ seq: heard.seq, event: null }, turn);
    else if (isStored(event)) this.#take({ seq: event.seq, event }, turn);
    else this.#live(event, turn);
  }
  #live(event: ServerEvent, turn: number): void {
    if (event.type === 'hello') this.#greet(event.seq);
    if (event.type === 'command_answer') this.#answer(event.idempotencyKey, event.answer);
    if (event.type === 'replay_done') this.#caughtUp(event, turn);
    else if (event.type === 'reload_needed') this.#startOver();
    else this.#to.hear(event);
  }
  #answer(key: string, answer: CommandAnswer): void {
    this.#asking.get(key)?.resolve(answer);
    this.#asking.delete(key);
  }
  #greet(seq: number): void {
    this.#greeted = seq;
    const isShorter = this.#place !== null && seq < this.#place.last;
    if (!this.#place || isShorter) this.#place = { last: seq, held: [] };
    // The actor's list was put back to an older one. What a screen has may be newer than what's there.
    if (isShorter) this.#to.hear({ type: 'reload_needed' });
    this.#resume();
  }
  #resume(): void {
    this.#isResuming = true;
    this.#watch();
    this.#say({ type: 'resume', lastSeq: this.#place?.last ?? 0 });
  }
  #take(numbered: Numbered, turn: number): void {
    if (!this.#place) return;
    const { place, give } = take(this.#place, numbered);
    this.#place = place;
    this.#give(give, turn);
    if (turn === this.#turn && place.held.length > 0 && !this.#isResuming) this.#resume();
  }
  #give(numbered: readonly Numbered[], turn: number): void {
    for (const { event } of numbered) if (event && turn === this.#turn) this.#to.hear(event);
  }
  #caughtUp(event: Extract<ServerEvent, { type: 'replay_done' }>, turn: number): void {
    if (!this.#place) return;
    const { place, give } = finish(this.#place, event.seq);
    this.#place = place;
    this.#isResuming = false;
    this.#give(give, turn);
    if (turn !== this.#turn) return;
    this.#to.hear(event);
    if (this.#upSince !== null) return;
    this.#upSince = this.#needs.clock.now();
    this.#become('online');
  }
  /** Too much was missed. The list goes on from where it stood when this line began, and `resume` says when that's so. */
  #startOver(): void {
    if (this.#upSince !== null || !this.#place || this.#place.last >= this.#greeted) {
      this.#lose();
      return;
    }
    this.#place = { last: this.#greeted, held: [] };
    this.#to.hear({ type: 'reload_needed' });
    this.#resume();
  }

  /** While something is expected, silence is looked into: first with a question, then with a new line. */
  #watch(after: Millis = QUIET): void {
    this.#stopWatch ??= this.#needs.clock.after(after, () => {
      this.#stopWatch = null;
      const isWaiting = this.#upSince === null || this.#isResuming || this.#asking.size > 0;
      if (!isWaiting) return;
      const quietFor = this.#needs.clock.now() - this.#heardAt;
      if (quietFor < QUIET) return this.#watch(QUIET - quietFor);
      if (this.#upSince === null || this.#isProbing) return this.#lose();
      this.#probe();
    });
  }
}
