// pnpm find <word>: what already exists. It looks through the front door of every package, the shared shapes, the parts and the icons.
import { files, read, readJson, run } from './repo/run.ts';

const word = (process.argv[2] ?? '').toLowerCase();
const DOOR = /^(packages\/.+\/(index|manifest)\.tsx?|contracts\/protocol\/[\w-]+\.ts)$/;
const EXPORT = /^export (?:declare )?(?:const|function|class|type|interface|enum|async function) (\w+)[^\n]*/gm;

const inCode = (): string[] =>
  files(DOOR).flatMap((path) =>
    [...read(path).matchAll(EXPORT)]
      .filter((m) => `${m[1]} ${path}`.toLowerCase().includes(word))
      .map((m) => `${(m[1] ?? '').padEnd(28)} ${path}`),
  );
const inDesign = (): string[] => {
  const { parts } = readJson<{ parts: { name: string; what: string; on: string[] }[] }>('design/parts.json');
  const { motions } = readJson<{ motions: { id: string; title: string }[] }>('design/motion.json');
  const icons = Object.keys(readJson<{ meaning: Record<string, string> }>('design/icons.json').meaning);
  const hit = (text: string) => text.toLowerCase().includes(word);
  return [
    ...parts
      .filter((p) => hit(`${p.name} ${p.what}`))
      .map((p) => `${p.name.padEnd(28)} a part, on ${p.on.join(' and ')}: ${p.what}`),
    ...motions.filter((m) => hit(`${m.id} ${m.title}`)).map((m) => `${m.id.padEnd(28)} a movement: ${m.title}`),
    ...icons.filter(hit).map((name) => `${name.padEnd(28)} an icon`),
  ];
};
if (word) {
  const found = [...inCode(), ...inDesign()];
  const closer = run('git', ['grep', '-il', word, '--', 'packages', 'services', 'apps']).data.trim();
  process.stdout.write(
    `${found.join('\n') || `Nothing public is called ${word}.`}\n${closer ? `\nAlso named in:\n${closer}\n` : ''}`,
  );
} else process.stdout.write('Say what you look for: pnpm find button\n');
