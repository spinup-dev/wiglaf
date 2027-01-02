import type { Doors } from '../../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: C01' } });

export const createAdapter = (_needs: object): Doors['adapters'][number] => ({
  provider: 'telegram',
  verify: () => {
    throw new Error('not built: C01');
  },
  externalId: () => {
    throw new Error('not built: C01');
  },
  parse: async () => fail(),
  render: () => {
    throw new Error('not built: C01');
  },
  send: async () => fail(),
});
