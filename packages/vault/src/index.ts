import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K08' } });

export const createVault = (_needs: object): Doors['vault'] => ({
  begin: async () => fail(),
  finish: async () => fail(),
  withToken: async () => fail(),
  disconnect: async () => fail(),
});
