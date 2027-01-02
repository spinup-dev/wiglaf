// The same fault in the spellings it has been found in, and honest code that looks like it.
import { describe, expect, it } from 'vitest';
import { sentenceFaults, wordFaults } from './index.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';
const shown = (inside: string): string => `export const Row = (p: Props) => <p>{${inside}}</p>;`;
const told = (code: string): string => `export const text = (p: Props) => ${code};`;
const sentence = (code: string): string[] => sentenceFaults({ [WEB]: code });
const words = (code: string): string[] => wordFaults({ [WEB]: code });

describe('a sentence glued together', () => {
  it.each([
    "String(t('a')) + name",
    "(t('a')) + name",
    "((t('a'))) + name",
    "t('a').trim().toUpperCase() + name",
    "t('a')! + name",
    "(t('a') as string) + name",
    "name + ' ' + i18n.t('a')",
    "name + useWords().t('a')",
    "(on ? t('a') : t('b')) + name",
    "(t('a') ?? '') + name",
    "(on && t('a')) + name",
    `\`\${t('a')}\` + name`,
    "escapeHtml(t('a')) + ' ' + name",
    "t('a')\n  .trim()\n  + name",
    "t('b', { who: t('a') + name })",
    "t('a').trim().concat(name)",
    "name.concat(t('a'))",
    "[t('a'), name].filter(Boolean).join(' ')",
  ])('finds %s', (code) => {
    expect(sentence(shown(code))).not.toEqual([]);
    expect(sentence(told(code))).not.toEqual([]);
  });
  it('finds one added to a text', () => {
    expect(sentence("let text = '';\ntext += String(t('a'));")).toHaveLength(1);
  });
  it.each([
    "t('a').length + 1",
    "Math.max(8, t('a').length) + 1",
    "widthOf(t('a')) + 8",
    "widthOf(t('a')) + 'px'",
    "String(t('a'))",
    "(on ? t('a') : t('b')).trim()",
    "t('a', { count: n + 1 })",
    "t('a.' + kind)",
    "n + 1 > 2 ? t('a') : t('b')",
    "t('a') === name + 'x' ? 1 : 2",
    "items.find((item) => item.name === t('a')) ?? n + 1",
  ])('lets %s through', (code) => {
    expect(sentence(shown(code))).toEqual([]);
    expect(sentence(told(code))).toEqual([]);
  });
});

describe('a date, an hour or an amount made by hand', () => {
  it.each([
    'at.getHours()',
    'at?.getHours()',
    "at['getHours']()",
    'new Date(at).getUTCDate()',
    'String(at.getHours())',
    "String(at.getHours()).padStart(2, '0')",
    'pad(at.getMinutes())',
    'at.getHours() % 12 || 12',
    'on ? at.getHours() : null',
    'at.getMonth()\n  + 1\n  + "."',
    `\`\n\${at.getHours()}\n\``,
    'at\n  .toLocaleDateString()',
    "at['toLocaleDateString']()",
    'hours\n  .toFixed(2)',
    "new globalThis.Intl.NumberFormat('en')",
    "new Intl['NumberFormat']('en')",
    `\`$ \${price}\``,
    `\`US$\${price}\``,
    "'Costs $' + price",
  ])('finds %s', (code) => {
    expect(sentence(shown(code))).not.toEqual([]);
  });
  it.each([
    `export const Row = () => <p>\${price}</p>;`,
    'export const Row = () => <p>₹{price}</p>;',
    'export const Row = () => <p>&euro;{price}</p>;',
    'export const Row = () => <p>&#8377; {price}</p>;',
    'export const Row = () => <Cell label={at.getHours()} />;',
    'export const Row = () => <div>{on && <p>{at.getDate()}</p>}</div>;',
    'const Format = Intl;',
    'const { NumberFormat: F } = globalThis.Intl;',
  ])('finds %s', (code) => {
    expect(sentence(code)).toHaveLength(1);
  });
  it.each([
    'at.getHours() > 12 ? <Moon /> : <Sun />',
    'at.getHours() < 12 && <Sun />',
    'items.filter((item) => item.at.getTime() > now).length',
    'items.toSorted((a, b) => b.at.getTime() - a.at.getTime()).map((item) => <Item key={item.id} />)',
    "t('a', { at: { at: at.getTime() } })",
    "t(at.getHours() < 12 ? 'morning' : 'evening')",
    'hourOf(at.getTime())',
    "'Intl.NumberFormat belongs to packages/i18n'",
    'settings.Intl',
  ])('lets %s through', (code) => {
    expect(sentence(shown(code))).toEqual([]);
  });
  it('lets a date that is only kept through', () => {
    expect(sentence('const start = at.getTime();\nconst hour = at.getHours();\nconst key = /^a$/;')).toEqual([]);
  });
});

describe('words in a component', () => {
  it.each([
    '<Button {...{ label: "Send" }} />',
    '<Button {...{ "aria-label": "Send" }} />',
    '<Button {...{ ["label"]: "Send" }} />',
    '<Button {...(on ? { label: "Send" } : {})} />',
    '<Button {...(on && { kind: "yes", label: on ? "Send" : name })} />',
    '<Button {...{ label: on ? <b /> : "Send" }} />',
    '<p {...{ children: <b>Send</b> }} />',
    '<p children={on ? "Send" : name} />',
    '<Pane icon={<b>Send</b>} />',
    '<p>caf&eacute;</p>',
    '<p>&#83;end</p>',
    '<p>&nosuch;</p>',
  ])('finds %s', (code) => {
    expect(words(`export const Row = () => ${code};`)).toHaveLength(1);
  });
  it.each([
    '<Button {...rest} />',
    '<Button {...{ kind: "yes", "data-part": "pane" }} />',
    '<Button {...{ label: t("tasks.send"), kind: "yes" }} />',
    '<Button {...{ data: { label: "send" } }} />',
    '<Button {...(state === "done" ? { label: name } : {})} />',
    '<p>{1}&#160;&#xB7;&ensp;&rarr; &frac12; &copy;</p>',
    '<img alt="&mdash;" />',
    '<Pane icon={<Icon name="calendar" />} />',
  ])('lets %s through', (code) => {
    expect(words(`export const Row = () => ${code};`)).toEqual([]);
  });
  it('takes &nbsp; for a space beside an icon, as in the drawn page', () => {
    expect(sentence("export const Row = () => <p><Icon />&nbsp;{t('a')}</p>;")).toEqual([]);
  });
});
