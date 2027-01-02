// WIR-4: an old client keeps working for 60 days. The last version's recorded sessions replay against the new server.
//
// sessions/v<n>/ has what clients of protocol n said and heard. No client was ever given to anyone yet, so v1 was written down from protocol 1
// as it stands in contracts/protocol/wire.ts, and covers each message and each event of it. When PROTOCOL_VERSION goes up, v<n> stays as it is,
// and v<n + 1> comes beside it. The last one is always played, and so is the one of today.
//
// What counts is what the old client understands: it passes over a field or a type that it doesn't know, and pieces of one text may come
// together. But nothing it heard then may be missing, be called something else, or come in another order.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  type ArtifactId,
  type ClientCommand,
  type HandId,
  PROTOCOL_VERSION,
  type ServerEvent,
  type StoredEvent,
} from '../../../packages/protocol/src/index.ts';
import type { Device } from './device.ts';
import { World } from './world.ts';

type Step =
  | { opens: true }
  | { cuts: true }
  | { says: ClientCommand }
  /** All that came since the last time, or since the line opened. */
  | { hears: Partial<ServerEvent>[] }
  /** What the actor was given last. */
  | { reaches: ClientCommand }
  /** A row of ui_events as that version wrote it. */
  | { stored: StoredEvent }
  | { live: ServerEvent }
  | { writes: string }
  | { closes_text: true };
interface Session {
  protocol: number;
  about: string;
  steps: Step[];
}
type Heard = Partial<ServerEvent> & { type?: string; messageId?: string; delta?: string };

const watchHand = { type: 'watch_hand', handId: 'hand-1' as HandId, way: 'pictures', width: 800 } as const;
/** These go only to whoever asked for them (door.ts). So the device asks first, which the recording leaves out, and the actor tells that line. */
const ASKED_FOR: Partial<Record<ServerEvent['type'], ClientCommand>> = {
  hand_frame: watchHand,
  hand_signal: { ...watchHand, way: 'video' },
  hand_terminal: watchHand,
  doc_sync: { type: 'doc_sync', artifactId: 'artifact-1' as ArtifactId, state: 'AAA=' },
};

const FOLDER = join(import.meta.dirname, 'sessions');
const versions = [PROTOCOL_VERSION - 1, PROTOCOL_VERSION].filter((version) => version > 0);
const sessions = versions.flatMap((version) =>
  readdirSync(join(FOLDER, `v${version}`)).map((file): [string, string] => [`v${version}/${file}`, `v${version}`]),
);
const read = (path: string): Session => JSON.parse(readFileSync(join(FOLDER, path), 'utf8')) as Session;
/** Every type that clients of this version know. */
const knownTo = (version: string): Set<unknown> =>
  new Set(
    readdirSync(join(FOLDER, version))
      .flatMap((file) => read(`${version}/${file}`).steps)
      .flatMap((step) => ('hears' in step ? step.hears.map(({ type }) => type) : [])),
  );

/** Pieces of one text that follow each other are one piece. */
const joined = (events: readonly Heard[]): Heard[] =>
  events.reduce<Heard[]>((done, event) => {
    const last = done.at(-1);
    const isSame =
      last?.type === 'token_delta' &&
      event.type === 'token_delta' &&
      last.messageId === event.messageId &&
      'reasoning' in last === 'reasoning' in event;
    if (isSame) done[done.length - 1] = { ...event, delta: `${last.delta}${event.delta}` } as Heard;
    else done.push(event);
    return done;
  }, []);
/** replay_done may stand before or after the snapshots. So it's looked at by itself. */
const isDone = ({ type }: Heard): boolean => type === 'replay_done';

class Player {
  private readonly world = new World();
  private readonly known: Set<unknown>;
  private device: Device | undefined;
  private heardSoFar = 0;

  constructor(known: Set<unknown>) {
    this.known = known;
  }
  async play(step: Step): Promise<void> {
    const actor = this.world.actor();
    if ('opens' in step) await this.opens();
    if ('cuts' in step) this.device?.line.cut();
    if ('says' in step) this.device?.line.say(step.says);
    if ('stored' in step) actor.keeps(step.stored);
    if ('live' in step) await this.tells(step.live);
    if ('writes' in step) actor.writes(step.writes);
    if ('closes_text' in step) actor.closesText();
    await this.world.quiet();
    if ('reaches' in step) expect(actor.got.at(-1)?.command).toEqual(step.reaches);
    if ('hears' in step) this.expectHeard(step.hears);
  }
  private async opens(): Promise<void> {
    this.device = await this.world.open({ isSilent: true, isQuick: true, lastSeq: 0 });
    this.heardSoFar = 0;
  }
  private async tells(event: ServerEvent): Promise<void> {
    const actor = this.world.actor();
    const ask = ASKED_FOR[event.type];
    if (!ask) return actor.tells(event);
    this.device?.line.say(ask);
    await this.world.settle();
    expect(actor.got.at(-1)?.command, 'the actor was asked').toEqual(ask);
    actor.tells(event, actor.askedBy && { line: actor.askedBy });
  }
  private expectHeard(then: readonly Heard[]): void {
    const heard = this.device?.heard ?? [];
    const now = heard.slice(this.heardSoFar).filter(({ type }) => this.known.has(type));
    this.heardSoFar = heard.length;
    expect(joined(now.filter((event) => !isDone(event)))).toMatchObject(joined(then.filter((event) => !isDone(event))));
    expect(now.filter(isDone)).toMatchObject(then.filter(isDone));
  }
}

describe('WIR-4, a session that a client of an older version had', () => {
  it.each(sessions)('%s goes as it went then', async (path, version) => {
    const player = new Player(knownTo(version));
    const { steps, about } = read(path);
    for (const [n, step] of steps.entries()) {
      try {
        await player.play(step);
      } catch (error) {
        if (error instanceof Error) error.message = `${about} Step ${n + 1}: ${error.message}`;
        throw error;
      }
    }
  });
});
