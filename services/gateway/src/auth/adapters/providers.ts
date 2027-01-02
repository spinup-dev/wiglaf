import type { GenericOAuthConfig } from 'better-auth/plugins';
import { decodeJwt } from 'jose';
import { z } from 'zod';

/** Google and Apple are both found by their issuer: `${issuer}/.well-known/openid-configuration` has every other address. */
export type SignInApp = { readonly issuer: string; readonly clientId: string; readonly clientSecret: string };

const common = ({ issuer, clientId, clientSecret }: SignInApp) => ({
  ...{ clientId, clientSecret, discoveryUrl: `${issuer}/.well-known/openid-configuration` },
  // Who it is comes only from a signed token that was made for this app and this sign-in.
  requireIdTokenVerification: true,
  // Signing out here doesn't sign anyone out of Google.
  disableProviderLogout: true,
});

export const google = (app: SignInApp): GenericOAuthConfig<'google'> => ({
  ...common(app),
  providerId: 'google',
  scopes: ['openid', 'email', 'profile'],
  prompt: 'select_account',
});

const claimsSchema = z.looseObject({
  sub: z.string().min(1),
  email: z.string().optional(),
  // Apple writes this yes as a word.
  email_verified: z.union([z.boolean(), z.enum(['true', 'false']).transform((word) => word === 'true')]).optional(),
  name: z.string().optional(),
});
const formSchema = z.object({
  name: z.object({ firstName: z.string().default(''), lastName: z.string().default('') }),
});

/** Apple gives the name only once, at the first sign-in, and beside the token. It isn't signed, and is used for nothing but the name. */
const nameBeside = (tokens: object): string | undefined => {
  const form = formSchema.safeParse('user' in tokens ? tokens.user : undefined);
  return form.success ? `${form.data.name.firstName} ${form.data.name.lastName}` : undefined;
};

export const apple = (app: SignInApp): GenericOAuthConfig<'apple'> => ({
  ...common(app),
  providerId: 'apple',
  scopes: ['name', 'email'],
  // Apple asks for a form as soon as the name or the address is wanted.
  responseMode: 'form_post',
  // Better Auth has checked the token by now.
  getUserInfo: async (tokens) => {
    const { sub, email, email_verified = false, name } = claimsSchema.parse(decodeJwt(tokens.idToken ?? ''));
    const shown = name ?? nameBeside(tokens);
    return {
      ...{ id: sub, sub, email, emailVerified: email_verified },
      ...(shown === undefined ? {} : { name: shown }),
    };
  },
});
