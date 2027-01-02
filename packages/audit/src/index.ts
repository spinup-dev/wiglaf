import type { Doors } from '../../protocol/src/index.ts';

export const createAudit = (_needs: object): Doors['audit'] => ({
  append: () => {
    throw new Error('not built: K12');
  },
});
