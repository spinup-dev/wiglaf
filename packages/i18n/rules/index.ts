import { codeSentenceFaults } from './code-sentences.ts';
import type { Files } from './word-files.ts';
import { wordFileSentenceFaults } from './word-sentences.ts';
import { wordFaults } from './words.ts';

export type { Files } from './word-files.ts';

/** I18-1: no words written in a component, and no word that may never show. */
export { wordFaults };

/** I18-4: no joined sentences, no formatting outside packages/i18n, and every language has the same words and forms. */
export const sentenceFaults = (files: Files): string[] => [
  ...codeSentenceFaults(files),
  ...wordFileSentenceFaults(files),
];
