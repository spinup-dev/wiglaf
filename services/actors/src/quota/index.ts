import type { Doors } from '../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K16' } });

export const createQuota = (_needs: object): Doors['quota'] => ({
  take: async () => fail(),
});
