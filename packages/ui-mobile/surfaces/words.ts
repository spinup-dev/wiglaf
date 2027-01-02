import { type Reader, say } from '@app/i18n';

const ENGLISH: Reader = { language: 'en', timeZone: 'UTC' };

/** A word of this package's own, in the language of whoever reads. */
export const sayIn = (key: string, reader?: Reader): string => say({ say: `surfaces.${key}` }, reader ?? ENGLISH);
