// A person's device, as wire.ts describes the client: it says where it was, takes what it missed, and puts the text together from a snapshot
// and the pieces after it. What the door does wrong on the way is written down in `faults`.
import {
  type MessageId,
  type Millis,
  type ServerEvent,
  type StoredEvent,
  schemas,
} from '../../../packages/protocol/src/index.ts';
import { ANSWER } from './actor.ts';
import { Line } from './line.ts';

type Of<T extends ServerEvent['type']> = Extract<ServerEvent, { type: T }>;
const shape = schemas.client.ServerEvent;
const isStored = (event: ServerEvent): event is StoredEvent => 'seq' in event && 'at' in event && 'type' in event;
const textIn = (body: Of<'message_snapshot'>['body']): string =>
  body.map((part) => (part.kind === 'text' ? part.text : '')).join('');

export interface DeviceOptions {
  rate?: number;
  /** Where it was. Left out: it has just read its screen, so it goes on from `hello`. */
  lastSeq?: number;
  /** It says nothing by itself. */
  isSilent?: boolean;
  /** The shapes aren't looked at, for a test with many thousand messages. */
  isQuick?: boolean;
}

export class Device {
  /** Every stored event it took, over all its lines. */
  readonly events: StoredEvent[] = [];
  readonly faults: string[] = [];
  /** How much of the answer it had, and when. */
  readonly progress: { at: Millis; length: number }[] = [];
  /** What came on the line it has now. */
  heard: ServerEvent[] = [];
  line: Line;
  lastSeq: number | undefined;

  private readonly options: DeviceOptions;
  private readonly now: () => Millis;
  private readonly texts = new Map<MessageId, string>();
  private readonly connect: (line: Line) => void;

  constructor(options: DeviceOptions, now: () => Millis, connect: (line: Line) => void) {
    this.options = options;
    this.now = now;
    this.connect = connect;
    this.lastSeq = options.lastSeq;
    this.line = this.newLine();
  }

  /** A new line. `prepare` comes before the first byte on it. */
  comesBack(prepare: (line: Line) => void = () => {}): void {
    this.heard = [];
    this.line = this.newLine();
    prepare(this.line);
    this.connect(this.line);
  }
  resumes(lastSeq = this.lastSeq ?? 0): void {
    this.line.say({ type: 'resume', lastSeq });
  }
  /** It wants everything after this place again. */
  goesBackTo(seq: number): void {
    this.events.splice(0, this.events.length, ...this.events.filter((event) => event.seq <= seq));
    this.lastSeq = seq;
    this.resumes();
  }
  textOf(messageId = ANSWER): string {
    return this.texts.get(messageId) ?? '';
  }
  all<T extends ServerEvent['type']>(type: T): Of<T>[] {
    return this.heard.filter((event): event is Of<T> => event.type === type);
  }
  types(): string[] {
    return this.heard.map(({ type }) => type);
  }

  private newLine(): Line {
    const { rate } = this.options;
    const line: Line = new Line({
      now: this.now,
      onFrame: (text, at) => this.take(line, text, at),
      ...(rate === undefined ? {} : { rate }),
    });
    return line;
  }
  private take(line: Line, text: string, at: Millis): void {
    if (line !== this.line) return;
    const event = JSON.parse(text) as ServerEvent;
    if (!this.options.isQuick && !shape.safeParse(event).success) this.faults.push(`no shape of wire.ts: ${text}`);
    const isFirst = this.heard.length === 0;
    if (isFirst !== (event.type === 'hello'))
      this.faults.push(`${event.type} came ${isFirst ? 'before' : 'after'} hello`);
    this.heard.push(event);
    if (isStored(event)) this.takeStored(event);
    else this.takeLive(event);
    if ('messageId' in event && event.messageId === ANSWER) this.progress.push({ at, length: this.textOf().length });
  }
  private takeStored(event: StoredEvent): void {
    if (event.seq <= (this.lastSeq ?? 0)) this.faults.push(`${event.type} ${event.seq} came after ${this.lastSeq}`);
    this.lastSeq = Math.max(event.seq, this.lastSeq ?? 0);
    this.events.push(event);
  }
  private takeLive(event: ServerEvent): void {
    if (event.type === 'hello') this.greet(event);
    // The screen is read again, and it's then as new as `hello` said.
    if (event.type === 'reload_needed') this.lastSeq = this.all('hello')[0]?.seq ?? 0;
    if (event.type === 'token_delta' && !event.reasoning)
      this.texts.set(event.messageId, this.textOf(event.messageId) + event.delta);
    if (event.type === 'text_restart')
      this.texts.set(event.messageId, this.textOf(event.messageId).slice(0, event.keep));
    if (event.type === 'message_snapshot') this.texts.set(event.messageId, textIn(event.body));
  }
  private greet(event: Of<'hello'>): void {
    this.lastSeq ??= event.seq;
    if (!this.options.isSilent) this.resumes();
  }
}
