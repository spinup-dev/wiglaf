import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K13' } });

export const createFileStore = (_needs: object): Doors['store'] => ({
  put: () => {
    throw new Error('not built: K13');
  },
  get: async () => fail(),
  signedUrl: () => {
    throw new Error('not built: K13');
  },
  delete: () => {
    throw new Error('not built: K13');
  },
  deleteAll: () => {
    throw new Error('not built: K13');
  },
});

export const createFiles = (_needs: object): Doors['files'] => ({
  get: async () => fail(),
  read: async () => fail(),
  save: async () => fail(),
  upload: async () => fail(),
  versions: () => {
    throw new Error('not built: K13');
  },
  goBack: async () => fail(),
});
