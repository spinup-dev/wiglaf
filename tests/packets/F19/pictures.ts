// The pictures of a packet with a screen, in the gate. No browser starts here.
import { chmodSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ask } from './ask.ts';
import { type Files, Repo } from './help.ts';

/** Playwright is a fake here: it writes the lines that the real one writes, and ends with this code. */
const withPictures = async (lines: (ids: string[]) => string[], code = 0): Promise<{ repo: Repo; env: Files }> => {
  const repo = new Repo();
  const ids = await ask(repo, 'B09-build', 'seen');
  expect(ids).toEqual(expect.arrayContaining(['PIC-Usage-dark', 'PIC-Usage-light']));
  const out = lines(ids).map((id) => `{"id":"${id}","status":"pass"}\n`);
  repo.remove('tests/node_modules').write({
    'tests/visual/playwright.config.ts': '// the real one starts a browser\n',
    'browsers/chromium/there': '',
    'tests/node_modules/.bin/playwright': `#!${process.execPath}
const fs = require('node:fs');
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/pictures.jsonl', ${JSON.stringify(out.join(''))});
process.stdout.write('PIC-Usage-light differs in 9% of its pixels');
process.exitCode = ${code};
`,
  });
  chmodSync(`${repo.root}/tests/node_modules/.bin/playwright`, 0o755);
  return { repo, env: { PLAYWRIGHT_BROWSERS_PATH: `${repo.root}/browsers`, CI: '1' } };
};
export const pictureTests = (): void => {
  describe('GAT-1, a screen without its picture', () => {
    it.concurrent('passes when each picture is there and right', async () => {
      const { repo, env } = await withPictures((ids) => ids);
      expect(await ask(repo, 'B09-build', 'pictures', env)).toEqual([]);
    });
    it.concurrent('refuses a picture that differs', async () => {
      const { repo, env } = await withPictures((ids) => ids, 1);
      expect((await ask(repo, 'B09-build', 'pictures', env)).join()).toContain('PIC-Usage-light differs');
    });
    it.concurrent('refuses a screen that no picture was made of', async () => {
      const { repo, env } = await withPictures((ids) => ids.filter((id) => id !== 'PIC-Usage-light'));
      expect((await ask(repo, 'B09-build', 'pictures', env)).join()).toContain('PIC-Usage-light');
    });
    it.concurrent('refuses in CI when there is no browser, or no picture check', async () => {
      const { repo, env } = await withPictures((ids) => ids);
      const none = { ...env, PLAYWRIGHT_BROWSERS_PATH: `${repo.root}/nowhere` };
      expect((await ask(repo, 'B09-build', 'pictures', none)).join()).toContain('Chromium');
      repo.remove('tests/visual/playwright.config.ts');
      expect((await ask(repo, 'B09-build', 'pictures', env)).join()).toContain('playwright.config.ts');
    });
  });
};
