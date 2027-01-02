// Fault: build/commits.mjs:26. MAIL names the AI companies' own addresses, such as anthropic.com and openai.com, but not claude.ai or
// claude.com. An author named Meera Rao with meera@claude.ai is taken for a person, though noreply@anthropic.com is refused.
import { describe, expect, it } from 'vitest';
import { nameFaults } from '../../../../build/commits.mjs';
import { Repo } from '../help.ts';

const AI_MAIL = ['meera@claude.ai', 'meera@claude.com'];
describe('an AI address', () => {
  it.each(AI_MAIL)('is refused as an author or committer: %s', (mail) => {
    expect(nameFaults('author', 'Meera Rao', mail)).not.toEqual([]);
    expect(nameFaults('committer', 'Meera Rao', mail)).not.toEqual([]);
  });
  it.concurrent('is refused by the gate in a commit', async () => {
    const repo = new Repo();
    repo.commit({ message: 'Notes it\n\nK12-build', who: { name: 'Meera Rao', mail: 'meera@claude.ai' } });
    expect(await repo.node(['build/commits.mjs', 'range'])).toMatchObject({ ok: false });
  });
});
