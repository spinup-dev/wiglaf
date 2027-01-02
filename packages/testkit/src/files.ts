import type {
  Artifact,
  ArtifactId,
  ArtifactKind,
  ArtifactVersion,
  Files,
  PrivacyTier,
  Ref,
  Result,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { assert, encode, expectErr, expectOk, fail, NOW, ok, sha256Hex } from './core.ts';
import { USER } from './samples.ts';

type FileState = {
  id: ArtifactId;
  ref: Ref;
  versions: ArtifactVersion[];
  bodies: Map<number, Uint8Array>;
};
type SaveInput = Parameters<Files['save']>[0];
type Saved = { ref: Ref; hash: string; version: number };

const addVersion = (state: FileState, hash: string, body: Uint8Array, restoredFrom?: number): ArtifactVersion => {
  const n = state.versions.length + 1;
  const row: ArtifactVersion =
    restoredFrom === undefined ? { n, hash, by: 'fake', at: NOW } : { n, hash, by: 'fake', at: NOW, restoredFrom };
  state.versions.push(row);
  state.bodies.set(n, body.slice());
  return row;
};

type ArtifactParts = {
  id: ArtifactId;
  kind: ArtifactKind;
  title: string;
  privacy: PrivacyTier;
  hash: string;
  version: number;
};

const makeArtifact = (parts: ArtifactParts): Artifact => ({
  id: parts.id,
  kind: parts.kind,
  title: parts.title,
  hash: parts.hash,
  version: parts.version,
  privacy: parts.privacy,
  madeBy: 'fake',
  pinned: false,
  updatedAt: NOW,
});

class FilesFake implements Files {
  seq = 0;
  artifacts = new Map<string, Artifact>();
  states = new Map<string, FileState>();
  refs = new Map<string, FileState>();

  async get(id: ArtifactId): Promise<Result<Artifact>> {
    const artifact = this.artifacts.get(id);
    return artifact ? ok(artifact) : fail('NOT_FOUND', 'artifact not found');
  }

  async read(ref: Ref, version?: number): Promise<Result<{ body: Uint8Array; hash: string; artifact: Artifact }>> {
    const state = this.refs.get(ref);
    const artifact = state ? this.artifacts.get(state.id) : undefined;
    if (!state || !artifact) return fail('NOT_FOUND', 'artifact not found');
    const n = version ?? artifact.version;
    const body = state.bodies.get(n);
    const row = state.versions.find((v) => v.n === n);
    if (!body || !row) return fail('NOT_FOUND', 'version not found');
    return ok({ body: body.slice(), hash: row.hash, artifact });
  }

  async save(p: SaveInput): Promise<Result<Saved>> {
    const hash = sha256Hex(p.body);
    if (p.ref === null) return ok(this.createFile(p, hash));
    const state = this.refs.get(p.ref);
    const current = state ? this.artifacts.get(state.id) : undefined;
    if (!state || !current) return fail('NOT_FOUND', 'artifact not found');
    if (p.baseHash !== undefined && p.baseHash !== current.hash) {
      return fail('CONFLICT', 'base hash mismatch', { current: { hash: current.hash } });
    }
    const row = addVersion(state, hash, p.body);
    this.artifacts.set(state.id, { ...current, hash, version: row.n, updatedAt: NOW, privacy: p.privacy });
    return ok({ ref: state.ref, hash, version: row.n });
  }

  createFile(p: SaveInput, hash: string): Saved {
    this.seq += 1;
    const id = `art-${this.seq}` as ArtifactId;
    const ref = `item://docs/${p.kind}/${id}` as Ref;
    const state: FileState = { id, ref, versions: [], bodies: new Map() };
    const row = addVersion(state, hash, p.body);
    const parts: ArtifactParts = {
      id,
      kind: p.kind,
      title: p.title ?? 'Untitled',
      privacy: p.privacy,
      hash,
      version: row.n,
    };
    this.artifacts.set(id, makeArtifact(parts));
    this.states.set(id, state);
    this.refs.set(ref, state);
    return { ref, hash, version: row.n };
  }

  async upload(
    p: Parameters<Files['upload']>[0],
  ): Promise<Result<{ ref: Ref; name: string; type: string; bytes: number }>> {
    const body = new Uint8Array(await new Response(p.body).arrayBuffer());
    const saved = await this.save({
      ref: null,
      kind: 'file',
      body,
      title: p.name,
      privacy: 'private_no_train',
    });
    if (!saved.ok) return { ok: false, error: saved.error };
    return ok({ ref: saved.value.ref, name: p.name, type: p.mime, bytes: body.length });
  }

  async versions(id: ArtifactId): Promise<{ rows: readonly ArtifactVersion[] }> {
    const state = this.states.get(id);
    return state ? { rows: state.versions } : { rows: [] };
  }

  async goBack(id: ArtifactId, to: number): Promise<Result<{ hash: string; version: number }>> {
    const state = this.states.get(id);
    const artifact = state ? this.artifacts.get(id) : undefined;
    const oldRow = state?.versions.find((v) => v.n === to);
    const oldBody = state?.bodies.get(to);
    if (!state || !artifact || !oldRow || !oldBody) return fail('NOT_FOUND', 'version not found');
    const row = addVersion(state, oldRow.hash, oldBody, to);
    this.artifacts.set(id, { ...artifact, hash: oldRow.hash, version: row.n, updatedAt: NOW });
    return ok({ hash: oldRow.hash, version: row.n });
  }
}

export const fakeFiles = (): Files => new FilesFake();

export const filesSuite: PortSuite<Files> = async (make) => {
  const files = await make();
  const first = expectOk(
    await files.save({ ref: null, kind: 'doc', body: encode('# One'), title: 'One', privacy: 'private_no_train' }),
    'Files.save',
  );
  const read = expectOk(await files.read(first.ref), 'Files.read');
  assert(read.hash === first.hash, 'Files.read must return the saved hash');
  expectOk(await files.get(read.artifact.id), 'Files.get');
  expectErr(
    await files.save({
      ref: first.ref,
      kind: 'doc',
      body: encode('bad'),
      baseHash: 'stale',
      privacy: 'private_no_train',
    }),
    'CONFLICT',
    'Files.save conflict',
  );
  expectOk(
    await files.save({
      ref: first.ref,
      kind: 'doc',
      body: encode('# Two'),
      baseHash: first.hash,
      privacy: 'private_no_train',
    }),
    'Files.save next version',
  );
  const history = await files.versions(read.artifact.id);
  assert(history.rows.length >= 2, 'Files.versions must show both versions');
  const back = expectOk(await files.goBack(read.artifact.id, first.version), 'Files.goBack');
  assert(back.hash === first.hash, 'Files.goBack must restore the old hash');
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encode('uploaded'));
      controller.close();
    },
  });
  const uploaded = expectOk(
    await files.upload({ name: 'note.txt', mime: 'text/plain', body, by: USER }),
    'Files.upload',
  );
  assert(uploaded.bytes === 8, 'Files.upload must report the byte count');
};
