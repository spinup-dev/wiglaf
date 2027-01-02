import type { Me, UserId, WorkspaceId } from '../../protocol/src/index.ts';
import {
  isForeign,
  isOf,
  isOn,
  isOut,
  isRead,
  type KeptMessage,
  type KeptPerson,
  type KeptRead,
  outName,
  PERSON,
  readKept,
  readMessage,
  readName,
  readPerson,
  type Shelf,
} from '../domain/kept.ts';
import type { DeviceStore } from '../domain/ports.ts';

const MOST_READS = 200;

/** What one person keeps on this device. Everything happens one after the other, and nothing is written once it was emptied. */
export class Keep {
  readonly #store: DeviceStore;
  #last: Promise<unknown> = Promise.resolve();
  #isEmptied = false;

  constructor(store: DeviceStore) {
    this.#store = store;
  }

  #next<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#last.then(work);
    this.#last = next.catch(() => undefined);
    return next;
  }
  /** A device that's full, or keeps nothing in a private window, isn't a reason to stop. Then things live only as long as the tab. */
  #write(changes: Record<string, string | null>, isWanted = (): boolean => true): Promise<void> {
    return this.#next(async () => {
      if (!this.#isEmptied && isWanted()) await this.#store.write(changes);
    }).catch(() => undefined);
  }
  #read<T>(work: () => Promise<T>, otherwise: T): Promise<T> {
    return this.#next(work).catch(() => otherwise);
  }

  person(): Promise<KeptPerson | null> {
    return this.#read(async () => readPerson(await this.#store.read(PERSON)), null);
  }
  putPerson(person: KeptPerson): Promise<void> {
    return this.#write({ [PERSON]: JSON.stringify(person) });
  }
  /** Takes away what isn't this person's. */
  async takeOver(me: Me): Promise<void> {
    await this.#next(() => this.#drop((name) => isForeign(name, me)));
  }
  shelf(user: UserId, ws: WorkspaceId): ShelfKeep {
    return new ShelfKeep(
      { user, ws },
      {
        names: () => this.#read(() => this.#store.keys(), []),
        read: (name) => this.#read(() => this.#store.read(name), null),
        write: (changes, isWanted) => this.#write(changes, isWanted),
        drop: (isGone) => this.#next(() => this.#drop(isGone)),
      },
    );
  }
  async #drop(isGone: (name: string) => boolean): Promise<void> {
    const gone = (await this.#store.keys()).filter(isGone);
    if (gone.length > 0) await this.#store.write(Object.fromEntries(gone.map((name) => [name, null])));
  }
  /** Leaves nothing of this person. Someone else may have signed in from another tab meanwhile, and what's theirs stays. */
  empty(user: UserId | undefined): Promise<void> {
    this.#isEmptied = true;
    return this.#next(async () => {
      const there = readPerson(await this.#store.read(PERSON).catch(() => null));
      if (user !== undefined && there && there.me.id !== user) await this.#drop((name) => isOf(name, user));
      else if ((await this.#store.keys()).length > 0 || user !== undefined) await this.#store.clear();
    });
  }
  /** Done when everything so far is written. */
  async settled(): Promise<void> {
    await this.#last;
  }
}

type Drawer = {
  names(): Promise<readonly string[]>;
  read(name: string): Promise<string | null>;
  write(changes: Record<string, string | null>, isWanted: () => boolean): Promise<void>;
  drop(isGone: (name: string) => boolean): Promise<void>;
};

/** The part that belongs to one workspace. */
export class ShelfKeep {
  readonly #shelf: Shelf;
  readonly #drawer: Drawer;
  #isOpen = true;

  constructor(shelf: Shelf, drawer: Drawer) {
    this.#shelf = shelf;
    this.#drawer = drawer;
  }

  #write(name: string, row: object | null): Promise<void> {
    return this.#drawer.write({ [name]: row && JSON.stringify(row) }, () => this.#isOpen);
  }
  async answer(question: string): Promise<KeptRead | null> {
    return readKept(await this.#drawer.read(readName(this.#shelf, question)));
  }
  putAnswer(question: string, kept: KeptRead | null): Promise<void> {
    return this.#write(readName(this.#shelf, question), kept);
  }
  /** Only the latest answers stay, so that the device doesn't fill up. */
  async tidy(): Promise<void> {
    const names = (await this.#drawer.names()).filter((name) => isRead(this.#shelf, name));
    if (names.length <= MOST_READS) return;
    const rows = await Promise.all(
      names.map(async (name) => ({ name, at: readKept(await this.#drawer.read(name))?.at ?? 0 })),
    );
    const old = rows.sort((a, b) => b.at - a.at).slice(MOST_READS);
    await this.#drawer.write(Object.fromEntries(old.map(({ name }) => [name, null])), () => this.#isOpen);
  }

  /** What waits to go out, also from a tab that's closed, in the order it was pressed. */
  async messages(): Promise<readonly KeptMessage[]> {
    const names = (await this.#drawer.names()).filter((name) => isOut(this.#shelf, name));
    const rows = await Promise.all(names.map(async (name) => readMessage(await this.#drawer.read(name))));
    return rows.flatMap((row) => (row ? [row] : [])).sort((a, b) => a.n - b.n);
  }
  async hasMessage(message: KeptMessage): Promise<boolean> {
    return (await this.#drawer.read(this.#nameOf(message))) !== null;
  }
  putMessage(message: KeptMessage): Promise<void> {
    return this.#write(this.#nameOf(message), message);
  }
  dropMessage(message: KeptMessage): Promise<void> {
    return this.#write(this.#nameOf(message), null);
  }
  #nameOf({ n, message }: KeptMessage): string {
    return outName(this.#shelf, { n, key: message.idempotencyKey });
  }

  /** Nothing more is written here. */
  close(): void {
    this.#isOpen = false;
  }
  /** Takes everything of this workspace off the device. */
  async clear(): Promise<void> {
    this.close();
    await this.#drawer.drop((name) => isOn(this.#shelf, name));
  }
}
