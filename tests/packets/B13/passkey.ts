// A passkey on this device, in the browser's own pretend key. The page uses it as it would a real one.
import { generateKeyPairSync } from 'node:crypto';
import type { Page } from '@playwright/test';

export const addPasskey = async (page: Page): Promise<void> => {
  const session = await page.context().newCDPSession(page);
  await session.send('WebAuthn.enable');
  const { authenticatorId } = await session.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      ...{ protocol: 'ctap2', transport: 'internal', automaticPresenceSimulation: true },
      ...{ hasResidentKey: true, hasUserVerification: true, isUserVerified: true },
    },
  });
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const base64 = (text: string): string => Buffer.from(text).toString('base64');
  await session.send('WebAuthn.addCredential', {
    authenticatorId,
    credential: {
      ...{ credentialId: base64('passkey-1'), userHandle: base64('user-1'), rpId: 'wiglaf.example' },
      ...{ isResidentCredential: true, signCount: 1 },
      privateKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
    },
  });
};
