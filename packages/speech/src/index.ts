import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: C08' } });

export const createSpeechWriter = (_needs: object): Doors['speech'] => ({
  write: async () => fail(),
});
