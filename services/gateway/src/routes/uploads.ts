// POST /workspaces/:ws/uploads   one file, whole in the body. It's measured and looked at before anything is kept.
import { readFile } from '../middleware/bodies.ts';
import type { KeptAnswer, Once } from '../middleware/once.ts';
import { type Answer, badInput, ok, wrongType } from '../middleware/refusals.ts';
import type { Turnstile } from '../middleware/turnstile.ts';
import type { Asked, Entrance, Rules, Visit } from './entrance.ts';
import { typeOf } from './file-kinds.ts';
import { keptOnce, sha256 } from './kept.ts';
import type { ApiNeeds } from './needs.ts';

const RULES: Rules<undefined> = { may: { right: 'use', on: 'workspace' }, limit: 'uploads' };
const LONGEST_NAME = 255;
/** Slashes lead to other folders, control signs to nowhere, and the signs that turn the direction around can hide an ending. */
const NOT_IN_A_NAME = /[/\\\p{Cc}\u202A-\u202E\u2066-\u2069]/u;

const nameIn = (header: string | undefined): Answer<string> => {
  try {
    const name = decodeURIComponent(header ?? '').trim();
    const isName = name !== '' && name.length <= LONGEST_NAME && !/^\.+$/.test(name) && !NOT_IN_A_NAME.test(name);
    return isName ? ok(name) : badInput('X-File-Name is missing, or no name for a file');
  } catch {
    return badInput('X-File-Name cannot be read');
  }
};

/** What the routes that take a whole file share. */
export interface FileParts {
  readonly entrance: Entrance;
  readonly once: Once;
  readonly turnstile: Turnstile;
}
interface Sent extends Pick<Asked<undefined>, 'caller' | 'key'> {
  readonly name: string;
  readonly type: string;
}

export class UploadDoor {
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

  async run(visit: Visit): Promise<Answer<Response>> {
    const asked = await this.#entrance.enter(visit, RULES);
    if (!asked.ok) return asked;
    const name = nameIn(visit.c.req.header('x-file-name'));
    if (!name.ok) return name;
    visit.trail.sent = name.value;
    const { caller, key } = asked.value;
    const sent = { caller, key, name: name.value, type: visit.c.req.header('content-type') ?? '' };
    const kept = await this.#turnstile.through(caller.onBehalfOf, () => this.#take(visit, sent));
    return kept.ok ? ok(Response.json(kept.value.body, { status: kept.value.status })) : kept;
  }

  async #take(visit: Visit, sent: Sent): Promise<Answer<KeptAnswer>> {
    const body = await readFile(visit.c.req.raw);
    if (!body.ok) return body;
    const type = typeOf(sent.name, sent.type, body.value);
    if (!type) return wrongType('the name or the type says something else than the file');
    const content = [sent.name, type, sha256(body.value)];
    return keptOnce(this.#once, visit, { ...sent, content }, () => this.#keep({ ...sent, type }, body.value));
  }

  async #keep({ caller, name, type }: Sent, bytes: Uint8Array): Promise<Answer<KeptAnswer>> {
    const body = new Blob([new Uint8Array(bytes)]).stream();
    const kept = await this.#needs.files(caller).upload({ name, mime: type, body, by: caller.onBehalfOf });
    if (!kept.ok) return kept;
    const { ref, name: keptName, type: keptType, bytes: size } = kept.value;
    return ok({ status: 201, body: { ref, name: keptName, type: keptType, bytes: size } });
  }
}
