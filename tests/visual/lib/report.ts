// One line for each picture, part, movement and rule that ran in the browser. tools/gate reads them.
import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Reporter, TestCase } from '@playwright/test/reporter';
import { ROOT } from './drawings.ts';

const FILE = join(ROOT, 'test-results/pictures.jsonl');
/** A picture is named by its test. A rule's file is named after the rule, and may hold several tests. */
const idOf = (test: TestCase): string =>
  /^(?:PIC|PART|MOVE)-\S+/.exec(test.title)?.[0] ??
  test.location.file
    .split('/')
    .at(-1)
    ?.replace(/\.spec\.ts$/, '') ??
  test.title;

export default class Lines implements Reporter {
  readonly #tests = new Map<string, TestCase>();
  onTestEnd(test: TestCase): void {
    this.#tests.set(test.id, test);
  }
  onEnd(): void {
    const status = new Map<string, 'pass' | 'fail'>();
    for (const test of this.#tests.values()) {
      const isGood = test.outcome() === 'expected' && status.get(idOf(test)) !== 'fail';
      status.set(idOf(test), isGood ? 'pass' : 'fail');
    }
    mkdirSync(join(ROOT, 'test-results'), { recursive: true });
    rmSync(FILE, { force: true });
    for (const [id, result] of status) appendFileSync(FILE, `${JSON.stringify({ id, status: result })}\n`);
  }
}
