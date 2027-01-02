import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K19' } });

export const createWatches = (_needs: object): Doors['watches'] => ({
  set: async () => fail(),
  remove: async () => fail(),
  runNow: async () => fail(),
  pauseAll: () => {
    throw new Error('not built: K19');
  },
});
