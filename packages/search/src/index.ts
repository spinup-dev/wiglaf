import type { Doors } from '../../protocol/src/index.ts';

export const createSearchIndex = (_needs: object): Doors['search'] => ({
  put: () => {
    throw new Error('not built: K23');
  },
  remove: () => {
    throw new Error('not built: K23');
  },
  find: () => {
    throw new Error('not built: K23');
  },
});
