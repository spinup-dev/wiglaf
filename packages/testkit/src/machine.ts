import type { ExecResult, HandId, Result } from '../../protocol/src/index.ts';
import { encode, fail, ok, okVoid, sha256Hex } from './core.ts';
import { Once } from './once.ts';

type StoredFile = { body: Uint8Array; hash: string };
export type Listed = { path: string; kind: 'file' | 'folder'; bytes: number };
export type ExecOptions = { timeoutMs: number; maxBytes?: number; signal?: AbortSignal };
/** SBX-3: longer output goes to a file, and the end of it comes back. */
const MOST_BYTES = 8 * 1024 * 1024;

/** SB-22: a path stays inside the work folder. '.' is the folder itself. */
export const insideOf = (path: string): Result<string> => {
  const parts = path.split('/').filter((part) => part !== '' && part !== '.');
  const isOut = path.startsWith('/') || path.includes('\0') || parts.includes('..');
  return isOut ? fail('BAD_INPUT', `${path} leads out of the work folder`) : ok(parts.join('/'));
};

/** The files of one machine. */
export class Disk {
  readonly #files: Map<string, StoredFile>;

  constructor(from?: Disk) {
    this.#files = new Map(from ? from.#files : []);
  }

  read(path: string): Result<StoredFile> {
    const file = this.#files.get(path);
    return file ? ok({ ...file, body: file.body.slice() }) : fail('NOT_FOUND', `no file ${path}`);
  }

  async write(path: string, body: Uint8Array, baseHash?: string): Promise<Result<{ hash: string }>> {
    if (path === '') return fail('BAD_INPUT', 'a file needs a name');
    const own = body.slice();
    const hash = await sha256Hex(own);
    const now = this.#files.get(path)?.hash;
    if (baseHash !== undefined && baseHash !== now) {
      return fail('CONFLICT', 'someone wrote in between', now === undefined ? {} : { current: { hash: now } });
    }
    this.#files.set(path, { body: own, hash });
    return ok({ hash });
  }

  remove(path: string): Result<void> {
    return this.#files.delete(path) ? okVoid() : fail('NOT_FOUND', `no file ${path}`);
  }

  /** What lies directly in a folder. A folder is there as long as something is in it. */
  list(folder: string): Result<readonly Listed[]> {
    const start = folder === '' ? '' : `${folder}/`;
    const rows = new Map<string, Listed>();
    for (const [path, { body }] of this.#files) {
      if (!path.startsWith(start)) continue;
      const [name = '', ...deeper] = path.slice(start.length).split('/');
      const isFile = deeper.length === 0;
      rows.set(name, { path: start + name, kind: isFile ? 'file' : 'folder', bytes: isFile ? body.length : 0 });
    }
    return folder !== '' && rows.size === 0 ? fail('NOT_FOUND', `no folder ${folder}`) : ok([...rows.values()]);
  }

  get bytes(): number {
    return [...this.#files.values()].reduce((sum, { body }) => sum + body.length, 0);
  }
}

/** It knows `echo`, `exit` and `sleep`. Anything else ends well and says nothing. */
const ran = (command: string, { timeoutMs, signal }: ExecOptions): ExecResult => {
  if (signal?.aborted) return { exitCode: 130, stdout: '', stderr: '', stoppedBy: 'signal' };
  const [, word = '', rest = ''] = /^(\w+) ?([\s\S]*)$/.exec(command) ?? [];
  if (word === 'sleep' && Number(rest) * 1000 > timeoutMs) {
    return { exitCode: 124, stdout: '', stderr: '', stoppedBy: 'timeout' };
  }
  return { exitCode: word === 'exit' ? Number(rest) : 0, stdout: word === 'echo' ? `${rest}\n` : '', stderr: '' };
};

/** One rented computer. */
export class Machine {
  readonly externalId: string;
  readonly handId: HandId;
  readonly startedAt: number;
  readonly disk: Disk;
  state: 'starting' | 'running' | 'stopped' = 'starting';
  epoch = 1;
  readonly #ran = new Once<ExecResult>();

  constructor(p: { externalId: string; handId: HandId; startedAt: number; disk?: Disk | undefined }) {
    this.externalId = p.externalId;
    this.handId = p.handId;
    this.startedAt = p.startedAt;
    this.disk = new Disk(p.disk);
  }

  /** The same key runs once, and gives the first answer again. */
  async exec(
    command: string,
    key: string,
    o: ExecOptions & { onOutput?: (text: string) => void },
  ): Promise<Result<ExecResult>> {
    let whole = '';
    const once = this.#ran.run(key, command, () => {
      const result = ran(command, o);
      whole = result.stdout;
      return result;
    });
    if (!once.ok) return once;
    if (whole) o.onOutput?.(whole);
    return ok(await this.#cut(once.value, key, o.maxBytes ?? MOST_BYTES));
  }

  async #cut(result: ExecResult, key: string, most: number): Promise<ExecResult> {
    const all = encode(result.stdout);
    if (all.length <= most) return { ...result };
    const spilledTo = `.output/${encodeURIComponent(key)}.txt`;
    await this.disk.write(spilledTo, all);
    // A letter that was cut in the middle is left out.
    const end = new TextDecoder().decode(all.slice(all.length - most)).replace(/^\uFFFD+/, '');
    return { ...result, stdout: end, spilledTo };
  }
}
