import type { Doors } from '../../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: C04' } });

export const createAdapter = (_needs: object): Doors['adapters'][number] => ({
  provider: 'discord',
  verify: () => {
    throw new Error('not built: C04');
  },
  externalId: () => {
    throw new Error('not built: C04');
  },
  parse: async () => fail(),
  render: () => {
    throw new Error('not built: C04');
  },
  send: async () => fail(),
});
