import type { ErrorCode } from '../../protocol/src/index.ts';
import { openingOf } from '../domain/person.ts';
import type { ClientNeeds } from '../domain/ports.ts';
import { Keep } from './keep.ts';
import { Routes } from './routes.ts';
import { Session, type Start } from './session.ts';
import type { Opened } from './types.ts';

const refused = (code: ErrorCode, detail: string): Opened => ({ ok: false, error: { code, detail } });

/** Opens the app for whoever is signed in, with or without a connection. What the device kept of anyone else goes first. */
export const createClient = async (needs: ClientNeeds): Promise<Opened> => {
  const routes = new Routes(needs);
  const keep = new Keep(needs.store);
  const kept = await keep.person();
  const who = await routes.who();
  if (who.kind === 'nobody') {
    await keep.empty(undefined);
    return refused('NOT_SIGNED_IN', 'GET /me says that nobody is signed in');
  }
  const me = who.kind === 'person' ? who.me : kept?.me;
  if (!me) return refused('PROVIDER_DOWN', 'No connection, and this device has kept nobody');
  if (who.kind === 'person') await keep.takeOver(me);
  const ws = openingOf(me, kept?.me.id === me.id ? kept.ws : undefined);
  if (ws === undefined) return refused('NOT_FOUND', 'This person is in no workspace');
  const start: Start = { me, ws, toldAt: who.kind === 'person' ? needs.clock.now() : null };
  return { ok: true, value: new Session({ needs, routes, keep }, start) };
};
