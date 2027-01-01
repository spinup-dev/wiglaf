import type { Doors } from '../../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: C05' } });

export const createAdapter = (_needs: object): Doors['adapters'][number] => ({
  provider: 'email',
  verify: () => {
    throw new Error('not built: C05');
  },
  externalId: () => {
    throw new Error('not built: C05');
  },
  parse: async () => fail(),
  render: () => {
    throw new Error('not built: C05');
  },
  send: async () => fail(),
});
