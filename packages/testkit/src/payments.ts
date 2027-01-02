import type { Payments, Result } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, MINUTE, NOW, nowOf, ok, okVoid, type Timed } from './core.ts';
import { assert, expectOk } from './expect.ts';
import { WS } from './samples.ts';
import { isSigned, type SignedOptions, signedRequest } from './signed.ts';

type Parsed = Awaited<ReturnType<Payments['parse']>>;
export type PaymentNews = Extract<Parsed, { ok: true }>['value'];
const SECRET = 'fake-payments-secret';

/** News from the fake payment company, signed as it signs them. */
export const fakePaymentRequest = (news: PaymentNews, o: Pick<SignedOptions, 'at'> = {}): Request =>
  signedRequest('/hooks/payments', news, { ...o, secret: SECRET });

const IS: Record<keyof PaymentNews, (value: unknown) => boolean> = {
  externalId: (value) => typeof value === 'string' && value !== '',
  ws: (value) => typeof value === 'string' && value !== '',
  status: (value) => ['trialing', 'active', 'past_due', 'canceled'].includes(String(value)),
  plan: (value) => value === 'pro' || value === 'team',
  seats: (value) => Number.isInteger(value) && Number(value) > 0,
  renewsAt: (value) => Number.isFinite(value),
};
/** Nothing is filled in: news without a field names no plan and no workspace. */
const isNews = (value: unknown): value is PaymentNews =>
  typeof value === 'object' &&
  value !== null &&
  Object.entries(IS).every(([field, isRight]) => isRight(Reflect.get(value, field)));

const forSeats = <T>(seats: number, value: T): Result<T> =>
  IS.seats(seats) ? ok(value) : fail('BAD_INPUT', `${seats} seats`);

export const fakePayments = (options: Timed = {}): Payments => {
  const now = nowOf(options);
  return {
    openCheckout: async ({ ws, seats }) => forSeats(seats, { url: `https://payments.fake/checkout/${ws}` }),
    openPortal: async ({ ws }) => ok({ url: `https://payments.fake/portal/${ws}` }),
    overview: async () => ok({ card: { lastFour: '4242' }, receipts: [] }),
    setSeats: async (_externalId, seats) => (IS.seats(seats) ? okVoid() : fail('BAD_INPUT', `${seats} seats`)),
    parse: async (request) => {
      if (!(await isSigned(request, SECRET, now()))) return fail('NOT_SIGNED_IN', 'the signature is not right');
      const news: unknown = await request.json().catch(() => null);
      return isNews(news) ? ok(news) : fail('BAD_INPUT', 'the news names no plan');
    },
  };
};

export const paymentsSuite: PortSuite<Payments> = async (make) => {
  const payments = await make();
  expectOk(await payments.openCheckout({ ws: WS, plan: 'pro', seats: 2, back: '/billing' }), 'Payments.openCheckout');
  expectOk(await payments.openPortal({ ws: WS, back: '/billing' }), 'Payments.openPortal');
  expectOk(await payments.overview('pay-fake'), 'Payments.overview');
  expectOk(await payments.setSeats('pay-fake', 3), 'Payments.setSeats');
  const news: PaymentNews = {
    externalId: 'pay-fake',
    ws: WS,
    status: 'active',
    plan: 'pro',
    seats: 2,
    renewsAt: NOW + 30 * 24 * 60 * MINUTE,
  };
  const parsed = expectOk(await payments.parse(fakePaymentRequest(news)), 'Payments.parse');
  assert(parsed.externalId === 'pay-fake' && parsed.ws === WS, 'Payments.parse must return the news');
  const unsigned = new Request('https://app.example.invalid/hooks/payments', { method: 'POST', body: '{}' });
  assert(!(await payments.parse(unsigned)).ok, 'Payments.parse must refuse news that nobody signed');
};
