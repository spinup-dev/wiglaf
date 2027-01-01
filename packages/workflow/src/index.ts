import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K30' } });

export const createWorkflowEngine = (_needs: object): Doors['workflows'] => ({
  start: async () => fail(),
  resume: async () => fail(),
  stop: async () => fail(),
});
