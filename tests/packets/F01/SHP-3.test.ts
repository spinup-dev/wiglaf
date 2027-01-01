// SHP-3: the server never loads React.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import type { Files } from './help.ts';
import { layered } from './layers.ts';

const MAIN = 'services/gateway/src/main.ts';
const uses = (from: string): string => `import * as other from '${from}';\n\nexport const main = other;\n`;
const expectReact = (files: Files, ...way: string[]): void => {
  const said = layered(files).tool('layers');
  expect(said.out).toMatch(/^NO\n/);
  const line = said.out.split('\n').find((l) => l.includes('reaches React'));
  for (const step of way) expect(line).toContain(step);
  expect(said.ok).toBe(false);
};

describe('SHP-3', () => {
  it('passes when no way from the server leads to React', () => {
    expect(layered().tool('layers').ok).toBe(true);
  });
  it('passes when the server takes only a type from React', () => {
    const body = "import type { made } from 'react';\n\nexport type Made = typeof made;\n";
    expect(layered({ [MAIN]: body }).tool('layers').out).not.toContain('reaches React');
  });
  it('finds React behind two other files', () => {
    expectReact(
      {
        [MAIN]: uses('./one.ts'),
        'services/gateway/src/one.ts': uses('./two.ts'),
        'services/gateway/src/two.ts': uses('react'),
      },
      `${MAIN} > services/gateway/src/one.ts > services/gateway/src/two.ts > node_modules/react/`,
    );
  });
  it('finds React behind the front doors of two packages', () => {
    expectReact(
      { 'packages/memory/index.ts': uses('@app/testkit'), 'packages/testkit/index.ts': uses('react-dom') },
      MAIN,
      'packages/memory/index.ts',
      'packages/testkit/index.ts',
      'node_modules/react-dom/',
    );
  });
  it('finds React behind the shared shapes', () => {
    expectReact(
      { 'packages/protocol/index.ts': uses('./a.ts'), 'packages/protocol/a.ts': uses('react') },
      'packages/protocol/index.ts',
    );
  });
  it('finds React that is loaded later, while the server runs', () => {
    expectReact({ [MAIN]: "export const main = () => import('react');\n" }, MAIN);
  });
  it('finds React behind a list that pnpm gen made', () => {
    expectReact(
      {
        'packages/registry/index.ts': "export { pages } from './generated.ts';\n",
        'packages/registry/generated.ts':
          "import { Page } from '../blocks/tasks/web/index.tsx';\n\nexport const pages = [Page];\n",
      },
      'packages/registry/generated.ts',
    );
  });
  it("finds React behind someone else's package", () => {
    expectReact({ [MAIN]: uses('react-chart') }, MAIN);
  });
  it('finds the React that a tag in a .tsx file loads, though no import says so', () => {
    const file = 'services/gateway/src/mail.tsx';
    expectReact({ [MAIN]: uses('./mail.tsx'), [file]: 'export const mail = <p>Hello</p>;\n' }, file);
  });
});
