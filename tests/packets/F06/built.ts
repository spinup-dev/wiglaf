import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HERE = join(import.meta.dirname, '../../..');

/** A function that the builder of F06 still has to write. Until then whoever asks for it hears "not built". */
export const built = async <T>(file: string, name: string): Promise<T> => {
  const path = join(HERE, file);
  if (!existsSync(path)) throw new Error(`not built: F06. There is no ${file}`);
  const found = ((await import(/* @vite-ignore */ pathToFileURL(path).href)) as Record<string, T>)[name];
  if (typeof found !== 'function') throw new Error(`not built: F06. ${file} gives no ${name}`);
  return found;
};
