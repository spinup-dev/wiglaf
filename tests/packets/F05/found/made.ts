// What Tailwind makes of a list of classes, with our file on top of its own. Only for the tests of this folder.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { compile } from 'tailwindcss';
import { HERE } from '../built.ts';

export const textOf = (path: string): string => readFileSync(join(HERE, path), 'utf8');
const TAILWIND = readFileSync(createRequire(import.meta.url).resolve('tailwindcss/index.css'), 'utf8');
/** Uniwind names the two themes itself. Tailwind alone has to be told of them, or it can't read phone.css. */
const ON_PHONE =
  '@custom-variant light (&:where(.light, .light *));\n@custom-variant dark (&:where(.dark, .dark *));\n';

export const classesOf = async (place: 'web' | 'phone', classes: string[]): Promise<string> => {
  const ours = `${place === 'phone' ? ON_PHONE : ''}${textOf(`packages/tokens/${place}.css`)}`;
  return (await compile(`${TAILWIND}\n${ours}`)).build(classes);
};
const selector = (name: string): string => `.${name.replace(/[^\w-]/g, (sign) => `\\${sign}`)}`;
/** The classes that Tailwind doesn't know, so they do nothing. */
export const unknownOf = async (place: 'web' | 'phone', classes: string[]): Promise<string[]> => {
  const css = await classesOf(place, classes);
  return classes.filter((name) => !css.includes(selector(name)));
};
