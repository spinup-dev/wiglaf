// One W01 test at a time, also over several workers of Playwright.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../../..');
export const OUT = join(ROOT, 'test-results/w01');
const LOCK = join(OUT, 'turn');
const LOOK_AGAIN_MS = 200;

export const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const holder = (): number => {
  try {
    return Number(readFileSync(join(LOCK, 'pid'), 'utf8'));
  } catch {
    // Taken a moment ago, and not signed yet.
    return process.pid;
  }
};
const take = (): boolean => {
  try {
    mkdirSync(LOCK);
    writeFileSync(join(LOCK, 'pid'), String(process.pid));
    return true;
  } catch {
    return false;
  }
};
const release = (): void => rmSync(LOCK, { recursive: true, force: true });

/** Waits until nobody else has the turn. Gives what ends it. One that was killed in the middle loses it. */
export const onlyOne = async (): Promise<() => void> => {
  mkdirSync(OUT, { recursive: true });
  while (!take()) {
    if (!isAlive(holder())) release();
    await new Promise((done) => setTimeout(done, LOOK_AGAIN_MS));
  }
  return release;
};
