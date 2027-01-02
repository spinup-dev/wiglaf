import type { SandboxDriver } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: D06' } });

export const createDriver = (_needs: object): SandboxDriver => ({
  id: 'sandbox-companion',
  provision: async () => fail(),
  start: async () => fail(),
  exec: async () => fail(),
  list: async () => fail(),
  read: async () => fail(),
  write: async () => fail(),
  remove: async () => fail(),
  load: async () => fail(),
  snapshot: async () => fail(),
  stop: async () => fail(),
  destroy: async () => fail(),
  machines: async () => fail(),
});
