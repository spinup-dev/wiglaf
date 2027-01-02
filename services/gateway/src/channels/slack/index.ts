import type { Doors } from '../../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: C02' } });

export const createAdapter = (_needs: object): Doors['adapters'][number] => ({
  provider: 'slack',
  verify: () => {
    throw new Error('not built: C02');
  },
  externalId: () => {
    throw new Error('not built: C02');
  },
  parse: async () => fail(),
  render: () => {
    throw new Error('not built: C02');
  },
  send: async () => fail(),
});
