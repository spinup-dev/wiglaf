import type { Doors } from '../../protocol/src/index.ts';

const fail = () => ({ ok: false as const, error: { code: 'INTERNAL' as const, detail: 'not built: K02' } });

export const createActorDoor = (_needs: object): Doors['actors'] => ({
  send: async () => fail(),
  run: () => {
    throw new Error('not built: K02');
  },
  request: async () => fail(),
  receipt: async () => fail(),
  drop: () => {
    throw new Error('not built: K02');
  },
  destroy: async () => fail(),
});
