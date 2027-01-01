// COD-17: every package has a front door, a README of under 40 lines, and a fake in packages/testkit if it has a port.
import { command, files, foldersIn, read, readJson, there } from './run.ts';

const GROUPS = new Set(['packages/blocks', 'packages/connectors']);
const LONGEST = 40;
/** Every package of ours, also those in a folder of their own kind. */
export const packages = (): string[] =>
  foldersIn('packages').flatMap((p) =>
    GROUPS.has(p) ? foldersIn(p) : files(new RegExp(`^${p}/.*\\.(tsx?|css)$`)).length ? [p] : [],
  );

const nameOf = (folder: string): string => `@app/${folder.split('/').at(-1)}`;
const doorFaults = (folder: string): string[] => {
  if (!there(`${folder}/package.json`)) return [`${folder} has no package.json`];
  const { name, exports } = readJson<{ name?: string; exports?: unknown }>(`${folder}/package.json`);
  const doors = ['index.ts', 'index.tsx', 'src/index.ts', 'manifest.ts'].filter((f) => there(`${folder}/${f}`));
  return [
    ...(name === nameOf(folder) ? [] : [`${folder} is called ${name}. It should be ${nameOf(folder)}`]),
    ...(doors.length ? [] : [`${folder} has no front door: index.ts, or manifest.ts for a block`]),
    ...(exports ? [] : [`${folder}/package.json says nothing under "exports"`]),
  ];
};
const readmeFaults = (folder: string): string[] => {
  if (!there(`${folder}/README.md`)) return [`${folder} has no README.md`];
  const lines = read(`${folder}/README.md`).trimEnd().split('\n').length;
  return lines < LONGEST ? [] : [`${folder}/README.md has ${lines} lines. Under ${LONGEST} are allowed`];
};
const ANY_PORT = /^export interface (\w+)/gm;
const MARKED_PORT = /@port[^\n]*\n(?:[^\n]*\*\/\n)?export (?:interface|type) (\w+)/g;
const COMMENTS = /\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/[^\n]*/g;
/** A port is an interface in a file called ports.ts, or one that says "@port" above it. Its fake is called Fake<Name>, or fake<Name>. */
const fakeFaults = (folder: string): string[] => {
  const ports = files(/\.ts$/)
    .filter(
      (path) =>
        path.startsWith(`${folder}/`) &&
        !path.startsWith('packages/testkit/') &&
        !path.startsWith('packages/protocol/'),
    )
    .flatMap((path) =>
      [...read(path).matchAll(/(^|\/)ports\.ts$/.test(path) ? ANY_PORT : MARKED_PORT)].map((m) => m[1] ?? ''),
    );
  const fakes = files(/\.ts$/)
    .filter((path) => path.startsWith('packages/testkit/') || path.startsWith(`${folder}/`))
    .map((path) => read(path).replace(COMMENTS, ''))
    .join('\n');
  return ports
    .filter((port) => !new RegExp(`\\b[Ff]ake${port}\\b`).test(fakes))
    .map((port) => `${folder}: the port ${port} has no fake`);
};
export const shapeFaults = (): string[] =>
  packages().flatMap((folder) => [...doorFaults(folder), ...readmeFaults(folder), ...fakeFaults(folder)]);

await command(
  import.meta.url,
  shapeFaults,
  'Every package has a front door, a short README, and a fake for each port.',
);
