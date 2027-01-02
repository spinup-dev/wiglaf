// 14 broken fakes for Computers (8) and Browsers (6), plus 2 capability-gating broken fakes.
import type { BrowserDriver, HandId, Lease, Result, SandboxDriver } from '../../../packages/protocol/src/index.ts';
import type { SuiteName, SuitesModule } from './built.ts';
import { type CaseResult, execute, wrap } from './runner.ts';

export type BrokenFake = {
  suite: SuiteName;
  caseId: string;
  fault: string;
  run(mod: SuitesModule): Promise<CaseResult[]>;
};

const runSandbox = (
  mod: SuitesModule,
  caseId: string,
  mutate: (base: SandboxDriver) => SandboxDriver,
): Promise<CaseResult[]> => {
  const broken = mutate(mod.fakes.sandbox());
  return execute((registrar) => mod.sandboxSuite(broken, { registrar }), [caseId]);
};

const runBrowser = (
  mod: SuitesModule,
  caseId: string,
  mutate: (base: BrowserDriver) => BrowserDriver,
): Promise<CaseResult[]> => {
  const broken = mutate(mod.fakes.browser());
  return execute((registrar) => mod.browserSuite(broken, { registrar }), [caseId]);
};

const sandboxCase = (caseId: string, fault: string, mutate: (base: SandboxDriver) => SandboxDriver): BrokenFake => ({
  suite: 'sandbox',
  caseId,
  fault,
  run: (mod) => runSandbox(mod, caseId, mutate),
});

const browserCase = (caseId: string, fault: string, mutate: (base: BrowserDriver) => BrowserDriver): BrokenFake => ({
  suite: 'browser',
  caseId,
  fault,
  run: (mod) => runBrowser(mod, caseId, mutate),
});

const acceptStaleSandbox = (base: SandboxDriver): SandboxDriver => {
  const epochs = new Map<string, number>();
  const fresh = async <T>(lease: Lease, call: (next: Lease) => Promise<Result<T>>): Promise<Result<T>> => {
    const known = Math.max(epochs.get(lease.handId) ?? 1, lease.epoch);
    epochs.set(lease.handId, known);
    const first = await call({ ...lease, epoch: known });
    if (first.ok || first.error.code !== 'STALE_LEASE') return first;
    const bumped = known + 1;
    epochs.set(lease.handId, bumped);
    return call({ ...lease, epoch: bumped });
  };
  return wrap(base, {
    async provision(spec) {
      epochs.set(spec.handId, Math.max(epochs.get(spec.handId) ?? 1, 1));
      return base.provision(spec);
    },
    start: (lease) => fresh(lease, (next) => base.start(next)),
    exec: (lease, cmd, opts) => fresh(lease, (next) => base.exec(next, cmd, opts)),
    list: (lease, path) => fresh(lease, (next) => base.list(next, path)),
    read: (lease, path) => fresh(lease, (next) => base.read(next, path)),
    write: (lease, path, body, baseHash) => fresh(lease, (next) => base.write(next, path, body, baseHash)),
    remove: (lease, path) => fresh(lease, (next) => base.remove(next, path)),
    load: (lease) => fresh(lease, (next) => base.load(next)),
    snapshot: (lease) => fresh(lease, (next) => base.snapshot(next)),
    stop: (lease) => fresh(lease, (next) => base.stop(next)),
    destroy: (lease) => fresh(lease, (next) => base.destroy(next)),
  });
};

const acceptStaleBrowser = (base: BrowserDriver): BrowserDriver => {
  const epochs = new Map<string, number>();
  const fresh = async <T>(lease: Lease, call: (next: Lease) => Promise<Result<T>>): Promise<Result<T>> => {
    const known = Math.max(epochs.get(lease.handId) ?? 1, lease.epoch);
    epochs.set(lease.handId, known);
    const first = await call({ ...lease, epoch: known });
    if (first.ok || first.error.code !== 'STALE_LEASE') return first;
    const bumped = known + 1;
    epochs.set(lease.handId, bumped);
    return call({ ...lease, epoch: bumped });
  };
  return wrap(base, {
    open: (lease, url) => fresh(lease, (next) => base.open(next, url)),
    text: (lease) => fresh(lease, (next) => base.text(next)),
    screenshot: (lease) => fresh(lease, (next) => base.screenshot(next)),
    click: (lease, target) => fresh(lease, (next) => base.click(next, target)),
    type: (lease, text, opts) => fresh(lease, (next) => base.type(next, text, opts)),
    press: (lease, key) => fresh(lease, (next) => base.press(next, key)),
    scroll: (lease, by) => fresh(lease, (next) => base.scroll(next, by)),
    back: (lease) => fresh(lease, (next) => base.back(next)),
    blockedBy: (lease) => fresh(lease, (next) => base.blockedBy(next)),
    stop: (lease) => fresh(lease, (next) => base.stop(next)),
  });
};

