import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K14' } });

export const createMemory = (_needs: object): Doors['memory'] => ({
  find: () => {
    throw new Error('not built: K14');
  },
  save: async () => fail(),
  fix: async () => fail(),
  forget: async () => fail(),
});
