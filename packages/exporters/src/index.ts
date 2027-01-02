import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: A05' } });

export const createExporters = (_needs: object): Doors['exporters'] => [
  { as: 'docx', kinds: ['doc'], write: async () => fail() },
];
