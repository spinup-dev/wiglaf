import { useCSSVariable, useUniwind } from 'uniwind';

export type Tone = 'light' | 'dark';
/** A colour of the current theme, named as the variable of @app/tokens/phone.css. */
export type InkToken = `--color-${string}`;

/** The colour of a token in the theme the app is in now, for what React Native can't paint with a class: icons and figures. */
export const useInk = (token: InkToken): string => String(useCSSVariable(token) ?? '');

/** Which of the two themes the app is in now. */
export const useTone = (): Tone => (useUniwind().theme === 'dark' ? 'dark' : 'light');
