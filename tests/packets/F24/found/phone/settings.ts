// What the phone itself knows: its theme, its letters, its direction. A test sets it in the page's address.
const asked = new URLSearchParams(globalThis.location?.search ?? '');

export type Run = { from: number; to: number; duration: number; delay: number };
export const settings = {
  scheme: asked.get('theme') === 'light' ? 'light' : 'dark',
  isLessMotion: asked.has('still'),
  isRTL: asked.get('dir') === 'rtl',
  /** How many times slower everything moves, so that the middle of a movement can be looked at. */
  slow: Number(asked.get('slow') ?? 1),
  room: asked.get('room') ?? '',
  fontScale: Number(asked.get('letters') ?? 1),
};
/** What was asked of the phone: each movement, each thing said aloud, and who listens to Back. */
export const heard: { runs: Run[]; said: string[]; backs: (() => unknown)[] } = { runs: [], said: [], backs: [] };
