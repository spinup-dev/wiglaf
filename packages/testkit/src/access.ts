import type { Access, Caller, Ref, WorkspaceId } from '../../protocol/src/index.ts';
import { RIGHTS } from '../../protocol/src/index.ts';
import type { PortSuite } from './clock.ts';
import { fail, okVoid } from './core.ts';
import { expectErr, expectOk } from './expect.ts';
import { mayDo } from './rights.ts';
import { AGENT, sampleCaller, USER_B, WS, WS_B } from './samples.ts';

type On = Parameters<Access['require']>[2];

export interface AccessOptions {
  /** The switch `members_may_add_tools`. Off at first, as in the product. */
  membersMayAddTools?: boolean;
  /** Whose things are. An address doesn't say it, so the fake believes any that isn't named here to be the caller's own. */
  owners?: Readonly<Record<Ref, WorkspaceId>>;
}

/** A provider's limit has no workspace in its key: all customers share it. */
const ownerOf = (on: Exclude<On, undefined>, { owners = {} }: AccessOptions): WorkspaceId | undefined => {
  if (typeof on === 'string') return owners[on];
  return on[0] === 'quota' ? undefined : on[1];
};

export const fakeAccess = (options: AccessOptions = {}): Access => {
  const gone = new Set<string>();
  const doorOf = (ws: WorkspaceId, user: Caller['onBehalfOf']): string => `${ws}\0${user}`;
  return {
    require: async (caller, right, on) => {
      if (!Object.hasOwn(RIGHTS, right)) return fail('BAD_INPUT', `unknown right ${right}`);
      const isGone = gone.has(doorOf(caller.workspaceId, caller.onBehalfOf));
      if (on !== undefined && (isGone || (ownerOf(on, options) ?? caller.workspaceId) !== caller.workspaceId)) {
        return fail('NOT_FOUND', 'not there, or not theirs');
      }
      const may = !isGone && mayDo(caller.role, right, options.membersMayAddTools);
      return may ? okVoid() : fail('NOT_ALLOWED', `${caller.role} may not ${right}`);
    },
    shut: async (ws, user) => {
      gone.add(doorOf(ws, user));
    },
  };
};

export const accessSuite: PortSuite<Access> = async (make) => {
  const access = await make();
  const caller = sampleCaller();
  expectOk(await access.require(caller, 'use', ['agent', WS, AGENT]), 'Access.require');
  expectErr(await access.require(caller, 'use', ['agent', WS_B, AGENT]), 'NOT_FOUND', 'Access.require elsewhere');
  const member = sampleCaller({ role: 'member', by: { kind: 'person', id: USER_B }, onBehalfOf: USER_B });
  expectOk(await access.require(member, 'use'), 'Access.require as a member');
  expectErr(await access.require(member, 'manage'), 'NOT_ALLOWED', 'Access.require without the right');
  expectErr(await access.require(caller, 'read_private_chat'), 'NOT_ALLOWED', 'Access.require for what nobody may');
  await access.shut(WS, USER_B);
  if ((await access.require(member, 'use')).ok) throw new Error('Access.shut must close the door');
  expectOk(await access.require(caller, 'use'), 'Access.require of someone else after shut');
};
