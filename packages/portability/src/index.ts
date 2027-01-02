import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: E07' } });

export const createPortability = (_needs: object): Doors['portability'] => ({
  exportAll: async () => fail(),
  bringIn: async () => fail(),
});
