import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: X02' } });

export const createPlugins = (_needs: object): Doors['plugins'] => ({
  install: async () => fail(),
  update: async () => fail(),
  remove: async () => fail(),
});
