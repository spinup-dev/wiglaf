import type { Doors } from '../../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K26' } });

export const createConnector = (_needs: object): Doors['connectors'][number] => ({
  id: 'github',
  scopes: [],
  tools: () => {
    throw new Error('not built: K26');
  },
  limits: async () => fail(),
  changes: async () => fail(),
  health: async () => fail(),
});
