import type { Artifact, ArtifactId, ArtifactVersion, Files, Ref, Result } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { encode, fail, inTurn, nowOf, ok, sha256Hex, type Timed } from './core.ts';
import { assert, expectBytes, expectErr, expectOk } from './expect.ts';
import { Rows } from './rows.ts';
import { USER } from './samples.ts';

type SaveInput = Parameters<Files['save']>[0];
type Version = ArtifactVersion & { body: Uint8Array };
type Kept = { artifact: Artifact; ref: Ref; versions: Rows<Version> };
type Change = Pick<Version, 'hash' | 'body'> & Partial<Pick<Version, 'line' | 'restoredFrom'>>;
const MOST_BYTES = 30 * 1024 * 1024;

/** What is kept under every address. Nothing of it is ever handed out, only copies. */
class Shelf {
  readonly #files = new Map<string, Kept>();
  readonly #now: () => number;
  #made = 0;

  constructor(now: () => number) {
    this.#now = now;
  }

  find(key: ArtifactId | Ref): Kept | undefined {
    return this.#files.get(key);
  }

  make({ kind, title = 'Untitled', privacy, producer }: SaveInput): Kept {
    this.#made += 1;
    const id = `art-${this.#made}` as ArtifactId;
    const ref: Ref = `item://docs/${kind}/${id}`;
    const at = { hash: '', version: 0, updatedAt: this.#now() };
    const artifact: Artifact = { id, kind, title, privacy, madeBy: 'fake', pinned: false, ...at };
    const kept: Kept = { artifact: producer ? { ...artifact, producer } : artifact, ref, versions: new Rows() };
    this.#files.set(id, kept);
    this.#files.set(ref, kept);
    return kept;
  }

  add(kept: Kept, change: Change, about: Partial<Pick<Artifact, 'title' | 'privacy'>> = {}): Version {
    const n = kept.artifact.version + 1;
    const row = kept.versions.put(String(n), { ...change, n, by: 'fake', at: this.#now() });
    kept.artifact = { ...kept.artifact, ...about, hash: row.hash, version: n, updatedAt: row.at };
    return row;
  }
}

const given = ({ privacy, title }: SaveInput): Partial<Pick<Artifact, 'title' | 'privacy'>> =>
  title === undefined ? { privacy } : { privacy, title };
/** `baseHash` is what the change was made on. A new file has nothing under it. */
const isStale = ({ ref, baseHash }: SaveInput, { artifact }: Kept): boolean =>
  ref !== null && baseHash !== undefined && baseHash !== artifact.hash;

/** Two writers never meet in the middle: the second one finds what the first one saved. */
const saverOf = (shelf: Shelf): Files['save'] => {
  const turn = inTurn();
  const saveNow = async (p: SaveInput): ReturnType<Files['save']> => {
    const hash = await sha256Hex(p.body);
    const kept = p.ref === null ? shelf.make(p) : shelf.find(p.ref);
    if (!kept) return fail('NOT_FOUND', 'artifact not found');
    if (isStale(p, kept))
      return fail('CONFLICT', 'someone saved in between', { current: { hash: kept.artifact.hash } });
    const change = { hash, body: p.body, ...(p.line === undefined ? {} : { line: p.line }) };
    return ok({ ref: kept.ref, hash, version: shelf.add(kept, change, given(p)).n });
  };
  return (p) => {
    const own = { ...p, body: p.body.slice() };
    return turn(() => saveNow(own));
  };
};

const uploaderOf = (save: Files['save']): Files['upload'] =>
  async function upload({ name, mime, body: stream }) {
    const body = new Uint8Array(await new Response(stream).arrayBuffer());
    if (body.length > MOST_BYTES) return fail('BAD_INPUT', `${name} is over 30 MB`);
    const saved = await save({ ref: null, kind: 'file', body, title: name, privacy: 'private_no_train' });
    return saved.ok ? ok({ ref: saved.value.ref, name, type: mime, bytes: body.length }) : saved;
  };

export const fakeFiles = (options: Timed = {}): Files => {
  const shelf = new Shelf(nowOf(options));
  const save = saverOf(shelf);
  const versionOf = (kept: Kept, n: number): Result<Version> => {
    const found = kept.versions.get(String(n));
    return found ? ok(found) : fail('NOT_FOUND', `there is no version ${n}`);
  };
  return {
    save,
    upload: uploaderOf(save),
    get: async (id) => {
      const kept = shelf.find(id);
      return kept ? ok({ ...kept.artifact }) : fail('NOT_FOUND', 'artifact not found');
    },
    read: async (ref, version) => {
      const kept = shelf.find(ref);
      if (!kept) return fail('NOT_FOUND', 'artifact not found');
      const found = versionOf(kept, version ?? kept.artifact.version);
      if (!found.ok) return found;
      const { body, hash } = found.value;
      return ok({ body, hash, artifact: { ...kept.artifact } });
    },
    versions: async (id, cursor) => {
      const page = { limit: 100, ...(cursor === undefined ? {} : { cursor }) };
      const found = shelf.find(id)?.versions.page(() => true, page) ?? { rows: [] };
      return { ...found, rows: found.rows.map(({ body: _, ...row }) => row) };
    },
    goBack: async (id, to) => {
      const kept = shelf.find(id);
      if (!kept) return fail('NOT_FOUND', 'artifact not found');
      const old = versionOf(kept, to);
      if (!old.ok) return old;
      const { hash, body } = old.value;
      return ok({ hash, version: shelf.add(kept, { hash, body, restoredFrom: to }).n });
    },
  };
};

export const filesSuite: PortSuite<Files> = async (make) => {
  const files = await make();
  const part = { kind: 'doc', privacy: 'private_no_train' } as const;
  const body = encode('# One');
  const first = expectOk(await files.save({ ...part, ref: null, body, title: 'One' }), 'Files.save');
  const read = expectOk(await files.read(first.ref), 'Files.read');
  expectBytes(read.body, body, 'Files.read');
  assert(read.hash === first.hash, 'Files.read must return the saved hash');
  expectOk(await files.get(read.artifact.id), 'Files.get');
  const stale = { ...part, ref: first.ref, body: encode('bad'), baseHash: '0'.repeat(64) };
  const conflict = expectErr(await files.save(stale), 'CONFLICT', 'Files.save on an old version');
  assert(conflict.current?.hash === first.hash, 'Files.save must say what is there now');
  const two = { ...part, ref: first.ref, body: encode('# Two'), baseHash: first.hash };
  expectOk(await files.save(two), 'Files.save next version');
  const old = expectOk(await files.read(first.ref, first.version), 'Files.read of an old version');
  expectBytes(old.body, body, 'Files.read of an old version');
  const history = await files.versions(read.artifact.id);
  assert(history.rows.length === 2, 'Files.versions must show both versions');
  const back = expectOk(await files.goBack(read.artifact.id, first.version), 'Files.goBack');
  assert(
    back.hash === first.hash && back.version > first.version,
    'Files.goBack must make a new version of the old one',
  );
  const stream = new Blob([encode('uploaded').slice()]).stream();
  const upload = { name: 'note.txt', mime: 'text/plain', body: stream, by: USER };
  const uploaded = expectOk(await files.upload(upload), 'Files.upload');
  assert(uploaded.bytes === 8, 'Files.upload must report the byte count');
};
