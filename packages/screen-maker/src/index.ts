import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K31' } });

export const createScreenMaker = (_needs: object): Doors['screens'] => ({
  make: async () => fail(),
  change: async () => fail(),
});

export const createScreenChecker = (_needs: object): Doors['screenChecker'] => ({
  check: () => {
    throw new Error('not built: K31');
  },
});
