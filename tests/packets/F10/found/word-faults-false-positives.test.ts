// Faults in packages/i18n/rules/tsx.ts (jsxElements, lines 154-175), words.ts (lines 69-75), and expression.ts (lines 157-166).
// wordFaults flags valid React/TSX components with zero hardcoded screen text:
// - non-visible props (className, type, name) on JSX inside { ... } expressions,
// - generic TSX components (<T extends Item>),
// - comments containing angle-bracketed tags (// Renders <Item>),
// - non-JSX strings with angle brackets (throw new Error('Missing <id> in row')).
import { describe, expect, it } from 'vitest';
import { fileWith } from '../../F05/built.ts';
import { rulesOf } from '../built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';
const faultsIn = async (text: string): Promise<string[]> => (await rulesOf()).wordFaults({ [WEB]: text });

const HONEST_COMPONENTS: [what: string, code: string][] = [
  [
    'non-visible props inside conditional JSX',
    'export const Row = ({ ok }: Props) => <div>{ok && <button type="button" className="flex items-center" />}</div>;',
  ],
  [
    'icon name prop inside ternary JSX',
    'export const Row = ({ ok }: Props) => <div>{ok ? <Icon name="calendar" /> : null}</div>;',
  ],
  ['generic TSX arrow component', 'export const Row = <T extends Item>({ item }: Props<T>) => <p>{item.name}</p>;'],
  [
    'comment mentioning an angle-bracketed tag',
    "// Renders <Item> for each row\nexport const Row = ({ t }: Props) => <p>{t('tasks.add')}</p>;",
  ],
  [
    'non-JSX error message with angle brackets',
    "export const Row = ({ ok }: Props) => { if (!ok) throw new Error('Missing <id> in row'); return <p />; };",
  ],
];

describe('wordFaults false positives (I18-1)', () => {
  it.each(HONEST_COMPONENTS)('lets %s through', async (_, code) => {
    expect(await faultsIn(fileWith(code))).toEqual([]);
  });
});
