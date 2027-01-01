import type { Doors } from '../../protocol/src/index.ts';

export const createCommandBus = (_needs: object): Doors['bus'] => ({
  run: () => {
    throw new Error('not built: F09');
  },
  list: () => {
    throw new Error('not built: F09');
  },
});
