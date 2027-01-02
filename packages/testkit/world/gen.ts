import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { canonicalize } from '../../protocol/src/index.ts';
import { onlyVersion, versionsOf } from './make/versions.ts';
import type { Story, StoryFile } from './story.ts';

const hashesOf = ([key, file]: [string, StoryFile]): [string, string][] => {
  const versions = file.versions ? versionsOf(file).map(({ n }) => n) : [onlyVersion(file)];
  return versions.map((version) => {
    const hash = createHash('sha256').update(canonicalize([key, version, file]));
    return [`${key} ${version}`, hash.digest('hex')];
  });
};

/** pnpm gen calls this. The world has to open in a browser, where nothing reads a file and no hash comes at once. */
export const make = (): Record<string, string> => {
  const story = JSON.parse(readFileSync(new URL('../../../design/story.json', import.meta.url), 'utf8')) as Story;
  const hashes = Object.fromEntries(Object.entries(story.files).flatMap(hashesOf));
  return {
    'packages/testkit/world/generated.ts': [
      '// Made by pnpm gen from design/story.json. Nobody edits it.',
      `export const told: unknown = ${JSON.stringify(story, null, 1)};`,
      '/** By the name of the file in the story and its version: "venue-comparison 4". */',
      `export const fileHashes: Readonly<Record<string, string>> = ${JSON.stringify(hashes, null, 1)};`,
      '',
    ].join('\n'),
  };
};
