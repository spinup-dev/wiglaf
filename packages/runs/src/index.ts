import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K22' } });

export const createRuns = (_needs: object): Doors['runs'] => ({
  start: async () => fail(),
  control: async () => fail(),
  tell: async () => fail(),
  watch: () => {
    throw new Error('not built: K22');
  },
  frame: () => {
    throw new Error('not built: K22');
  },
});
