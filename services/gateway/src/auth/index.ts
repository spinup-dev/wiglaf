import type { Doors } from '../../../../packages/protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K03' } });

export const createSessions = (_needs: object): Doors['sessions'] => ({
  caller: async () => fail(),
  end: () => {
    throw new Error('not built: K03');
  },
  welcome: async () => fail(),
});
