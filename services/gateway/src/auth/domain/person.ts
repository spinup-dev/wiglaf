import { LANGUAGES, type Language } from '@app/protocol';

/** For somebody whose language nobody knows. */
export const FIRST_LANGUAGE: Language = LANGUAGES[0];
const LONGEST_NAME = 80;

/** A name that a provider gave, or else the part before the @. People change it in Settings. */
export const nameFor = (given: string, email: string): string => {
  const name = given.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();
  return [...(name || (email.split('@')[0] ?? email))].slice(0, LONGEST_NAME).join('');
};

const weightOf = (parameters: readonly string[]): number => {
  const q = parameters.map((one) => one.trim()).find((one) => one.startsWith('q='));
  const weight = q === undefined ? 1 : Number(q.slice(2));
  return Number.isFinite(weight) ? weight : 0;
};

/** The language of Accept-Language that we have and that the browser likes best. */
export const languageOf = (header: string | null): Language => {
  const wanted = (header ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...parameters] = part.split(';');
      return { base: tag.trim().toLowerCase().split('-')[0], weight: weightOf(parameters) };
    })
    .filter(({ weight }) => weight > 0)
    .sort((a, b) => b.weight - a.weight);
  for (const { base } of wanted) {
    const language = LANGUAGES.find((one) => one === base);
    if (language) return language;
  }
  return FIRST_LANGUAGE;
};
