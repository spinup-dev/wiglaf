import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: S05' } });

export const createControl = (_needs: object): Doors['control'] => ({
  ask: async () => fail(),
  take: async () => fail(),
  input: async () => fail(),
  handBack: async () => fail(),
  helperMayLook: () => {
    throw new Error('not built: S05');
  },
});
