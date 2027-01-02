// What Chromium writes down about itself while something happens, with the time that its main thread really worked.
//
// A computer slowed 4 times needs 4 times as long for the same work. That can be worked out from the work, or be made to happen by stopping the
// thread again and again. On a machine with other work only the first gives the same number twice, so that's what the load tests do.
import type { Page } from '@playwright/test';

/** MOV-7: "a computer slowed 4 times". */
export const SLOWER = 4;
export type Noted = {
  name: string;
  pid: number;
  tid: number;
  /** When it was, in microseconds. */
  ts: number;
  /** How long its thread had worked until then, in microseconds. Waiting, and the work of others, isn't in it. */
  tts?: number;
};
const CATEGORIES = ['blink.user_timing', 'devtools.timeline'];

/** Everything that was noted during `act`. */
export const traced = async (page: Page, act: () => Promise<unknown>): Promise<Noted[]> => {
  const session = await page.context().newCDPSession(page);
  const all: Noted[] = [];
  session.on('Tracing.dataCollected', ({ value }) => all.push(...(value as unknown as Noted[])));
  await session.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: { includedCategories: CATEGORIES },
  });
  await act();
  const whole = new Promise((done) => session.once('Tracing.tracingComplete', done));
  await session.send('Tracing.end');
  await whole;
  await session.detach();
  return all.sort((a, b) => a.ts - b.ts);
};

/** Milliseconds that the thread worked between two notes, on this machine. */
export const workBetween = (from: Noted, to: Noted): number => {
  if (from.tts === undefined || to.tts === undefined)
    throw new Error('This Chromium doesn’t note how long a thread worked');
  return (to.tts - from.tts) / 1000;
};
export const waitedBetween = (from: Noted, to: Noted): number => (to.ts - from.ts) / 1000 - workBetween(from, to);
