// GET and PUT .../artifacts/:id   what's in a file: read it, or save it on what it was made from.
import type { Artifact, ArtifactId, Ref } from '@app/protocol';
import { readFile } from '../middleware/bodies.ts';
import type { Asked, Entrance, Rules, Visit } from '../middleware/entrance.ts';
import { type FileParts, keptOnce, sha256 } from '../middleware/kept.ts';
import type { ApiNeeds } from '../middleware/needs.ts';
import type { KeptAnswer, Once } from '../middleware/once.ts';
import { type Answer, badInput, ok } from '../middleware/refusals.ts';
import type { Turnstile } from '../middleware/turnstile.ts';

const USE = { right: 'use', on: 'agent' } as const;
const READ: Rules<undefined> = { may: USE, limit: 'reads' };
const SAVE: Rules<undefined> = { may: USE, limit: 'changes' };
const HASH = /^[0-9a-f]{64}$/;
const PLAIN_TYPE = /^[\w.+-]+\/[\w.+-]+(;\s*charset=[\w-]+)?$/i;
/** Someone made this file, and it could be a page with a script. So a browser saves it, and never runs it as one of our pages. */
const HELD = {
  'content-disposition': 'attachment',
  'content-security-policy': "default-src 'none'; sandbox; frame-ancestors 'none'",
};
/** What a made file is, where it doesn't say so itself. */
const typeOf = ({ mime = '' }: Artifact): string => (PLAIN_TYPE.test(mime) ? mime : 'application/octet-stream');
const refOf = ({ kind, id }: Artifact): Ref => `item://docs/${kind}/${id}`;

type Files = ReturnType<ApiNeeds['files']>;
interface Saving {
  readonly files: Files;
  readonly artifact: Artifact;
  readonly baseHash: string;
  readonly body: Uint8Array;
}

export class ArtifactDoor {
  readonly #needs: ApiNeeds;
  readonly #entrance: Entrance;
  readonly #once: Once;
  readonly #turnstile: Turnstile;

  constructor(needs: ApiNeeds, { entrance, once, turnstile }: FileParts) {
    this.#needs = needs;
    this.#entrance = entrance;
    this.#once = once;
    this.#turnstile = turnstile;
  }

  async read(visit: Visit): Promise<Answer<Response>> {
    const id = this.#entrance.id(visit);
    if (!id.ok) return id;
    const asked = await this.#entrance.enter(visit, READ);
    if (!asked.ok) return asked;
    const files = this.#filesOf(asked.value);
    const artifact = await files.get(id.value as ArtifactId);
    if (!artifact.ok) return artifact;
    const file = await files.read(refOf(artifact.value));
    if (!file.ok) return file;
    const headers = { ...HELD, 'content-type': typeOf(file.value.artifact), etag: `"${file.value.hash}"` };
    return ok(new Response(new Uint8Array(file.value.body), { headers }));
  }

  async save(visit: Visit): Promise<Answer<Response>> {
    const id = this.#entrance.id(visit);
    if (!id.ok) return id;
    const asked = await this.#entrance.enter(visit, SAVE);
    if (!asked.ok) return asked;
    const baseHash = /^"([^"]+)"$/.exec(visit.c.req.header('if-match') ?? '')?.[1];
    if (!baseHash) return badInput('If-Match has to say which version this was made from');
    const files = this.#filesOf(asked.value);
    const artifact = await files.get(id.value as ArtifactId);
    if (!artifact.ok) return artifact;
    const from = { files, artifact: artifact.value, baseHash };
    const kept = await this.#turnstile.through(asked.value.caller.onBehalfOf, () =>
      this.#take(visit, asked.value, from),
    );
    return kept.ok ? ok(Response.json(kept.value.body, { status: kept.value.status })) : kept;
  }

  async #take(visit: Visit, asked: Asked<undefined>, from: Omit<Saving, 'body'>): Promise<Answer<KeptAnswer>> {
    const body = await readFile(visit.c.req.raw);
    if (!body.ok) return body;
    const content = [asked.agent, from.artifact.id, from.baseHash, sha256(body.value)];
    return keptOnce(this.#once, visit, { ...asked, content }, () => saved({ ...from, body: body.value }));
  }

  #filesOf({ caller, agent }: Asked<undefined>): Files {
    return this.#needs.files(caller, agent);
  }
}

const saved = async ({ files, artifact, baseHash, body }: Saving): Promise<Answer<KeptAnswer>> => {
  // What isn't a hash is no version of anything. It's the same answer, and the file store never has to read it.
  if (!HASH.test(baseHash)) {
    const current = { hash: artifact.hash };
    return { ok: false, error: { code: 'CONFLICT', detail: 'If-Match names no version', current } };
  }
  const { kind, privacy } = artifact;
  const done = await files.save({ ref: refOf(artifact), kind, privacy, body, baseHash });
  if (!done.ok) return done;
  const { ref, hash, version } = done.value;
  return ok({ status: 200, body: { ref, hash, version } });
};
