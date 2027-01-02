import type { Caller, Language } from '@app/protocol';
import { languageOf } from '../domain/person.ts';

/** What a request says about who sends it. */
export type Asked = {
  readonly request: Request;
  /** As the browser sent them. The phone's token stands among the cookies, where a browser has it. */
  readonly headers: Headers;
  readonly via: Caller['via'];
  readonly language: Language;
  /** What only this browser has. Undefined before it asked for its first link. */
  readonly browser: string | undefined;
};

type Names = { readonly session: string; readonly browser: string };

const pairsOf = (headers: Headers): readonly (readonly [string, string])[] =>
  (headers.get('cookie') ?? '').split(';').flatMap((pair) => {
    const at = pair.indexOf('=');
    return at < 1 ? [] : [[pair.slice(0, at).trim(), pair.slice(at + 1).trim()] as const];
  });

const BEARER = /^Bearer ([^\s;,]+)$/i;

/** The phone sends the same token that a browser has in its cookie. No site can make a browser send it, so it counts as from here. */
const withToken = (headers: Headers, token: string, { session }: Names, appUrl: string): Headers => {
  const others = pairsOf(headers).filter(([name]) => name !== session);
  const read = new Headers(headers);
  read.delete('authorization');
  read.set('cookie', [...others, [session, token]].map((pair) => pair.join('=')).join('; '));
  read.set('origin', appUrl);
  return read;
};

export const readAsking = (request: Request, names: Names, appUrl: string): Asked => {
  const token = BEARER.exec(request.headers.get('authorization') ?? '')?.[1];
  return {
    request,
    headers: token === undefined ? request.headers : withToken(request.headers, token, names, appUrl),
    via: token === undefined ? 'web' : 'phone',
    language: languageOf(request.headers.get('accept-language')),
    browser: pairsOf(request.headers).find(([name]) => name === names.browser)?.[1],
  };
};

/** A form or a script of another site. A browser always says so, in one of these two headers. */
export const isFromElsewhere = ({ headers }: Request, appUrl: string): boolean => {
  const origin = headers.get('origin');
  if (origin !== null && origin !== appUrl) return true;
  return !['same-origin', 'none', null].includes(headers.get('sec-fetch-site'));
};