export const BROKEN_COMPUTE_FAKES: readonly BrokenFake[] = [
  sandboxCase('SB-01', 'provision twice with the same handId returns a different machine', (base) => {
    const seen = new Map<string, number>();
    return wrap(base, {
      provision(spec) {
        const count = (seen.get(spec.handId) ?? 0) + 1;
        seen.set(spec.handId, count);
        const handId = count === 1 ? spec.handId : (`${spec.handId}-dup-${count}` as HandId);
        return base.provision({ ...spec, handId });
      },
    });
  }),
  sandboxCase('SB-03', 'provision with a second handId reuses the first machine and its files', (base) => {
    let firstHandId: HandId | undefined;
    return wrap(base, {
      provision(spec) {
        firstHandId ??= spec.handId;
        return base.provision({ ...spec, handId: firstHandId });
      },
    });
  }),
  sandboxCase('SB-07', 'exec merges stderr into stdout instead of keeping them separate', (base) =>
    wrap(base, {
      async exec(lease, command, opts) {
        const res = await base.exec(lease, command, opts);
        if (!res.ok) return res;
        return { ok: true, value: { ...res.value, stdout: `${res.value.stdout}${res.value.stderr}`, stderr: '' } };
      },
    }),
  ),
  sandboxCase('SB-08', 'exec turns a non-zero exit code into an error instead of an answer', (base) =>
    wrap(base, {
      async exec(lease, command, opts) {
        const res = await base.exec(lease, command, opts);
        if (res.ok && res.value.exitCode !== 0) {
          return { ok: false, error: { code: 'INTERNAL', detail: `exit ${res.value.exitCode}` } };
        }
        return res;
      },
    }),
  ),
  sandboxCase('SB-09', 'exec ignores idempotencyKey and runs the command twice', (base) => {
    let seq = 0;
    return wrap(base, {
      exec(lease, command, opts) {
        seq += 1;
        return base.exec(lease, command, { ...opts, idempotencyKey: `${opts.idempotencyKey}-${seq}` });
      },
    });
  }),
  sandboxCase('SB-12', 'exec drops onOutput so no chunks stream', (base) =>
    wrap(base, {
      exec(lease, command, opts) {
        const { onOutput: _drop, ...rest } = opts;
        return base.exec(lease, command, rest);
      },
    }),
  ),
  sandboxCase('SB-19', 'write ignores baseHash and overwrites instead of returning CONFLICT', (base) =>
    wrap(base, {
      write(lease, path, body) {
        return base.write(lease, path, body);
      },
    }),
  ),
  sandboxCase('SB-32', 'driver accepts a stale lease epoch instead of returning STALE_LEASE', acceptStaleSandbox),

  browserCase('BR-01', 'open reports the initial address instead of the final redirected address', (base) =>
    wrap(base, {
      async open(lease, url) {
        const res = await base.open(lease, url);
        return res.ok ? { ok: true, value: { ...res.value, finalUrl: url } } : res;
      },
    }),
  ),
  browserCase('BR-04', 'open allows internal addresses instead of returning SSRF_BLOCKED', (base) =>
    wrap(base, {
      async open(lease, url) {
        const res = await base.open(lease, url);
        if (!res.ok && res.error.code === 'SSRF_BLOCKED') {
          return { ok: true, value: { title: 'Internal', finalUrl: url } };
        }
        return res;
      },
    }),
  ),
  browserCase('BR-08', 'text fails to mark page content as untrusted', (base) =>
    wrap(base, {
      async text(lease) {
        const res = await base.text(lease);
        if (!res.ok) return res;
        return { ok: true, value: { ...res.value, untrusted: false as unknown as true } };
      },
    }),
  ),
  browserCase('BR-11', 'screenshot reports zero dimensions', (base) =>
    wrap(base, {
      async screenshot(lease) {
        const res = await base.screenshot(lease);
        return res.ok ? { ok: true, value: { ...res.value, width: 0, height: 0 } } : res;
      },
    }),
  ),
  browserCase('BR-22', 'blockedBy returns null on captcha, login, 2fa and payment pages', (base) =>
    wrap(base, {
      async blockedBy() {
        return { ok: true, value: null };
      },
    }),
  ),
  browserCase('BR-28', 'driver accepts a stale lease epoch instead of returning STALE_LEASE', acceptStaleBrowser),
];

export const runBrokenNoCopiesSandbox = (mod: SuitesModule): Promise<CaseResult[]> => {
  const base = mod.fakes.sandbox({ can: { copies: false } });
  const broken = wrap(base, {
    async snapshot() {
      return { ok: true, value: { snapshotId: 'should-have-been-refused' } };
    },
  });
  return execute((registrar) => mod.sandboxSuite(broken, { registrar, can: { copies: false } }), ['SB-30']);
};

export const runBrokenNoClickBrowser = (mod: SuitesModule): Promise<CaseResult[]> => {
  const base = mod.fakes.browser({ can: { click: false, signIn: false, watch: false } });
  const broken = wrap(base, {
    async click() {
      return { ok: true, value: undefined };
    },
  });
  return execute((registrar) => mod.browserSuite(broken, { registrar }), ['BR-13']);
};
