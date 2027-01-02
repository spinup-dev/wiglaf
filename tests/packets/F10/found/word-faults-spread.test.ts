// Fault in packages/i18n/rules/tsx.ts (parseAttrs/attrStep, lines 180-184) and words.ts (walkElement/walkAttr).
// A JSX spread object attribute ({...{ label: 'Send' }}) is parsed only as an opaque JS range and never
// walked, so visible text passed through it bypasses I18-1. Text given as children by name is missed too.
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';

const HIDDEN: [what: string, code: string][] = [
  ['a label in a spread object', "export const Row = () => <Button {...{ label: 'Send' }} />;"],
  ['children text in a spread object', "export const Row = () => <p {...{ children: 'Hello there' }} />;"],
  ['children text by name', 'export const Row = () => <p children="Hello there" />;'],
];

describe('wordFaults missed spread attributes and named children (I18-1)', () => {
  it.each(HIDDEN)('catches %s', async (_, code) => {
    const faults = (await rulesOf()).wordFaults({ [WEB]: fileWith(code) });
    expect(faults.length).toBeGreaterThan(0);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:\\d+\\b`));
  });
});
