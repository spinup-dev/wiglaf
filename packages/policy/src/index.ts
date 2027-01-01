import type { Doors } from '../../protocol/src/index.ts';

export const createPolicyGate = (_needs: object): Doors['gate'] => ({
  decide: () => {
    throw new Error('not built: K09');
  },
});
