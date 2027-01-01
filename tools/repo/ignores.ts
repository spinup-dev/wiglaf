// COD-14: each place that switches a check off is in build/rules/ignores.json with its reason. The list may only get shorter.
import { command, files, listed, read, readJson, run, there } from './run.ts';

type Known = { most: number; places: { file: string; what: string; reason: string }[] };
const OFF =
  /(biome-ignore(?:-all|-start)?\s+[\w/]+|@ts-(?:ignore|nocheck|expect-error)|eslint-disable|#!?\[\s*(?:cfg_attr\([^\]]*?\b)?(?:allow|expect)\([^)]*\)|#\[\s*(?:cfg_attr\([^\]]*?,\s*)?ignore\b[^\]]*\]|\b(?:describe|it|test)\.(?:skip|todo|fixme|only)\b|jscpd:ignore-start|(?<![\w/])@(?:public|beta|alias)\b|noqa)/g;
const LOOK_IN = /^(apps|services|packages|products|crates|tests|tools|contracts)\/.+\.(ts|tsx|mts|js|jsx|mjs|rs|css|py)$/;
/** The checks themselves, and the tests with planted faults, have to name what they look for. */
const MAY_NAME = /^(tools\/repo\/ignores\.ts|tests\/packets\/(F01|F19)\/)/;

export const places = (): { file: string; what: string }[] =>
  files(LOOK_IN)
    .filter((file) => !MAY_NAME.test(file))
    .flatMap((file) => [...read(file).matchAll(OFF)].map((m) => ({ file, what: m[0].replace(/\s+/g, ' ') })));

/** Settings of a check, in a folder of their own. There they'd win over ours, or add to them. */
const OWN_SETTINGS = /(^|\/)(\.?biome\.jsonc?|\.?knip\.\w+|\.jscpd\.json|\.?rustfmt\.toml|\.gitleaksignore|\.ignore)$/;
const settingFaults = (): string[] =>
  files(OWN_SETTINGS)
    .filter((path) => path !== 'biome.json' && !path.startsWith('build/rules/'))
    .map(
      (path) =>
        `${path} changes what a check looks at. The settings for every folder are in biome.json and build/rules`,
    );
/** Whoever follows git's list of ignored files passes over these. */
const unseenFaults = (): string[] =>
  listed('ls-files', '-ci', '--exclude-per-directory=.gitignore').map(
    (path) => `${path} is committed, though a .gitignore leaves it out. So the checks don't see it`,
  );

const BASE = process.env.GATE_BASE ?? 'origin/main';
const atBase = (path: string): string => {
  const said = run('git', ['show', `${BASE}:${path}`]);
  return said.ok ? said.data : '';
};
const before = (): Known => {
  const old = run('git', ['show', `${BASE}:build/rules/ignores.json`]);
  return old.ok ? (JSON.parse(old.data) as Known) : { most: Number.POSITIVE_INFINITY, places: [] };
};
export const ignoreFaults = (): string[] => {
  const known: Known = there('build/rules/ignores.json')
    ? readJson<Known>('build/rules/ignores.json')
    : { most: 0, places: [] };
  const found = places();
  const old = before();
  const has = (p: { file: string; what: string }) =>
    known.places.some((k) => k.file === p.file && k.what === p.what && k.reason.trim().length > 15);
  const added = known.places.filter((p) => !old.places.some((k) => k.file === p.file && k.what === p.what));
  const already = added.filter((p) => atBase(p.file).includes(p.what));
  const grew =
    old.most < Number.POSITIVE_INFINITY &&
    (known.most > old.most + already.length || added.length > already.length);
  return [
    ...settingFaults(),
    ...unseenFaults(),
    ...found.filter((p) => !has(p)).map((p) => `${p.file} switches a check off: ${p.what}. Mend the code instead`),
    ...(found.length > known.most ? [`${found.length} places switch a check off, and at most ${known.most} may`] : []),
    ...(grew ? ['build/rules/ignores.json allows more than it did on main. It may only get shorter'] : []),
  ];
};
await command(import.meta.url, ignoreFaults, 'No check is switched off without a reason.');
