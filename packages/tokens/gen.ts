import { readFileSync } from 'node:fs';
import { iconsFile, valuesFile } from './domain/code.ts';
import { phoneCss, variablesCss, webCss } from './domain/css.ts';
import type { IconFile, MotionFile, Tokens } from './domain/shapes.ts';

const design = <T>(name: string): T =>
  JSON.parse(readFileSync(new URL(`../../design/${name}`, import.meta.url), 'utf8')) as T;
/** pnpm gen calls this. Path of each file, and what it holds. */
export const make = (): Record<string, string> => {
  const tokens = design<Tokens>('tokens.json');
  const motion = design<MotionFile>('motion.json');
  const icons = design<IconFile>('icons.json');
  return {
    'design/tokens.css': variablesCss(tokens, motion),
    'packages/tokens/web.css': webCss(tokens, motion),
    'packages/tokens/phone.css': phoneCss(tokens),
    'packages/tokens/generated.ts': valuesFile(tokens, motion),
    'packages/tokens/web/generated.ts': iconsFile(icons, '@mingcute/react'),
    'packages/tokens/phone/generated.ts': iconsFile(icons, '@mingcute/react-native'),
  };
};
