// Fault: tools/gate/later.ts:42-55. The pictures of a packet on the phone are never looked at: pictureFaults only starts the web's
// playwright, and notLookedAt is asked about ofWeb only. A packet with only phone screens, and F18's phone runner in place that finds
// nothing, gets no fault at all.
import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { ask } from '../ask.ts';
import { Repo } from '../help.ts';

it.concurrent('a picture on the phone has to be looked at too', async () => {
  const repo = new Repo();
  const program = 'tests/node_modules/.bin/playwright';
  const empty = `#!${process.execPath}\nprocess.exit(0);\n`;
  repo.remove('tests/node_modules').write({
    [program]: empty,
    '../browsers/chromium/there': '',
    'tests/visual/phone/run.ts': empty,
  });
  chmodSync(join(repo.root, program), 0o755);
  chmodSync(join(repo.root, 'tests/visual/phone/run.ts'), 0o755);
  const faults = await ask(repo, 'P01-build', 'pictures', {
    CI: '1',
    PLAYWRIGHT_BROWSERS_PATH: join(repo.top, 'browsers'),
  });
  expect(faults.join()).toMatch(/PIC-PhoneToday|MOVE-phone|phone|never looked/);
});
