// F18 makes the phone's picture check. It needs F08, and F08 needs F24 and F25, which have phone pictures themselves.
// So until F18 is built nobody can look at them, and the gate says so, one by one, in place of stopping the work that F18 waits for.
// It ends by itself: once F18-build is in, or its runner is there, each one is asked for.
// F18-check has to run every phone picture and movement of F24, F25 and F08, since those packets went in without:
// GATE_BASE=main pnpm gate F24-check, and the same for F25 and F08. Then this file can go.
import { read, readJson, there } from '../repo/run.ts';
import type { Job, Test } from './job.ts';

export const PHONE = 'tests/visual/phone/run.ts';
/** All that the first door does. Any other runner has to look, also one that is empty, crashes or can't be started. */
const FIRST_DOOR = "throw new Error('not built: F18');";
const isFirstDoor = (): boolean =>
  there(PHONE) &&
  read(PHONE)
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('//'))
    .join('\n') === FIRST_DOOR;
const isMerged = (): boolean => readJson<{ merged: string[] }>('build/ledger.json').merged.includes('F18-build');
/** What F18 waits for. Every other packet with a phone picture waits for F18, so it's never let off, and neither is F18. */
const F18_WAITS_FOR = new Set(['F24', 'F25', 'F08']);
export const isBeforeF18 = ({ packet }: Job): boolean => F18_WAITS_FOR.has(packet.id) && !isMerged() && isFirstDoor();

/** Said in CI too: no machine has this check yet. */
export const phoneNotes = (job: Job, ofPhone: Test[]): string[] =>
  ofPhone.length && isBeforeF18(job)
    ? [
        `NOBODY HAS LOOKED AT ${ofPhone.length} phone pictures and movements of ${job.packet.id}. F18, which looks at them, isn't built, and has to run each of these:`,
        ...ofPhone.map((t) => `  not looked at: ${t.id}`),
      ]
    : [];
