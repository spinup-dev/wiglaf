// I18-1: every word on a screen comes from packages/i18n, in everyday words.
//
// The function to build, in packages/i18n/rules/index.ts: wordFaults(files: Record<string, string>): string[]
// Each fault is a line that begins with "path:line". It looks for two things.
// - Text in a component, in a .tsx file of a block's web or mobile folder, an app, or one of the kits: between two tags, or in a prop that people see or hear
//   (label, title, placeholder, alt, aria-label, accessibilityLabel). Signs without a letter are no text. drawn.tsx and tests show samples, so those may have it.
// - In a word file, a word that may never show: actor, sandbox, token, tier, LLM. One or many of them, in any case of letters, and only as a whole word.
//   The name of an entry and the name of a place never show.
import { describe, expect, it } from 'vitest';
import { fileWith, LINE } from '../F05/built.ts';
import { productFiles, rulesOf } from './built.ts';

const WEB = 'packages/blocks/tasks/web/row.tsx';
const PHONE = 'packages/blocks/tasks/mobile/row.tsx';
const APP = 'apps/web/src/bar.tsx';
const KIT = 'packages/ui-web/controls/close.tsx';
const EN = 'packages/blocks/tasks/words/en.json';
const HI = 'packages/blocks/tasks/words/hi.json';
const faultsIn = async (file: string, text: string): Promise<string[]> =>
  (await rulesOf()).wordFaults({ [file]: text });

const PLANTS: [what: string, file: string, line: string][] = [
  ['words between two tags', WEB, 'export const Row = () => <p className="text-ink">Send this email?</p>;'],
  ['one word between two tags', APP, 'export const Bar = () => <b>Today</b>;'],
  ['words on the phone', PHONE, 'export const Row = () => <Text>Send this email?</Text>;'],
  ['words in the kit', KIT, 'export const Close = () => <button type="button">Close</button>;'],
  ['words in Hindi', WEB, 'export const Row = () => <p>यह ईमेल भेजें?</p>;'],
  ['words beside a value', WEB, 'export const Row = ({ name }: Props) => <p>Sent to {name}</p>;'],
  ['words in braces', WEB, "export const Row = () => <p>{'Send this email?'}</p>;"],
  ['words with a value in them', WEB, `export const Row = ({ n }: Props) => <p>{\`Send to \${n} people\`}</p>;`],
  ['one of two words', WEB, "export const Row = ({ sent }: Props) => <p>{sent ? 'Sent' : 'Not sent'}</p>;"],
  ['a word that shows at times', WEB, "export const Row = ({ sent }: Props) => <p>{sent && 'Sent'}</p>;"],
  ['what a screen reader says', WEB, 'export const Row = () => <button type="button" aria-label="Close" />;'],
  ['the same on the phone', PHONE, 'export const Row = () => <Pressable accessibilityLabel="Close" />;'],
  ['the words of a button', WEB, 'export const Row = () => <Button label="Send to 3 people" kind="yes" />;'],
  ['a hint in a field', WEB, 'export const Row = () => <input placeholder="Ask anything" />;'],
  ['the words for a picture', WEB, 'export const Row = () => <img src={photo} alt="The venue at night" />;'],
  ['the words under the pointer', APP, "export const Bar = () => <p title={'Open the list'} />;"],
  ['actor', EN, '{ "late": "The actor is late" }'],
  ['sandbox', EN, '{ "starts": "Starting a sandbox" }'],
  ['token', EN, '{ "over": "Your token ended" }'],
  ['tier', EN, '{ "pick": "Pick a tier" }'],
  ['LLM', EN, '{ "asks": "Asking the LLM" }'],
  ['many of them', EN, '{ "used": "You used 2,000 tokens" }'],
  ['a capital letter', EN, '{ "on": "Sandbox is on" }'],
  ['one in small letters', EN, '{ "asks": "Asking an llm" }'],
  ['one deeper in the file', EN, '{ "card": { "over": { "title": "Token ended" } } }'],
  ['one in Hindi', HI, '{ "starts": "sandbox शुरू हो रहा है" }'],
  ['one in the words of an app', 'apps/web/words/en.json', '{ "pick": "Pick a tier" }'],
];
const HONEST: [what: string, file: string, line: string][] = [
  ['an entry', WEB, "export const Row = ({ t }: Props) => <p>{t('tasks.added', { count: 3 })}</p>;"],
  ['an entry in a prop', WEB, 'export const Row = ({ t }: Props) => <Button label={t(\'tasks.add\')} kind="yes" />;'],
  ['a value', WEB, 'export const Row = ({ title }: Props) => <p className="text-ink">{title}</p>;'],
  ['the name of the product', APP, 'export const Bar = () => <b>{brand.name}</b>;'],
  [
    'props that nobody sees',
    WEB,
    'export const Row = () => <a href="/tasks" data-part="pane" role="tab" id="first"><Icon name="calendar" /></a>;',
  ],
  ['signs without a letter', WEB, 'export const Row = ({ a, b }: Props) => <p>{a} · {b} / 5</p>;'],
  [
    'a word to compare with',
    WEB,
    "export const Row = ({ state }: Props) => <p>{state === 'done' ? <Check /> : null}</p>;",
  ],
  ['a comment', WEB, 'export const Row = () => <p>{/* Send this email? */}</p>;'],
  ['what only the log says', WEB, "if (!found) throw new Error('There is no row here');"],
  ['a sample for the picture check', 'packages/ui-web/controls/drawn.tsx', 'export const a = <Button label="Save" />;'],
  ['a test', 'packages/ui-web/controls/close.test.tsx', 'export const a = <Button label="Save" />;'],
  ['words that only look alike', EN, '{ "met": "The contractor of the factory crossed the frontier" }'],
  ['a name of an entry', EN, '{ "token": "Your sign-in ended", "tier": { "actor": "Who did it" } }'],
  ['a name of a place', EN, '{ "over": "{{token}} ended" }'],
  ['a file that is no word file', 'packages/blocks/tasks/settings.json', '[{ "name": "TOKEN", "what": "The token" }]'],
];

describe('I18-1', () => {
  it('finds nothing in the code of this repo', async () => {
    const files = productFiles();
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect((await rulesOf()).wordFaults(files)).toEqual([]);
  });
  it.each(PLANTS)('finds %s', async (_, file, line) => {
    const faults = await faultsIn(file, fileWith(line));
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });
  it.each(HONEST)('lets %s through', async (_, file, line) => {
    expect(await faultsIn(file, fileWith(line))).toEqual([]);
  });
  it('finds words on a line of their own, far from the tag', async () => {
    const faults = await faultsIn(
      WEB,
      fileWith('export const Row = () => (\n  <p\n    className="text-ink"\n  >\n    Send this email?\n  </p>\n);'),
    );
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${WEB}:`));
  });
  it('names each word, and the file it is in', async () => {
    const { wordFaults } = await rulesOf();
    const faults = wordFaults({
      [EN]: '{\n  "fine": "Add a task",\n  "over": "Your token ended",\n  "pick": "Pick a tier"\n}\n',
      [HI]: '{\n  "fine": "काम जोड़ें"\n}\n',
    });
    expect(faults).toHaveLength(2);
    expect(faults.find((fault) => fault.startsWith(`${EN}:3`))).toContain('token');
    expect(faults.find((fault) => fault.startsWith(`${EN}:4`))).toContain('tier');
  });
});
