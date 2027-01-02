import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K20' } });

export const createNotifier = (_needs: object): Doors['notifier'] => ({
  notify: () => {
    throw new Error('not built: K20');
  },
  clear: () => {
    throw new Error('not built: K20');
  },
});

export const createMailer = (_needs: object): Doors['mailer'] => ({
  send: async () => fail(),
});
