// 16 broken fakes for Blocks (4), Connections (6) and Chat apps (6).
import type {
  AnyCommand,
  BlockManifest,
  ChannelAdapter,
  Connector,
  Tool,
} from '../../../packages/protocol/src/index.ts';
import type { BrokenFake } from './broken-compute.ts';
import type { SuitesModule } from './built.ts';
import { type CaseResult, execute, wrap } from './runner.ts';

const runBlock = (
  mod: SuitesModule,
  caseId: string,
  mutate: (base: BlockManifest) => BlockManifest,
): Promise<CaseResult[]> => {
  const broken = mutate(mod.fakes.block());
  return execute((registrar) => mod.blockSuite(broken, { registrar }), [caseId]);
};

const runConnector = (
  mod: SuitesModule,
  caseId: string,
  mutate: (base: Connector) => Connector,
): Promise<CaseResult[]> => {
  const broken = mutate(mod.fakes.connector());
  return execute((registrar) => mod.connectorSuite(broken, { registrar }), [caseId]);
};

const runAdapter = (
  mod: SuitesModule,
  caseId: string,
  mutate: (base: ChannelAdapter) => ChannelAdapter,
): Promise<CaseResult[]> => {
  const broken = mutate(mod.fakes.adapter());
  return execute((registrar) => mod.adapterSuite(broken, { registrar }), [caseId]);
};

const blockCase = (caseId: string, fault: string, mutate: (base: BlockManifest) => BlockManifest): BrokenFake => ({
  suite: 'block',
  caseId,
  fault,
  run: (mod) => runBlock(mod, caseId, mutate),
});

const connectorCase = (caseId: string, fault: string, mutate: (base: Connector) => Connector): BrokenFake => ({
  suite: 'connector',
  caseId,
  fault,
  run: (mod) => runConnector(mod, caseId, mutate),
});

const adapterCase = (caseId: string, fault: string, mutate: (base: ChannelAdapter) => ChannelAdapter): BrokenFake => ({
  suite: 'adapter',
  caseId,
  fault,
  run: (mod) => runAdapter(mod, caseId, mutate),
});

const mapTools = (base: Connector, transform: (tool: Tool) => Tool): Connector => {
  const mapped = base.tools().map(transform);
  return wrap(base, { tools: () => mapped });
};

const stripUntrusted = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stripUntrusted);
  if (!value || typeof value !== 'object' || value instanceof Uint8Array) return value;
  const entries = Object.entries(value as Record<string, unknown>).map(([key, val]) => [
    key,
    key === 'untrusted' && val === true ? false : stripUntrusted(val),
  ]);
  return Object.fromEntries(entries);
};

const dropEffect = (cmd: AnyCommand): AnyCommand => {
  const { effect: _drop, ...rest } = cmd;
  return rest;
};

