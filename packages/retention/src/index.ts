import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: E03' } });

export const createRetention = (_needs: object): Doors['retention'] => ({
  sweep: async () => fail(),
  deleteWorkspace: async () => fail(),
  deletePerson: async () => fail(),
});
