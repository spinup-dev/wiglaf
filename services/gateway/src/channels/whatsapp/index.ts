import type { Doors } from '../../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: C03' } });

export const createAdapter = (_needs: object): Doors['adapters'][number] => ({
  provider: 'whatsapp',
  verify: () => {
    throw new Error('not built: C03');
  },
  externalId: () => {
    throw new Error('not built: C03');
  },
  parse: async () => fail(),
  render: () => {
    throw new Error('not built: C03');
  },
  send: async () => fail(),
});
