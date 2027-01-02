// The sample records block: a base store block. Adds rows, and a consequential bulk remove.
import type {
  BaseId,
  BlockCommand,
  BlockContext,
  BlockManifest,
  InputOf,
  OutputOf,
  RecordId,
  RecordRow,
} from '../../../packages/protocol/src/index.ts';
import { baseId, refOf } from './fakes.ts';
import { io, type SampleProbes } from './sample-shared.ts';

export const SALES_BASE: BaseId = baseId('base-sales');

export const makeRecordsBlock = (probes: SampleProbes): BlockManifest => {
  let seq = 0;
  const checkPlatformHidden = (ctx: BlockContext): void => {
    if (ctx.work !== undefined || ctx.shared !== undefined || ctx.doors !== undefined) {
      probes.nonPlatformSawStores = true;
    }
  };

  const add: BlockCommand<InputOf<'records.add'>, OutputOf<'records.add'>> = {
    id: 'records.add',
    version: '1',
    title: () => 'Add customer',
    ...io('records.add'),
    risk: 'change',
    usedBy: 'both',
    run: async (ctx, input) => {
      checkPlatformHidden(ctx);
      seq += 1;
      const id = `rec-${seq}` as RecordId;
      const row: RecordRow = {
        id,
        ref: refOf('records', 'customer', id),
        values: input.values,
        revision: 1,
        updatedAt: ctx.now(),
      };
      await ctx.base(input.baseId).write('INSERT', [row]);
      return { ok: true, value: row };
    },
    undo: async (ctx, input, output) => {
      await ctx.base(input.baseId).write('DELETE', [output.id]);
      return { ok: true, value: undefined };
    },
  };

  const remove: BlockCommand<InputOf<'records.remove'>, OutputOf<'records.remove'>> = {
    id: 'records.remove',
    version: '1',
    title: (input) => `Delete ${input.refs.length} customers?`,
    ...io('records.remove'),
    risk: 'consequential',
    usedBy: 'both',
    effect: async (_ctx, input) => ({
      yesLabel: `Delete ${input.refs.length} customer`,
      destination: 'Customers',
      recipients: [],
      files: [],
    }),
    run: async (ctx, input) => {
      checkPlatformHidden(ctx);
      probes.recordsRemoved += input.refs.length;
      for (const ref of input.refs) {
        await ctx.base(SALES_BASE).write('DELETE', [ref.split('/').at(-1)]);
      }
      return { ok: true, value: undefined };
    },
  };

  return {
    id: 'records',
    version: '1.0.0',
    name: 'Customers',
    icon: 'table',
    stores: 'base',
    pages: [{ path: '/records', size: 'page' }],
    bar: 'pinned',
    settings: { title: 'Records', order: 30 },
    items: [
      {
        type: 'customer',
        exportAs: ['csv', 'xlsx'],
        card: async (ctx, ref) => {
          checkPlatformHidden(ctx);
          const rows = await ctx.base(SALES_BASE).read('SELECT');
          if (!rows.ok) return { ok: false, error: { code: 'NOT_FOUND', detail: ref } };
          const found = (rows.value as RecordRow[]).find((r) => r.ref === ref);
          if (!found) return { ok: false, error: { code: 'NOT_FOUND', detail: ref } };
          return {
            ok: true,
            value: {
              ref,
              title: String(found.values.name ?? 'Customer'),
              lines: [String(found.values.stage ?? 'Lead')],
              buttons: [{ label: 'Open customer', action: { kind: 'open', ref } }],
            },
          };
        },
      },
    ],
    commands: [add, remove],
    events: ['records.changed'],
  };
};
