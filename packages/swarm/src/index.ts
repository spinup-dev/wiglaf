import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K28' } });

export const createSwarm = (_needs: object): Doors['swarm'] => ({
  run: async () => fail(),
});
