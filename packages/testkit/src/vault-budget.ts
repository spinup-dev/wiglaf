import type {
  Budget,
  ConnectionId,
  CountedKind,
  Hold,
  Payments,
  ReservationId,
  SpendFor,
  Vault,
  WorkspaceId,
} from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { expectErr, expectOk, fail, NOW, ok, okVoid } from './core.ts';
import { AGENT, USER, WS } from './samples.ts';

export const fakeVault = (): Vault => {
  let stateSeq = 0;
  let connSeq = 0;
  const states = new Map<string, { provider: string; used: boolean }>();
  const tokens = new Map<string, string>();
  return {
    begin: async (p) => {
      stateSeq += 1;
      const state = `state-${stateSeq}`;
      states.set(state, { provider: p.provider, used: false });
      return ok({ url: `https://vault.fake/${p.provider}?state=${state}`, state });
    },
    finish: async (p) => {
      const found = states.get(p.state);
      if (!found || found.used || found.provider !== p.provider) {
        return fail('EXPIRED', 'sign-in state is not valid');
      }
      found.used = true;
      connSeq += 1;
      const id = `conn-${connSeq}` as ConnectionId;
      tokens.set(id, `fake-token-${connSeq}`);
      return ok({ id, accountLabel: `fake-${p.provider}@example.invalid`, back: '/settings/connections' });
    },
    withToken: async (id, use) => {
      const token = tokens.get(id);
      if (token === undefined) return fail('CONNECTION_SIGNED_OUT', 'connection is not connected');
      try {
        const value = await use(token);
        return ok({ value, tier: 'private_no_train' as const, allowFree: false });
      } catch {
        return fail('INTERNAL', 'withToken callback threw');
      }
    },
    disconnect: async (id) => {
      if (!tokens.delete(id)) return fail('NOT_FOUND', 'connection not found');
      return okVoid();
    },
  };
};

export const vaultSuite: PortSuite<Vault> = async (make) => {
  const vault = await make();
  const begun = expectOk(await vault.begin({ ws: WS, userId: USER, provider: 'google' }), 'Vault.begin');
  const finished = expectOk(
    await vault.finish({ provider: 'google', state: begun.state, code: 'code-1' }),
    'Vault.finish',
  );
  const used = expectOk(await vault.withToken(finished.id, async () => 'called'), 'Vault.withToken');
  if (used.value !== 'called') throw new Error('Vault.withToken must return the callback value');
  expectOk(await vault.disconnect(finished.id), 'Vault.disconnect');
  expectErr(await vault.withToken(finished.id, async () => 'again'), 'CONNECTION_SIGNED_OUT', 'Vault after disconnect');
};

export const fakeBudget = (): Budget => {
  let seq = 0;
  const holds = new Map<string, { settled: boolean; freed: boolean }>();
  const makeHold = (): Hold => {
    seq += 1;
    const id = `res-${seq}` as ReservationId;
    const record = { settled: false, freed: false };
    holds.set(id, record);
    return {
      id,
      settle: async () => {
        if (record.settled || record.freed) return fail('CONFLICT', 'hold already closed');
        record.settled = true;
        return okVoid();
      },
      extend: async () => {
        if (record.settled || record.freed) return fail('CONFLICT', 'hold already closed');
        return okVoid();
      },
      free: async () => {
        record.freed = true;
      },
    };
  };
  const hold = async (_what: SpendFor, _estimateUsd: number) => ok(makeHold());
  return {
    hold,
    within: async (what, estimateUsd, work) => {
      const held = await hold(what, estimateUsd);
      if (!held.ok) return { ok: false, error: held.error };
      try {
        const outcome = await work();
        const settled = await held.value.settle(outcome.spent);
        if (!settled.ok) return { ok: false, error: settled.error };
        return ok(outcome.value);
      } catch (error) {
        await held.value.free();
        throw error;
      }
    },
    takeUnits: async (_kind: CountedKind, _n: number) => ok({ left: null }),
    recordOwnUse: async () => {},
  };
};

export const budgetSuite: PortSuite<Budget> = async (make) => {
  const budget = await make();
  const what: SpendFor = {
    personId: USER,
    agentId: AGENT,
    kind: 'llm',
    dedupeKey: 'suite-1',
  };
  const held = expectOk(await budget.hold(what, 0.25), 'Budget.hold');
  expectOk(await held.extend(), 'Hold.extend');
  expectOk(await held.settle({ usd: 0.1, units: 1000, provider: 'fake' }), 'Hold.settle');
  const freed = expectOk(await budget.hold({ ...what, dedupeKey: 'suite-2' }, 0.1), 'Budget.hold freed');
  await freed.free();
  const ran = expectOk(
    await budget.within({ ...what, dedupeKey: 'suite-3' }, 0.2, async () => ({
      value: 'done',
      spent: { usd: 0.05, units: 500, provider: 'fake' },
    })),
    'Budget.within',
  );
  if (ran !== 'done') throw new Error('Budget.within must return the work value');
  expectOk(await budget.takeUnits('private_messages', 1), 'Budget.takeUnits');
  await budget.recordOwnUse(what, { usd: 0.01, units: 10, provider: 'fake', paidBy: 'person' });
};

interface PaymentHandoff {
  externalId: string;
  ws: WorkspaceId;
  status: 'trialing' | 'active' | 'past_due' | 'canceled';
  plan: 'pro' | 'team';
  seats: number;
  renewsAt: number;
}

export const fakePayments = (): Payments => ({
  openCheckout: async (p) => ok({ url: `https://payments.fake/checkout/${p.ws}` }),
  openPortal: async (p) => ok({ url: `https://payments.fake/portal/${p.ws}` }),
  overview: async () => ok({ card: { lastFour: '4242' }, receipts: [] }),
  setSeats: async () => okVoid(),
  parse: async (request) => {
    const payload: unknown = await request.json().catch(() => null);
    const data = payload as Partial<PaymentHandoff> | null;
    return ok({
      externalId: data?.externalId ?? 'pay-fake',
      ws: data?.ws ?? WS,
      status: data?.status ?? 'active',
      plan: data?.plan ?? 'pro',
      seats: data?.seats ?? 1,
      renewsAt: data?.renewsAt ?? NOW + 30 * 24 * 60 * 60 * 1000,
    });
  },
});

export const paymentsSuite: PortSuite<Payments> = async (make) => {
  const payments = await make();
  expectOk(await payments.openCheckout({ ws: WS, plan: 'pro', seats: 2, back: '/billing' }), 'Payments.openCheckout');
  expectOk(await payments.openPortal({ ws: WS, back: '/billing' }), 'Payments.openPortal');
  expectOk(await payments.overview('pay-fake'), 'Payments.overview');
  expectOk(await payments.setSeats('pay-fake', 3), 'Payments.setSeats');
  const request = new Request('https://gateway.fake/webhook', {
    method: 'POST',
    body: JSON.stringify({ externalId: 'pay-fake', ws: WS }),
  });
  const parsed = expectOk(await payments.parse(request), 'Payments.parse');
  if (parsed.externalId !== 'pay-fake') throw new Error('Payments.parse must return the handoff');
};
