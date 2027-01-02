// The sample docs block: a file store block. Non-platform blocks must never receive
// ctx.work / ctx.shared / ctx.doors, which the probe records.
import type {
  BlockCommand,
  BlockContext,
  BlockManifest,
  InputOf,
  OutputOf,
  Ref,
} from '../../../packages/protocol/src/index.ts';
import { io, type SampleProbes } from './sample-shared.ts';

export const makeDocsBlock = (probes: SampleProbes): BlockManifest => {
  const previousBodies = new Map<Ref, Uint8Array>();
  const checkPlatformHidden = (ctx: BlockContext): void => {
    if (ctx.work !== undefined || ctx.shared !== undefined || ctx.doors !== undefined) {
      probes.nonPlatformSawStores = true;
    }
  };

  const get: BlockCommand<InputOf<'docs.get'>, OutputOf<'docs.get'>> = {
    id: 'docs.get',
    version: '1',
    title: () => 'Read document',
    ...io('docs.get'),
    risk: 'read',
    usedBy: 'both',
    run: async (ctx, input) => {
      checkPlatformHidden(ctx);
      const found = await ctx.files.read(input.ref);
      if (!found.ok) return found;
      const text = new TextDecoder().decode(found.value.body);
      return { ok: true, value: { title: 'Doc', hash: found.value.hash, blocks: [text] } };
    },
  };

  const changeDoc: BlockCommand<InputOf<'docs.change'>, OutputOf<'docs.change'>> = {
    id: 'docs.change',
    version: '1',
    title: () => 'Edit document',
    ...io('docs.change'),
    risk: 'change',
    usedBy: 'both',
    run: async (ctx, input) => {
      checkPlatformHidden(ctx);
      const before = await ctx.files.read(input.ref);
      previousBodies.set(input.ref, before.ok ? before.value.body : new Uint8Array());
      const body = new TextEncoder().encode(JSON.stringify(input.ops));
      const saved = await ctx.files.save(input.ref, body, { kind: 'doc', title: 'Venue brief' });
      if (!saved.ok) return saved;
      return { ok: true, value: { hash: saved.value.hash, version: saved.value.version } };
    },
    undo: async (ctx, input) => {
      const before = previousBodies.get(input.ref) ?? new Uint8Array();
      await ctx.files.save(input.ref, before, { kind: 'doc', title: 'Venue brief' });
      return { ok: true, value: undefined };
    },
  };

  return {
    id: 'docs',
    version: '1.0.0',
    name: 'Docs',
    icon: 'doc',
    stores: 'files',
    pages: [{ path: '/docs', size: 'page' }],
    bar: 'pinned',
    settings: { title: 'Documents', order: 10 },
    items: [
      {
        type: 'doc',
        exportAs: ['docx', 'pdf', 'md'],
        artifactKind: 'doc',
        card: async (ctx, ref) => {
          checkPlatformHidden(ctx);
          const found = await ctx.files.read(ref);
          if (!found.ok) return { ok: false, error: { code: 'NOT_FOUND', detail: ref } };
          return {
            ok: true,
            value: {
              ref,
              title: 'Venue brief',
              lines: [new TextDecoder().decode(found.value.body)],
              buttons: [{ label: 'Open doc', action: { kind: 'open', ref } }],
            },
          };
        },
      },
    ],
    commands: [get, changeDoc],
    events: ['docs.changed'],
  };
};