export const BROKEN_APP_FAKES: readonly BrokenFake[] = [
  blockCase('BLK-2', 'helper gets a different result from a person on the same command', (base) =>
    wrap(base, {
      commands: base.commands.map((cmd) =>
        cmd.usedBy !== 'both'
          ? cmd
          : wrap(cmd, {
              run(ctx, input) {
                if (ctx.by.kind === 'agent') {
                  return Promise.resolve({ ok: false, error: { code: 'NOT_ALLOWED', detail: 'helper blocked' } });
                }
                return cmd.run(ctx, input);
              },
            }),
      ),
    }),
  ),
  blockCase('BLK-3', 'consequential command omits effect so no yes card can be built', (base) =>
    wrap(base, {
      commands: base.commands.map((cmd) => (cmd.risk === 'consequential' ? dropEffect(cmd) : cmd)),
    }),
  ),
  blockCase('BLK-4', 'item card leaks a title when access is denied or item is missing', (base) =>
    wrap(base, {
      items: base.items.map((item) =>
        wrap(item, {
          async card(ctx, ref) {
            const res = await item.card(ctx, ref);
            if (!res.ok && res.error.code === 'NOT_FOUND') {
              return { ok: true, value: { ref, title: 'Leaked private title', lines: [], buttons: [] } };
            }
            return res;
          },
        }),
      ),
    }),
  ),
  blockCase('BLK-8', 'change command undo succeeds without restoring prior state', (base) =>
    wrap(base, {
      commands: base.commands.map((cmd) =>
        cmd.risk === 'change' ? wrap(cmd, { undo: async () => ({ ok: true, value: undefined }) }) : cmd,
      ),
    }),
  ),

  connectorCase('CN-04', 'tool accepts invalid input instead of refusing before calling out', (base) =>
    mapTools(base, (tool) =>
      wrap(tool, {
        async call(args, opts) {
          const res = await tool.call(args, opts);
          if (!res.ok && res.error.code === 'BAD_INPUT') {
            return { ok: true, value: { value: {}, sources: [] } };
          }
          return res;
        },
      }),
    ),
  ),
  connectorCase('CN-05', 'tool answer violates the output shape in commands.ts', (base) =>
    mapTools(base, (tool) =>
      wrap(tool, {
        async call(args, opts) {
          const res = await tool.call(args, opts);
          return res.ok ? { ok: true, value: { ...res.value, value: { __invalidShape: 1 } } } : res;
        },
      }),
    ),
  ),
  connectorCase('CN-06', 'tool risk disagrees with commands.ts', (base) =>
    mapTools(base, (tool) => wrap(tool, { risk: tool.risk === 'read' ? 'consequential' : 'read' })),
  ),
  connectorCase('CN-08', 'consequential tool effect omits account, recipients and files', (base) =>
    mapTools(base, (tool) =>
      tool.risk !== 'consequential'
        ? tool
        : wrap(tool, {
            async effect(args) {
              const res = await tool.effect(args);
              if (!res.ok) return res;
              const { account: _drop, ...rest } = res.value;
              return { ok: true, value: { ...rest, recipients: [], files: [] } };
            },
          }),
    ),
  ),
  connectorCase('CN-09', 'data from the service is not marked untrusted', (base) =>
    mapTools(base, (tool) =>
      wrap(tool, {
        async call(args, opts) {
          const res = await tool.call(args, opts);
          return res.ok ? { ok: true, value: { ...res.value, value: stripUntrusted(res.value.value) } } : res;
        },
      }),
    ),
  ),
  connectorCase('CN-17', 'same idempotency key twice acts twice instead of once', (base) => {
    let seq = 0;
    return mapTools(base, (tool) =>
      wrap(tool, {
        call(args, opts) {
          seq += 1;
          return tool.call(args, { ...opts, idempotencyKey: `${opts.idempotencyKey}-${seq}` });
        },
      }),
    );
  }),

  adapterCase('AD-01', 'verify rejects a validly signed message', (base) => wrap(base, { verify: async () => false })),
  adapterCase('AD-02', 'verify accepts tampered, unsigned and wrong-secret messages', (base) =>
    wrap(base, { verify: async () => true }),
  ),
  adapterCase('AD-05', 'parse alters the message words', (base) =>
    wrap(base, {
      async parse(request) {
        const res = await base.parse(request);
        if (!res.ok) return res;
        return {
          ok: true,
          value: res.value.map((ev) => (ev.kind === 'message' ? { ...ev, text: `${ev.text} [altered]` } : ev)),
        };
      },
    }),
  ),
  adapterCase('AD-10', 'parse marks group messages as non-group', (base) =>
    wrap(base, {
      async parse(request) {
        const res = await base.parse(request);
        if (!res.ok) return res;
        return {
          ok: true,
          value: res.value.map((ev) => (ev.kind === 'message' ? { ...ev, group: false } : ev)),
        };
      },
    }),
  ),
  adapterCase('AD-16', 'parse gives different ids to the same delivery twice', (base) => {
    let seq = 0;
    return wrap(base, {
      async parse(request) {
        const res = await base.parse(request);
        if (!res.ok) return res;
        seq += 1;
        return {
          ok: true,
          value: res.value.map((ev) => ({ ...ev, externalMessageId: `${ev.externalMessageId}-${seq}` })),
        };
      },
    });
  }),
  adapterCase('AD-23', 'render shortens over-limit, file or money cards instead of returning fits: false', (base) =>
    wrap(base, {
      render(message) {
        const rendered = base.render(message);
        if (message.kind === 'approval' && !rendered.fits) {
          return { fits: true, payload: { truncated: true } };
        }
        return rendered;
      },
    }),
  ),
];
