import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K17' } });

export const createPromptBuilder = (_needs: object): Doors['prompt'] => ({
  build: () => {
    throw new Error('not built: K17');
  },
  shorten: async () => fail(),
  outside: () => {
    throw new Error('not built: K17');
  },
});
