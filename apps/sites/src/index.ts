import type { Doors } from '../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: A04' } });

export const createSites = (_needs: object): Doors['sites'] => ({
  publish: async () => fail(),
  takeDown: async () => fail(),
});
