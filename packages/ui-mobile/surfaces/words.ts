import { type Reader, say as sayLine } from '@app/i18n';

const ENGLISH: Reader = { language: 'en', timeZone: 'UTC' };

/** A word of this package's own, in the language of whoever reads. Named `say` so the word check reads it as one. */
export const say = (key: string, reader?: Reader): string => sayLine({ say: `surfaces.${key}` }, reader ?? ENGLISH);
