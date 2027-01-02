import type { BrowserDriver } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: S07' } });

export const createDriver = (_needs: object): BrowserDriver => ({
  id: 'browser-fetch',
  can: { click: false, signIn: false, watch: false },
  open: async () => fail(),
  text: async () => fail(),
  screenshot: async () => fail(),
  click: async () => fail(),
  type: async () => fail(),
  press: async () => fail(),
  scroll: async () => fail(),
  back: async () => fail(),
  blockedBy: async () => fail(),
  stop: async () => fail(),
});
