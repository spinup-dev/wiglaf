// Reads design/story.json through fs. The layer rule forbids static imports of design/ from packages/,
// and the world is a test fixture: it loads the story the same way the F16 tests do, from the repo root.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

const HERE = dirname(fileURLToPath(import.meta.url));
/** packages/testkit/world -> repo root is three up. */
export const REPO_ROOT = join(HERE, '..', '..', '..');
export const STORY_PATH = join(REPO_ROOT, 'design', 'story.json');

let cached: Json | undefined;

/** The one parsed story for this process. Callers never mutate what it returns: builders copy out of it. */
export const loadStoryJson = (): Json => {
  if (cached === undefined) cached = JSON.parse(readFileSync(STORY_PATH, 'utf8')) as Json;
  return cached;
};

export const isObj = (v: Json | undefined): v is { [key: string]: Json } =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export const obj = (v: Json | undefined): { [key: string]: Json } => (isObj(v) ? v : {});

export const arr = (v: Json | undefined): Json[] => (Array.isArray(v) ? v : []);

export const str = (v: Json | undefined, fallback = ''): string => (typeof v === 'string' ? v : fallback);

export const num = (v: Json | undefined, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export const bool = (v: Json | undefined, fallback = false): boolean => (typeof v === 'boolean' ? v : fallback);

/** A required section of the story, named as in design/story.json. */
export const section = (name: string): Json => obj(obj(loadStoryJson())[name]);

export const sectionArray = (name: string): Json[] => arr(obj(loadStoryJson())[name]);
