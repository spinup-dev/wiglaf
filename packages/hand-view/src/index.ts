import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: S09' } });

export const createPictures = (_needs: object): Doors['pictures'] => ({
  watch: () => {
    throw new Error('not built: S09');
  },
  signal: async () => fail(),
  keep: () => {
    throw new Error('not built: S09');
  },
});
