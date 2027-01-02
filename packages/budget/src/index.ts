import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K11' } });

export const createBudget = (_needs: object): Doors['budget'] => ({
  hold: async () => fail(),
  within: async () => fail(),
  takeUnits: async () => fail(),
  recordOwnUse: () => {
    throw new Error('not built: K11');
  },
});
