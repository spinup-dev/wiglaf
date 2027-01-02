import type { Doors } from '../../protocol/src/index.ts';

export const createRedactor = (_needs: object): Doors['redactor'] => ({
  clean: () => {
    throw new Error('not built: K10');
  },
  stream: () => {
    throw new Error('not built: K10');
  },
});
