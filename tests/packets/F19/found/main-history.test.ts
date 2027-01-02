// Fault: tools/gate/main.ts:72 and tools/gate/job.ts:22. The commits check asks for rangeFaults(`${baseOf()}..HEAD`). On main itself
// baseOf() is merge-base(origin/main, HEAD), which is HEAD, so the range is empty. The nightly gate sets GATE_BASE=HEAD and misses it too.
// An AI-named commit on main is never found by the gates that look at main.
import { expect, it } from 'vitest';
import { Repo } from '../help.ts';

it.concurrent('looks at every commit of main, not an empty range', async () => {
  const repo = new Repo();
  await repo.node(['tools/gen/main.ts']);
  repo.commit({ message: 'Fresh made files', who: { name: 'Meera Rao', mail: 'meera@example.com' } });
  repo.git('push', '-q', 'origin', 'main');
  repo.commit({
    message: 'Notes it\n\nCo-authored-by: Claude <noreply@anthropic.com>',
    who: { name: 'Meera Rao', mail: 'meera@example.com' },
  });
  repo.git('push', '-q', 'origin', 'main');
  const said = await repo.node(['tools/gate/main.ts'], { GATE_BASE: 'origin/main' });
  expect(said.ok).toBe(false);
  expect(said.out).toMatch(/Co-authored-by|Claude|commits/);
});
