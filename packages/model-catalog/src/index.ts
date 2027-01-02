import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K06' } });

export const createModelCatalog = (_needs: object): Doors['catalog'] => ({
  candidates: () => {
    throw new Error('not built: K06');
  },
  profile: () => {
    throw new Error('not built: K06');
  },
  refresh: async () => fail(),
});
