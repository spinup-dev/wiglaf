// COD-17: every package has a front door, a README of under 40 lines, and a fake if it has a port.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { type Files, json, lines, Repo } from './help.ts';

const MEMORY = 'packages/memory';
const README = '# memory\n\nWhat an agent keeps.\n';
const manifest = (name: string): string => json({ name, type: 'module', exports: { '.': './index.ts' } });
const PORT = '/** Tells the time. @port */\nexport interface Clock {\n  now(): number;\n}\n';
const HONEST: Files = {
  [`${MEMORY}/package.json`]: manifest('@app/memory'),
  [`${MEMORY}/index.ts`]: "export type { Clock } from './domain/clock.ts';\n",
  [`${MEMORY}/README.md`]: README,
  [`${MEMORY}/domain/clock.ts`]: PORT,
  'packages/testkit/package.json': manifest('@app/testkit'),
  'packages/testkit/index.ts': 'export class FakeClock {\n  now = () => 0;\n}\n',
  'packages/testkit/README.md': '# testkit\n',
  'packages/blocks/tasks/package.json': manifest('@app/tasks'),
  'packages/blocks/tasks/manifest.ts': 'export const tasks = 1;\n',
  'packages/blocks/tasks/README.md': '# tasks\n',
  'packages/billing/plans.json': '{}\n',
};
const expectNamed = (repo: Repo, ...words: string[]): void => {
  const said = repo.tool('packages');
  expect(said.out).toMatch(/^NO\n/);
  for (const word of words) expect(said.out).toContain(word);
  expect(said.ok).toBe(false);
};
const honest = (more: Files = {}): Repo => new Repo({ ...HONEST, ...more });
const readmeOf = (count: number): string => `${lines(count, (i) => `Line ${i}`)}\n`;

describe('COD-17', () => {
  it('passes when each package has its door, its README and its fakes', () => {
    const said = honest({ [`${MEMORY}/README.md`]: readmeOf(39) }).tool('packages');
    expect(said).toEqual({
      ok: true,
      out: 'Every package has a front door, a short README, and a fake for each port.\n',
    });
  });
  it('finds a package with no index.ts', () => {
    expectNamed(honest().remove(`${MEMORY}/index.ts`), MEMORY, 'front door');
  });
  it('finds a block with no manifest.ts', () => {
    expectNamed(honest().remove('packages/blocks/tasks/manifest.ts'), 'packages/blocks/tasks', 'front door');
  });
  it('finds a package whose door is not open to others', () => {
    expectNamed(honest({ [`${MEMORY}/package.json`]: json({ name: '@app/memory' }) }), MEMORY, 'exports');
  });
  it('finds a package with no README', () => {
    expectNamed(honest().remove(`${MEMORY}/README.md`), MEMORY, 'README.md');
  });
  it('finds a README of 40 lines', () => {
    expectNamed(honest({ [`${MEMORY}/README.md`]: readmeOf(40) }), `${MEMORY}/README.md`, '40');
  });
  it.each(['@app/memories', 'memory', '@other/memory'])('finds the wrong name %s', (name) => {
    expectNamed(honest({ [`${MEMORY}/package.json`]: manifest(name) }), MEMORY, '@app/memory');
  });
  it.each(['packages/lonely', 'packages/blocks/lonely'])('finds code with no package.json in %s', (folder) => {
    expectNamed(honest({ [`${folder}/domain/rule.ts`]: 'export const rule = 1;\n' }), folder, 'package.json');
  });

  it('finds a port with no fake', () => {
    expectNamed(honest({ 'packages/testkit/index.ts': 'export const nothing = 1;\n' }), MEMORY, 'Clock');
  });
  it("isn't content with a fake that only a comment speaks of", () => {
    const body = '// FakeClock comes later\nexport const nothing = 1;\n';
    expectNamed(honest({ 'packages/testkit/index.ts': body }), MEMORY, 'Clock');
  });
  it('finds a port with no fake in a file called ports.ts, where no mark is needed', () => {
    const body = 'export interface Mailbox {\n  send(text: string): void;\n}\n';
    expectNamed(honest({ [`${MEMORY}/domain/ports.ts`]: body }), MEMORY, 'Mailbox');
  });
});
