import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: S01' } });

export const createHands = (_needs: object): Doors['hands'] => ({
  pickTier: () => {
    throw new Error('not built: S01');
  },
  take: async () => fail(),
  again: async () => fail(),
  handOver: async () => fail(),
  used: async () => fail(),
  stop: async () => fail(),
  destroy: async () => fail(),
  sweep: () => {
    throw new Error('not built: S01');
  },
});
