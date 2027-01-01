import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K21' } });

export const createAccess = (_needs: object): Doors['access'] => ({
  require: async () => fail(),
  shut: () => {
    throw new Error('not built: K21');
  },
});
