import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K07' } });

export const createNetGuard = (_needs: object): Doors['net'] => ({
  fetch: async () => fail(),
});
