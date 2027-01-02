import { type DbTx, schema } from '@app/db';
import type { UserId } from '@app/protocol';
import type { BetterAuthOptions, DBAdapter, Where } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Arrival } from '../domain/ports.ts';
import type { SignInDoor } from './door.ts';

type Data = Record<string, unknown>;
type Options = {
  readonly door: SignInDoor;
  readonly sealToken: (token: string) => string;
  /** Makes the person together with everything that belongs to one. */
  readonly makePerson: (arrival: Arrival) => Promise<UserId>;
};

const TABLES = {
  ...{ user: schema.users, session: schema.authSessions, account: schema.authAccounts },
  ...{ verification: schema.authVerifications, passkey: schema.authPasskeys },
};

const arrivalOf = (data: Data): Arrival => ({
  email: String(data.email),
  name: typeof data.name === 'string' ? data.name : '',
  imageUrl: typeof data.image === 'string' ? data.image : null,
  isConfirmed: data.emailVerified === true,
});

/** A session's token is kept only as a hash. Better Auth never notices: it asks with the token, and gets the token back. */
const createTokens = (seal: (token: string) => string) => {
  const sealed = (value: Where['value']): Where['value'] => (typeof value === 'string' ? seal(value) : value);
  const isToken = (model: string) => (one: Where) => model === 'session' && one.field === 'token';
  return {
    inData: <T extends { model: string; data: Data }>(asked: T): T =>
      asked.model === 'session' && typeof asked.data.token === 'string'
        ? { ...asked, data: { ...asked.data, token: seal(asked.data.token) } }
        : asked,
    inWhere: <T extends { model: string; where?: Where[] | undefined }>(asked: T): T => {
      const isOne = isToken(asked.model);
      if (!asked.where?.some(isOne)) return asked;
      return { ...asked, where: asked.where.map((one) => (isOne(one) ? { ...one, value: sealed(one.value) } : one)) };
    },
    backIn: <T>(row: T, asked: { model: string; where: Where[] }): T => {
      const token = asked.where.find(isToken(asked.model))?.value;
      return row && typeof token === 'string' ? { ...row, token } : row;
    },
  };
};

/** Better Auth's tables behind the sign-in door. */
export const createStore =
  ({ door, sealToken, makePerson }: Options) =>
  (options: BetterAuthOptions): DBAdapter => {
    const tokens = createTokens(sealToken);
    // Better Auth's own adapter holds on to the connection it's given, so each transaction gets one.
    const made = new WeakMap<DbTx, DBAdapter>();
    const inside = <T>(work: (adapter: DBAdapter) => Promise<T>): Promise<T> =>
      door.run((tx) => {
        const adapter = made.get(tx) ?? drizzleAdapter(tx, { provider: 'pg', schema: TABLES })(options);
        made.set(tx, adapter);
        return work(adapter);
      });
    const addPerson = <R>(data: Data): Promise<R> =>
      door.together(async () => {
        const where = [{ field: 'id', value: await makePerson(arrivalOf(data)) }];
        const person = await inside((to) => to.findOne<R>({ model: 'user', where }));
        if (!person) throw new Error('The person who was just made is not there.');
        return person;
      });
    const store: DBAdapter = {
      id: 'sign-in-door',
      create: async <T extends Data, R = T>(asked: { model: string; data: Omit<T, 'id'> }): Promise<R> => {
        if (asked.model === 'user') return addPerson<R>(asked.data);
        const row = await inside((to) => to.create<Data, R & Data>(tokens.inData(asked)));
        return asked.model === 'session' ? { ...row, token: (asked.data as Data).token } : row;
      },
      findOne: async (asked) => tokens.backIn(await inside((to) => to.findOne(tokens.inWhere(asked))), asked),
      update: async (asked) => tokens.backIn(await inside((to) => to.update(tokens.inWhere(asked))), asked),
      findMany: (asked) => inside((to) => to.findMany(tokens.inWhere(asked))),
      count: (asked) => inside((to) => to.count(tokens.inWhere(asked))),
      updateMany: (asked) => inside((to) => to.updateMany(tokens.inWhere(asked))),
      delete: (asked) => inside((to) => to.delete(tokens.inWhere(asked))),
      deleteMany: (asked) => inside((to) => to.deleteMany(tokens.inWhere(asked))),
      consumeOne: (asked) => inside((to) => to.consumeOne(tokens.inWhere(asked))),
      incrementOne: (asked) => inside((to) => to.incrementOne(tokens.inWhere(asked))),
      transaction: (work) => door.together(() => work(store)),
    };
    return store;
  };
