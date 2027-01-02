import type { Doors } from '../../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: C06' } });

export const createAdapter = (_needs: object): Doors['adapters'][number] => ({
  provider: 'imessage',
  verify: () => {
    throw new Error('not built: C06');
  },
  externalId: () => {
    throw new Error('not built: C06');
  },
  parse: async () => fail(),
  render: () => {
    throw new Error('not built: C06');
  },
  send: async () => fail(),
});
