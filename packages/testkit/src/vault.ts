import type { ConnectionId, Result, UserId, Vault, WorkspaceId } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, MINUTE, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';
import { USER, WS } from './samples.ts';

type Begin = Parameters<Vault['begin']>[0];
type Whose = { ws: WorkspaceId; userId: UserId; provider: string };
const STATE_LASTS = 10 * MINUTE;
const isSame = (a: Whose, b: Whose): boolean => a.ws === b.ws && a.userId === b.userId && a.provider === b.provider;

export const fakeVault = (options: Timed = {}): Vault => {
  const now = nowOf(options);
  const begun = new Map<string, { p: Begin; until: number }>();
  const connections = new Map<ConnectionId, Whose & { token: string }>();
  let [states, signIns] = [0, 0];

  /** An old connection that signs in again keeps its id, and gets a new token. */
  const signIn = ({ again, ws, userId, provider }: Begin): Result<ConnectionId> => {
    const old = again === undefined ? undefined : connections.get(again);
    if (again !== undefined && !(old && isSame(old, { ws, userId, provider }))) return fail('NOT_FOUND', again);
    signIns += 1;
    const id = again ?? (`conn-${signIns}` as ConnectionId);
    connections.set(id, { ws, userId, provider, token: `fake-token-${signIns}` });
    return ok(id);
  };
  return {
    begin: async (p) => {
      states += 1;
      const state = `state-${states}`;
      begun.set(state, { p: { ...p }, until: now() + STATE_LASTS });
      return ok({ url: `https://vault.fake/${p.provider}?state=${state}`, state });
    },
    finish: async ({ state, provider }) => {
      const found = begun.get(state);
      if (!found || found.p.provider !== provider) return fail('EXPIRED', 'the state is not valid');
      begun.delete(state);
      if (now() >= found.until) return fail('EXPIRED', 'the state ran out');
      const signedIn = signIn(found.p);
      if (!signedIn.ok) return signedIn;
      return ok({
        id: signedIn.value,
        accountLabel: `fake-${provider}@example.invalid`,
        back: '/settings/connections',
      });
    },
    withToken: async (id, use) => {
      const found = connections.get(id);
      if (!found) return fail('CONNECTION_SIGNED_OUT', 'connection is not connected');
      try {
        return ok({ value: await use(found.token), tier: 'private_no_train' as const, allowFree: false });
      } catch {
        return fail('INTERNAL', 'the callback of withToken threw');
      }
    },
    disconnect: async (id) => (connections.delete(id) ? okVoid() : fail('NOT_FOUND', 'connection not found')),
  };
};

export const vaultSuite: PortSuite<Vault> = async (make) => {
  const vault = await make();
  const begin = async (again?: ConnectionId): Promise<string> => {
    const p = { ws: WS, userId: USER, provider: 'google', ...(again === undefined ? {} : { again }) };
    return expectOk(await vault.begin(p), 'Vault.begin').state;
  };
  const back = { provider: 'google', state: await begin(), code: 'code-1' };
  const finished = expectOk(await vault.finish(back), 'Vault.finish');
  assert(!(await vault.finish(back)).ok, 'Vault.finish must take a state once');
  assert(!(await vault.finish({ ...back, state: 'made-up' })).ok, 'Vault.finish must refuse a state nobody began');
  const again = { ...back, state: await begin(finished.id) };
  const same = expectOk(await vault.finish(again), 'Vault.finish again');
  assert(same.id === finished.id, 'Vault.finish must keep the connection that signs in again');
  const used = expectOk(await vault.withToken(finished.id, async () => 'called'), 'Vault.withToken');
  assert(used.value === 'called', 'Vault.withToken must return the value of the callback');
  expectOk(await vault.disconnect(finished.id), 'Vault.disconnect');
  expectErr(await vault.withToken(finished.id, async () => 'again'), 'CONNECTION_SIGNED_OUT', 'Vault after disconnect');
};
