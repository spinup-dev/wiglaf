/** What the parts of a page hold and how they share a whole. Pure work, with no view in it. */

/** From here on a spend or a share is near its end, and says so. */
export const NEAR_SHARE = 0.8;

export const shareOf = (value: number, of: number): number => {
  if (!(of > 0)) return 0;
  return Math.min(1, Math.max(0, value / of));
};

export const percentOf = (share: number): string => `${Math.round(share * 100)}%`;

export type ProgressState = 'rest' | 'near' | 'full';
export type SpentState = 'rest' | 'near' | 'stopped';

/** The state of a share: full at the end, near from 80% of the way, resting before that. */
export const progressState = (share: number, explicit?: ProgressState): ProgressState => {
  if (explicit) return explicit;
  if (share >= 1) return 'full';
  return share >= NEAR_SHARE ? 'near' : 'rest';
};

/** The state of a spend: stopped at the limit, near from 80%, resting before that. */
export const spentState = (share: number, explicit?: SpentState): SpentState => {
  if (explicit) return explicit;
  if (share >= 1) return 'stopped';
  return share >= NEAR_SHARE ? 'near' : 'rest';
};

export type TabId = 'today' | 'tasks' | 'library';
export const TABS: readonly TabId[] = ['today', 'tasks', 'library'];

/** Which of the three tabs an address belongs to. Anything else is Today, the home of the app. */
export const tabOf = (address: string): TabId => {
  const last = address.toLowerCase().replace(/\/+$/, '').split('/').at(-1) ?? '';
  if (last === 'tasks') return 'tasks';
  if (last === 'library') return 'library';
  return 'today';
};

export type StepBarState = 'working' | 'asOf' | 'done';

/** How many of how many steps are filled, and how many there are (at least one). */
export const stepBarFill = (done: number, of: number, state: StepBarState): { count: number; filled: number } => {
  const count = Math.max(1, Math.floor(of));
  if (state === 'done') return { count, filled: count };
  return { count, filled: Math.min(count, Math.max(0, Math.floor(done))) };
};
