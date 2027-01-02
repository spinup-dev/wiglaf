import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: E06' } });

export const createPlans = (_needs: object): Doors['plans'] => ({
  limits: () => {
    throw new Error('not built: E06');
  },
  changed: () => {
    throw new Error('not built: E06');
  },
});

export const createPayments = (_needs: object): Doors['payments'] => ({
  openCheckout: async () => fail(),
  openPortal: async () => fail(),
  overview: async () => fail(),
  setSeats: async () => fail(),
  parse: async () => fail(),
});
