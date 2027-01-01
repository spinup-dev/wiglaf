// What the files in .github/ say, as jobs and steps. Read by their indents, which is enough for files that we write ourselves.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HERE } from './help.ts';

export type Step = { text: string; uses: string; run: string };
export type Job = { name: string; text: string; steps: Step[]; rights: Record<string, string> };

const pathsIn = (folder: string): string[] =>
  readdirSync(join(HERE, folder), { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.ya?ml$/.test(path))
    .map((path) => `${folder}/${path}`);
/** Without the comments, since a comment may name a secret and gives it to nobody. */
const textOf = (path: string): string => readFileSync(join(HERE, path), 'utf8').replace(/(^|\s)#.*$/gm, '$1');

export const FILES = pathsIn('.github').map((path) => ({ path, text: textOf(path) }));
/** The block below a key at this indent, without the key. */
const below = (text: string, indent: number, key: string): string => {
  const [, block = ''] =
    new RegExp(`^ {${indent}}${key}:[^\\n]*\\n((?: {${indent + 1},}[^\\n]*\\n|\\s*\\n)*)`, 'm').exec(text) ?? [];
  return block;
};
const rightsOf = (text: string, indent: number): Record<string, string> | undefined => {
  const block = below(text, indent, 'permissions');
  return block ? Object.fromEntries([...block.matchAll(/^\s+([\w-]+): (\w+)/gm)].map((m) => [m[1], m[2]])) : undefined;
};
const stepOf = (text: string): Step => {
  const flat = text.replace(/^ {6}- /, ' '.repeat(8));
  const oneLine = /^ {8}run: (?!\|)(.+)$/m.exec(flat)?.[1];
  return {
    text: flat,
    uses: /^ {8}uses: (\S+)/m.exec(flat)?.[1] ?? '',
    run: (oneLine ?? below(flat, 8, 'run')).trim(),
  };
};
const jobsIn = ({ path, text }: { path: string; text: string }): Job[] =>
  below(`${text}\n`, 0, 'jobs')
    .split(/^(?= {2}[\w-]+:)/m)
    .filter((job) => job.trim())
    .map((job) => ({
      name: `${path
        .split('/')
        .at(-1)
        ?.replace(/\.ya?ml$/, '')}/${/[\w-]+/.exec(job)?.[0]}`,
      text: job,
      steps: below(`${job}\n`, 4, 'steps')
        .split(/^(?= {6}- )/m)
        .filter((step) => step.trim())
        .map(stepOf),
      rights: rightsOf(job, 4) ?? rightsOf(text, 0) ?? { everything: 'not said' },
    }));
export const WORKFLOWS = FILES.filter(({ path }) => path.startsWith('.github/workflows/'));
export const JOBS = WORKFLOWS.flatMap(jobsIn);
