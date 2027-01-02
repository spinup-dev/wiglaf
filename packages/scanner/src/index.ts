import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: X03' } });

export const createScanner = (_needs: object): Doors['scanner'] => ({
  scan: async () => fail(),
  takeBack: () => {
    throw new Error('not built: X03');
  },
});
