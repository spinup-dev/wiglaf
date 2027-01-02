import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K15' } });

export const createToolBox = (_needs: object): Doors['tools'] => ({
  fixed: () => {
    throw new Error('not built: K15');
  },
  find: () => {
    throw new Error('not built: K15');
  },
  get: async () => fail(),
});
