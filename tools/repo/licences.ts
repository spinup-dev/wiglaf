// STK-2: every package has an allowed licence, or is on the named list with its proof. STK-3: copied code keeps its licence and its source.
import { command, files, read, readJson, run } from './run.ts';

type Rules = {
  allowed: string[];
  named: Record<string, { licence: string; proof: string }>;
  leftOut: Record<string, string>;
  refused: string[];
};
type Package = { name: string; versions: string[]; license: string };

const matches = (pattern: string, name: string): boolean =>
  pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : pattern === name;
const clean = (licence: string): string => licence.replace(/[()]/g, '').trim();

/** 'A OR B' passes when one is allowed, 'A AND B' when both are. */
export const allows = (licence: string, allowed: string[]): boolean => {
  const good = new Set(allowed.map((l) => l.toLowerCase()));
  return clean(licence)
    .split(/ AND /i)
    .every((part) => part.split(/ OR /i).some((one) => good.has(clean(one).toLowerCase())));
};

export const packageFaults = (packages: Package[], rules: Rules): string[] =>
  packages.flatMap(({ name, license, versions }) => {
    const left = Object.entries(rules.leftOut).find(([pattern]) => matches(pattern, name));
    if (left) return [`${name} must stay out: ${left[1]}`];
    const named = Object.entries(rules.named).some(
      ([pattern, { licence, proof }]) =>
        matches(pattern, name) && proof.trim().length > 15 && [licence, 'Unknown', ''].includes(license ?? ''),
    );
    return named || allows(license, rules.allowed)
      ? []
      : [`${name} ${versions.join(', ')} has the licence "${license}", which isn't allowed`];
  });

const COMMIT = /\b[0-9a-f]{40}\b/;
/** A folder with copied code says so with a file UPSTREAM.md: where from, which commit, which licence. */
export const copiedFaults = (): string[] => {
  const notes = files(/(^|\/)UPSTREAM\.md$/).filter((path) => path.includes('/'));
  const marked = files(/^(?!tests\/packets\/).*\.(tsx?|mts|jsx?|mjs|cjs|rs|css|sql|py|sh|html|svg|yaml|yml)$/).filter(
    (path) => read(path).slice(0, 400).includes('copied-from:'),
  );
  const lost = marked.filter((path) => !notes.some((note) => path.startsWith(note.slice(0, -'UPSTREAM.md'.length))));
  const thin = notes.flatMap((path) => {
    const folder = path.slice(0, -'UPSTREAM.md'.length);
    const text = read(path);
    const licence = ['LICENSE', 'LICENSE.md', 'LICENSES', 'LICENCE'].some((name) =>
      files(new RegExp(`^${folder}${name}(/|$)`)).some((file) => read(file).trim().length > 100),
    );
    return [
      ...(COMMIT.test(text) ? [] : [`${path} doesn't name the commit, all 40 letters of it`]),
      ...(licence ? [] : [`${folder} has copied code and no licence file with text in it`]),
    ];
  });
  return [...lost.map((path) => `${path} is copied, and no UPSTREAM.md beside it says from where`), ...thin];
};

const installed = (): Package[] => {
  const listed = run('pnpm', ['licenses', 'list', '--json', '-r']);
  if (!listed.ok) throw new Error(`pnpm can't list the licences: ${listed.out}`);
  return Object.values(JSON.parse(listed.data) as Record<string, Package[]>).flat();
};
export const licenceFaults = (): string[] => [
  ...packageFaults(installed(), readJson<Rules>('build/rules/licences.json')),
  ...copiedFaults(),
];

await command(import.meta.url, licenceFaults, 'Every licence is allowed.');
