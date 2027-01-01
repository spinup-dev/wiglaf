import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K05' } });

export const createModelRouter = (_needs: object): Doors['router'] => ({
  stream: async () => fail(),
});
